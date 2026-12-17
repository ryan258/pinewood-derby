(function(root) {
'use strict';
const physics = typeof module === 'object' ? require('./physics') : root.Derby;
const {defaults,stock,geometry} = physics;
const standard = {...stock,bodyLength:7,width:2.75};
const ruleDefaults = {weight:5,bodyLength:7,width:2.75,spin:3};
const lowProfile = {...standard,shape:'bullet',area:2.5,drag:0.43,height:0.5};
// Best in the preset search for each wheel constraint. Drag and friction are estimates.
const benchmark = {...lowProfile,balance:0.75,axle:0.075};
const presets = [
  {name:'Classic wedge',shape:'wedge', ...standard},
  {name:'Rear-weighted wedge',shape:'wedge', ...standard,balance:0.75},
  {name:'Stock block',shape:'block', ...standard,area:4.6,drag:0.85,balance:2.1},
  {name:'Low-profile racer', ...lowProfile},
  {name:'Light wheels',shape:'wedge', ...standard,wheel:1.7},
  {name:'Polished axles',shape:'wedge', ...standard,axle:0.075},
  {name:'Three-wheel setup',shape:'wedge', ...standard,spin:3},
  {name:'Benchmark · 4 stock wheels', ...benchmark},
  {name:'Benchmark · 3 stock wheels', ...benchmark,spin:3},
  {name:'Benchmark · 3 light wheels', ...benchmark,spin:3,wheel:1.7}
];
// Label, unit, range, step, experiment increment. Numeric inputs share slider bounds.
const carFields = {
  weight:['Total weight','oz',1,8,.01,.25],
  balance:['Balance ahead of rear axle','in',.25,4,.05,.25],
  axle:['Axle friction (μ)','',0,.4,.005,.03],
  drag:['Drag coefficient','',0,1.5,.01,.1],
  area:['Frontal area','in²',1,7,.05,.5],
  wheel:['Mass per wheel','g',.5,5,.05,.4],
  spin:['Wheels spinning','',3,4,1,1],
  inertia:['Wheel inertia factor','',.1,1,.01,.1],
  diameter:['Wheel diameter','in',.8,1.5,.01,.05],
  shaft:['Axle diameter','in',.04,.15,.001,.01],
  rear:['Nose to rear axle','in',5,6.5,.05,.25],
  height:['Balance point height','in',.25,1.75,.05,.15],
  rolling:['Rolling resistance','',0,.05,.0005,.002],
  bodyLength:['Overall length','in',1,12,.05],
  width:['Overall width','in',1,5,.05]
};
const trackFields = {
  length:['Gate to timer','in',180,750,1],
  drop:['Vertical drop','in',12,72,1],
  angle:['Ramp angle (estimate)','°',12,45,1],
  radius:['Curve radius','in',20,120,1],
  density:['Air density','kg/m³',0,1.6,.01]
};
function fresh() {
  return {version:3,cars:presets.slice(0,2).map(c=>({...c})),track:{...defaults},
    garage:[],history:[],lane:0,rate:1,tracks:[],rules:{...ruleDefaults},speak:false,lastBackup:null};
}
const validFields = (v,fields) => v && Object.entries(fields).every(([k,[,,min,max]])=>
  Number.isFinite(v[k]) && v[k]>=min && v[k]<=max);
const validName = n => typeof n==='string' && n.length<=60;
const validId = id => Number.isSafeInteger(id) && id>0;
const validCar = c => validFields(c,carFields) && Number.isInteger(c.spin) && validName(c.name) &&
  ['block','wedge','bullet'].includes(c.shape) && (c.id===undefined || validId(c.id));
const validTime = t => typeof t==='string' && /^(?:\d+\.?\d*|\.\d+)$/.test(t) && +t>0 && +t<=300;
const validDate = v => Number.isFinite(v) && Number.isFinite(new Date(v).getTime());
function validTrack(t) {
  return validFields(t,trackFields) && geometry(t) && (t.name===undefined || validName(t.name)) &&
    (t.rolling===undefined || validFields(t,{rolling:['','',-.05,.05]}));
}
function validLog(log) {
  return Array.isArray(log) && log.length===2 && log.some(rows=>rows.length) &&
    log.every(rows=>Array.isArray(rows) && rows.every(r=>validTime(r.time) &&
      (r.lane===null || validId(r.lane))));
}
function validate(data) {
  const pair = r => Array.isArray(r.cars) && r.cars.length===2 && r.cars.every(validCar) &&
    validTrack(r.track) && (r.measured===undefined || validLog(r.measured));
  if (data.version!==3 || ![0,1].includes(data.lane) || ![.1,.25,.5,1,2].includes(data.rate) ||
    !pair(data) || !Array.isArray(data.garage) || !data.garage.every(c=>validCar(c) && validId(c.id)) ||
    new Set(data.garage.map(c=>c.id)).size!==data.garage.length ||
    !Array.isArray(data.history) || !data.history.every(r=>pair(r) && validDate(r.date)) ||
    !Array.isArray(data.tracks) || !data.tracks.every(t=>validTrack(t) && t.name?.trim()) ||
    new Set(data.tracks.map(t=>t.name)).size!==data.tracks.length ||
    !validFields(data.rules,Object.fromEntries(Object.keys(ruleDefaults).map(k=>[k,carFields[k]]))) ||
    Object.keys(data.rules).length!==Object.keys(ruleDefaults).length ||
    !Number.isInteger(data.rules.spin) || typeof data.speak!=='boolean' ||
    !(data.lastBackup===null || validDate(data.lastBackup))) {
    throw Error('Check the file format and input ranges.');
  }
  return data;
}
// Each upgrade works on a private copy. Never replace a newer or unreadable workspace.
const upgrades = {
  1(data) {
    data.garage.forEach((c,i)=>{c.id=i+1;});
    for (const r of [data,...data.history]) {
      if (r.measured==null) delete r.measured;
      else {
        if (r.measured.length!==2 || !r.measured.every(n=>n===null || Number.isFinite(n))) throw Error('Bad timer reading');
        r.measured=r.measured.map(n=>n===null?[]:[{time:String(n),lane:null}]);
        if (!r.measured.some(rows=>rows.length)) delete r.measured;
      }
    }
    return {...fresh(),...data,version:2};
  },
  // v2 fits overwrote car losses. Those cars already carry the value, so keep them and drop the fit.
  2(data) {
    for (const t of [data.track,...data.tracks,...data.history.map(r=>r.track)]) delete t.fit;
    return {...data,version:3};
  }
};
function migrate(input) {
  let data=structuredClone(input);
  while (Object.hasOwn(upgrades,data.version) && Number.isInteger(data.version)) data=upgrades[data.version](data);
  if (data.version!==3) throw Error('Unsupported backup version.');
  for (const car of [...data.garage,...data.cars,...data.history.flatMap(r=>r.cars)]) {
    for (const [k,[,,min,max]] of Object.entries(carFields)) {
      if (!Object.hasOwn(car,k)) car[k]=standard[k];
      else if (Number.isFinite(car[k])) car[k]=Math.max(min,Math.min(max,car[k]));
    }
  }
  for (const t of [data.track,...(Array.isArray(data.tracks)?data.tracks:[]),...data.history.map(r=>r.track)]) {
    if (!t || typeof t!=='object') continue;
    for (const k of Object.keys(trackFields)) if (!Object.hasOwn(t,k)) t[k]=defaults[k];
  }
  return validate(data);
}
function saveRace(state, measured, date=Date.now()) {
  const {cars,track,history}=state;
  const last=history[0];
  if (!measured && last && JSON.stringify([cars,track])===JSON.stringify([last.cars,last.track])) return false;
  const entry=structuredClone({cars,track,date});
  if (measured) {
    if (!validLog(measured)) throw Error('Invalid timer log.');
    state.measured=structuredClone(measured);
    entry.measured=structuredClone(measured);
  }
  history.unshift(entry);
  let plays=0;
  state.history=history.filter(r=>r.measured || ++plays<=50);
  return true;
}
// A fit belongs to the geometry and air it was measured on. Any change to them drops it.
function retrack(base,draft) {
  const t=structuredClone(draft);
  if (Object.keys(trackFields).some(k=>t[k]!==base[k])) delete t.rolling;
  return t;
}
function saveBuild(state,name,update) {
  const car=state.cars[state.lane];
  const index=state.garage.findIndex(c=>c.id===car.id);
  if(update && index<0) throw Error('Select a saved car first.');
  if(!update) {
    const ids=new Set([...state.garage,...state.cars,...state.history.flatMap(r=>r.cars)].map(c=>c.id));
    let id=1;
    while(ids.has(id)) id++;
    car.id=id;
  }
  car.name=name;
  if(update) state.garage[index]={...car};
  else state.garage.unshift({...car});
}
const api={fresh,validate,migrate,retrack,saveRace,saveBuild,carFields,trackFields,presets,ruleDefaults,validTime};
if (typeof module==='object') module.exports=api;
else root.DerbyStore=api;
})(globalThis);
