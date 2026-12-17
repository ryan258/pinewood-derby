(function(root) {
'use strict';
const {simulate,sample} = typeof module==='object'?require('./physics'):root.Derby;
const {carFields,validTime} = typeof module==='object'?require('./store'):root.DerbyStore;
const mean = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
const median = xs => {
  const a=[...xs].sort((p,q)=>p-q), m=a.length>>1;
  return a.length%2?a[m]:(a[m-1]+a[m])/2;
};
// Modified z-score (Iglewicz and Hoaglin): 0.6745·|x − median| / MAD > 3.5.
// A 3 SD rule cannot fire for n ≤ 10, because the suspect run inflates the SD.
// When MAD is 0, scale by the mean absolute deviation instead (1.2533·MeanAD).
function outliers(values) {
  const mid=median(values), dev=values.map(v=>Math.abs(v-mid));
  const mad=median(dev), scale=mad?mad/0.6745:1.253314*mean(dev);
  return scale?values.flatMap((v,i)=>dev[i]/scale>3.5?[i+1]:[]):[];
}
// Lane for heat k when a car starts in lane `start` and moves up one lane per heat on an L-lane track.
const laneAt=(start,k,lanes)=>lanes?(start-1+k)%lanes+1:start;
// rotate = lanes on the track, or 0 to keep every unmarked reading in the default lane.
function parseTimes(text,defaultLane,rotate=0) {
  if (rotate && !(defaultLane>=1 && defaultLane<=rotate)) throw Error('Start lane must be 1 to '+rotate+'.');
  let heat=0;
  return text.split(/\r?\n/).flatMap((line,i)=>{
    if (!line.trim()) return [];
    const [time,lane=String(laneAt(defaultLane,heat,rotate)),extra]=line.trim().split(/\s*[,;]\s*|\s+/);
    heat++;
    if (!validTime(time) || extra!==undefined || !/^\d+$/.test(lane) ||
      !Number.isSafeInteger(+lane) || +lane<1) throw Error('Check line '+(i+1)+'. Use seconds (0 to 300) and an optional positive lane number.');
    return [{time,lane:+lane}];
  });
}
// True when the cars ran different lane mixes and no lane offsets could correct for it.
function confounded(log,offsets) {
  if (offsets.size || !log.every(rows=>rows.length)) return false;
  const share=(rows,l)=>rows.filter(r=>r.lane===l).length/rows.length;
  return [...new Set(log.flat().map(r=>r.lane))].some(l=>Math.abs(share(log[0],l)-share(log[1],l))>1e-9);
}
// Estimate relative lane effects only from cars covering the entire set of lanes.
// Center each car separately so a faster build cannot make its lane look faster.
function laneOffsets(log) {
  const lanes=[...new Set(log.flat().map(r=>r.lane))];
  const offsets=new Map();
  if (lanes.length<2 || lanes.includes(null)) return offsets;
  const rotations=[];
  for (const rows of log) {
    const groups=new Map(lanes.map(l=>[l,[]]));
    for (const row of rows) groups.get(row.lane).push(+row.time);
    const means=lanes.map(l=>mean(groups.get(l)));
    if (!means.every(Number.isFinite)) continue;
    const center=mean(means);
    rotations.push(means.map(m=>m-center));
  }
  if (rotations.length) lanes.forEach((l,i)=>offsets.set(l,mean(rotations.map(r=>r[i]))));
  return offsets;
}
// Two-sided 95% Student t critical values. Use a large-df expansion above 30.
function critical(df) {
  if(df<=30) return [null,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,
    2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086,2.080,2.074,2.069,
    2.064,2.060,2.056,2.052,2.048,2.045,2.042][df];
  return 1.959964+2.3723/df+2.8225/df**2+2.556/df**3;
}
// A car that covered every lane helped estimate the offsets, which costs it lanes − 1 degrees of freedom.
// ponytail: charges the full cost to each covering car even when offsets are shared, slightly conservative.
function statistics(rows,offsets) {
  const n=rows.length;
  if (!n) return null;
  const covered=offsets.size && [...offsets.keys()].every(l=>rows.some(r=>r.lane===l));
  const df=n-1-(covered?offsets.size-1:0);
  const raw=rows.map(r=>+r.time);
  const values=rows.map(r=>+r.time-(offsets.get(r.lane)||0));
  const avg=mean(values);
  const sd=df>0?Math.sqrt(values.reduce((sum,v)=>sum+(v-avg)**2,0)/df):null;
  const ci=df>0?critical(df)*sd/Math.sqrt(n):null;
  return {n,df,mean:avg,raw:mean(raw),sd,ci,outliers:outliers(values)};
}
// Welch interval on the measured difference A − B (positive means B was faster).
// Planning targets 80% power at 5% two-sided: n ≈ 2((1.96 + 0.8416)σ/δ)², σ² the mean of both variances.
const Z_POWER=1.96+0.8416;
function analyze(log,gap) {
  const offsets=laneOffsets(log);
  const stats=log.map(rows=>statistics(rows,offsets));
  const lanesUnknown=log.flat().some(r=>r.lane===null);
  const result={offsets,stats,lanesUnknown,confounded:!lanesUnknown && confounded(log,offsets)};
  if (!stats.every(s=>s && s.sd!==null)) return result;
  const [a,b]=stats;
  const va=a.sd**2/a.n, vb=b.sd**2/b.n;
  result.diff=a.mean-b.mean;
  result.se=Math.sqrt(va+vb);
  // Identical or perfectly lane-corrected readings cannot establish repeatability.
  if (result.se<1e-12) return result;
  result.df=(va+vb)**2/(va**2/a.df+vb**2/b.df);
  // ponytail: floor the Welch df to index the t table, slightly conservative.
  result.diffCI=critical(Math.max(1,Math.floor(result.df)))*result.se;
  result.distinct=Math.abs(result.diff)>result.diffCI;
  if (gap==null) return result;
  result.resolved=gap>=Z_POWER*result.se;
  const variance=(a.sd**2+b.sd**2)/2;
  result.needed=gap>0?Math.max(2,Math.ceil(2*variance*(Z_POWER/gap)**2)):Infinity;
  return result;
}
// Solve for one rolling loss on the track. Cars and Garage builds are never changed.
function fitTrackLoss(car,track,target) {
  if (!Number.isFinite(target)) throw Error('Measure Car A first.');
  let lo=-car.rolling, hi=carFields.rolling[3];
  const time=v=>{
    const r=simulate(car,{...track,rolling:v});
    return r.finished?r.time:Infinity;
  };
  const error='Car A’s mean is outside the fit range. Check the track, time and other losses.';
  if (target<time(lo)-1e-9 || target>time(hi)+1e-9) throw Error(error);
  for(let j=0;j<40;j++) {
    const mid=(lo+hi)/2;
    if(time(mid)<target) lo=mid;
    else hi=mid;
  }
  if (Math.abs(time(lo)-target)>1e-7) throw Error(error);
  return +lo.toFixed(10);
}
// Rule keys, plus 'rear' when the rear axle sits beyond the car's own overall length.
function violations(car,rules) {
  const broken=Object.keys(rules).filter(k=>k==='spin'?car[k]<rules[k]:car[k]>rules[k]);
  return car.rear>car.bodyLength?[...broken,'rear']:broken;
}
function steps(car,k,rules) {
  const [,,min,max,,inc]=carFields[k];
  const low=k==='spin'?rules.spin:min;
  const high=k==='weight'?rules.weight:max;
  const count=Math.min(5,Math.floor((high-low)/inc+1e-9)+1);
  const delta=count===5 || k==='spin'?inc:(high-low)/4;
  const n=k==='spin'?count:high===low?1:5;
  const start=Math.max(low,Math.min(high-delta*(n-1),car[k]-2*delta));
  const vals=Array.from({length:n},(_,i)=>Math.min(high,Math.max(low,+(start+i*delta).toFixed(10))));
  if(car[k]>=low && car[k]<=high) {
    const closest=vals.reduce((a,v,i)=>Math.abs(v-car[k])<Math.abs(vals[a]-car[k])?i:a,0);
    vals[closest]=car[k];
  }
  return [...new Set(vals)];
}
function sensitivity(car,track,rules) {
  const base=simulate(car,track);
  if(!base.finished) return [];
  const rows=[];
  for (const [k,[,,min,max,,inc]] of Object.entries(carFields)) {
    if(!inc) continue;
    let best;
    for(const direction of [-1,1]) {
      const value=+(car[k]+direction*inc).toFixed(10);
      const candidate={...car,[k]:value};
      if(value<min || value>max || violations(candidate,rules).length) continue;
      const run=simulate(candidate,track);
      if(!run.finished) continue;
      const gain=(base.time-run.time)*1000;
      if(gain>1e-6 && (!best || gain>best.gain)) best={k,value,gain};
    }
    if(best) rows.push(best);
  }
  return rows.sort((a,b)=>b.gain-a.gain);
}
function gapSeries(a,b) {
  const distance=Math.min(a.distance,b.distance);
  return Array.from({length:321},(_,i)=>{
    const s=distance*i/320;
    return {s,ms:(sample(b,s,'s').t-sample(a,s,'s').t)*1000};
  });
}
const helpers={
  angle:(rise,run)=>Math.atan2(rise,run)*180/Math.PI,
  balance:(wheelbase,front,rear)=>wheelbase*front/(front+rear),
  inertia:(moi,wheel,diameter)=>moi/(wheel*(diameter*25.4/2)**2)
};
const api={laneAt,parseTimes,analyze,fitTrackLoss,violations,steps,sensitivity,gapSeries,helpers};
if(typeof module==='object') module.exports=api;
else root.DerbyAnalysis=api;
})(globalThis);
