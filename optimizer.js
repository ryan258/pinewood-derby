/* Discrete design search. All predictions come from the same solver as playback. */
(function(root) {
'use strict';
const node=typeof module==='object';
const {simulate}=node?require('./physics'):root.Derby;
const {presets,carFields}=node?require('./store'):root.DerbyStore;
const {violations}=node?require('./analysis'):root.DerbyAnalysis;

const menus={
  mode:{practical:'Practical build',rules:'Race rules',robust:'Most robust',improve:'Best single change',theory:'Theoretical limit'},
  goal:{time:'Fastest time',speed:'Highest finish speed',spread:'Most consistent time'},
  tracks:{current:'Current track',all:'Current + all saved tracks'},
  depth:{quick:'Quick',thorough:'Thorough',exhaustive:'Exhaustive grid'},
  wheels:{auto:'Use target defaults',stock:'Stock · 2.6 g',modified:'Modified · 1.7 g',any:'Unrestricted',current:'My wheel mass'},
  axles:{auto:'Use target defaults',stock:'Stock · μ 0.12',polished:'Polished · μ 0.075',custom:'Custom μ'},
  contact:{auto:'Both when allowed',three:'Three spinning',four:'Four spinning'}
};
const keys=Object.keys(carFields);
const locks=['shape',...keys];
const unique=values=>[...new Set(values)];
function settings(input={}) {
  const result={};
  for(const [k,items] of Object.entries(menus)) {
    result[k]=typeof input?.[k]==='string' && Object.hasOwn(items,input[k])?input[k]:Object.keys(items)[0];
  }
  for(const [k,fallback] of [['min',.75],['max',1.5],['mu',.075]]) {
    result[k]=Number.isFinite(input?.[k])?input[k]:fallback;
  }
  result.locked=locks.filter(k=>Array.isArray(input?.locked) && input.locked.includes(k));
  return result;
}
const clamp=(value,key)=>Math.max(carFields[key][2],Math.min(carFields[key][3],value));
const signature=c=>[c.shape,...keys.map(k=>c[k])].join('|');
const points=(lo,hi,n)=>Array.from({length:n},(_,i)=>i===0?lo:i===n-1?hi:
  Math.max(lo,Math.min(hi,+(lo+(hi-lo)*i/(n-1)).toFixed(8))));

function prepare(state,input) {
  const opt=settings(input);
  const {mode,goal,min,max,mu,locked}=opt;
  const theory=mode==='theory', single=mode==='improve';
  if(min<.25 || max>4 || min>max) throw Error('Choose a balance range from 0.25 to 4 in, minimum first.');
  if(mu<0 || mu>.4) throw Error('Custom axle friction must be from 0 to 0.4.');
  const base={...state.cars[state.lane]};
  delete base.id;
  const rules={...state.rules};
  const tracks=[{...state.track}];
  if(opt.tracks==='all') {
    for(const track of state.tracks) {
      if(!tracks.some(t=>['length','drop','angle','density','radius','rolling'].every(k=>(t[k]??0)===(track[k]??0))))
        tracks.push({...track});
    }
  }
  const depth=['quick','thorough','exhaustive'].indexOf(opt.depth);
  const maxWeight=theory?8:rules.weight;
  const weights=unique([...points(Math.max(1,maxWeight-.5),maxWeight,[2,3,5][depth]),base.weight]);
  const balances=unique([...points(min,max,[3,4,9][depth]),base.balance]).filter(v=>v>=min && v<=max);
  if(locked.includes('balance') && !balances.includes(base.balance))
    throw Error('The locked balance is outside the requested range. Expand it or unlock balance.');
  const contact={auto:[3,4],three:[3],four:[4]}[opt.contact];
  const wheelChoices={
    stock:[2.6],modified:[1.7],current:[base.wheel],
    any:[.5,1.7,2.6,5,base.wheel,...(depth===2?[1,2,3,4]:[])],
    auto:theory?[.5,1.7,2.6,5]:mode==='practical'?[2.6]:[1.7,2.6,base.wheel]
  };
  const axleChoices={stock:[.12],polished:[.075],custom:[mu],auto:theory?[0,.075,.12]:[.075,.12,base.axle]};
  // Preserve the relationship between body, drag, frontal area and COM height.
  const bodies=[base,...presets.filter(p=>['Classic wedge','Stock block','Low-profile racer'].includes(p.name))];
  if(theory) bodies.push({shape:'bullet',drag:0,area:1,height:.25});
  const bodyFields=['shape','area','height','drag'];
  const choices=[
    bodies.map(body=>Object.fromEntries(bodyFields.map(k=>[k,body[k]]))),
    weights.map(weight=>({weight})),balances.map(balance=>({balance})),
    wheelChoices[opt.wheels].map(wheel=>({wheel})),contact.map(spin=>({spin})),
    axleChoices[opt.axles].map(axle=>({axle}))
  ];
  if(theory) choices.push([{rolling:0,inertia:.1,diameter:1.5,shaft:.04,rear:6.5}]);
  const groups=choices.map(group=>{
    const allowed=new Map();
    for(const patch of group) {
      const changed=Object.fromEntries(Object.entries(patch).filter(([k])=>!locked.includes(k)));
      allowed.set(JSON.stringify(changed),changed);
    }
    return [...allowed.values()];
  });
  // A single change can be a whole body package. Other selected hardware
  // constraints still apply to the completed design.
  const permitted=c=> (theory || !violations(c,rules).length) &&
    c.balance>=min && c.balance<=max && c.bodyLength>=c.rear &&
    (locked.includes('spin') || contact.includes(c.spin)) &&
    (locked.includes('wheel') || wheelChoices[opt.wheels].includes(c.wheel)) &&
    (locked.includes('axle') || axleChoices[opt.axles].includes(c.axle));
  const designs=new Map();
  function add(c) {
    if(!permitted(c)) return;
    const id=signature(c);
    if(single && id===signature(base)) return;
    designs.set(id,c);
  }
  function expand(car,i) {
    if(i===groups.length) return add(car);
    for(const patch of groups[i]) expand({...car,...patch},i+1);
  }
  if(single) {
    for(const group of groups) for(const patch of group) add({...base,...patch});
  } else expand(base,0);
  if(!designs.size) {
    const blocked=theory?[]:violations(base,rules).filter(k=>locked.includes(k) || ['bodyLength','width'].includes(k));
    if(blocked.length) throw Error('Check race rules for '+blocked.map(k=>carFields[k][0]).join(', ')+'. Adjust the car or unlock the setting.');
    throw Error('No matching design. Check wheel contact, balance, body length and locks, or allow more than one change.');
  }
  return {base,opt,rules,tracks,designs:[...designs.values()],stress:mode==='robust'||goal==='spread'};
}

// Deterministic sensitivity checks. Perturbations represent operating and
// construction error around a nominal build, never free design improvements.
function evaluate(car,plan) {
  const rows=[];
  for(const track of plan.tracks) {
    const run=simulate(car,track);
    if(!run.finished) return null;
    const row={time:run.time,speed:run.speed,slow:run.time,fast:run.time,low:run.speed};
    if(plan.stress) for(const sign of [-1,1]) {
      const test={...car,balance:clamp(car.balance+sign*.1,'balance'),axle:clamp(car.axle+sign*.01,'axle')};
      const env={...track,density:Math.max(0,Math.min(1.6,track.density+sign*.1)),rolling:(track.rolling||0)+sign*.001};
      const r=simulate(test,env);
      if(!r.finished) return null;
      row.slow=Math.max(row.slow,r.time);
      row.fast=Math.min(row.fast,r.time);
      row.low=Math.min(row.low,r.speed);
    }
    rows.push(row);
  }
  const avg=key=>rows.reduce((sum,r)=>sum+r[key],0)/rows.length;
  const time=avg('time'),speed=avg('speed');
  const spread=Math.max(...rows.map(r=>r.slow-r.fast));
  const robust=plan.opt.mode==='robust';
  const score=plan.opt.goal==='spread'?spread:plan.opt.goal==='speed'?
    -(robust?Math.min(...rows.map(r=>r.low)):speed):
    robust?Math.max(...rows.map(r=>r.slow)):time;
  return {rows,time,speed,score,spread};
}
function search(plan) {
  const baseline=evaluate(plan.base,plan);
  const best=[];
  let index=0,dnf=0;
  function step() {
    if(index>=plan.designs.length) return false;
    const car=plan.designs[index++];
    const metrics=evaluate(car,plan);
    if(!metrics) dnf++;
    else {
      const changes=locks.filter(k=>car[k]!==plan.base[k]);
      best.push({car,metrics,changes});
      best.sort((a,b)=>a.metrics.score-b.metrics.score || a.metrics.time-b.metrics.time || a.changes.length-b.changes.length);
      if(best.length>3) best.pop();
    }
    return true;
  }
  return {step,best,baseline,get done(){return index;},get dnf(){return dnf;}};
}
const api={menus,locks,settings,prepare,evaluate,search};
if(node) module.exports=api;
else root.DerbyOptimizer=api;
})(globalThis);
