'use strict';
const $ = id => document.getElementById(id);
const icon = id => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
const escapeText = v => String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const {defaults, simulate, compare, geometry, sample, IN} = Derby;
const lanes = ['A','B'];
const mph = v => (v / 0.44704).toFixed(2);
const seconds = run => run.finished ? run.time.toFixed(3)+' s' : 'DNF';
const {fresh, migrate, presets, carFields, trackFields, saveBuild} = DerbyStore;
const {laneAt,analyze,parseTimes,fitTrackLoss,steps,violations,sensitivity,gapSeries,helpers} = DerbyAnalysis;
const lengths = {358:35,442:42,526:49};
const trackLabel = t => lengths[t.length] && ['drop','angle','radius','density'].every(k=>t[k]===defaults[k])
  ? lengths[t.length]+' ft · Aluminum' : 'Custom · '+t.length+' in';
const key = 'derby-lab-v1';
let state=fresh(), raw=null, unreadable=false, conflict=false, storageBlocked=false;
try {
  raw=localStorage.getItem(key);
  if (raw!==null) state=migrate(JSON.parse(raw));
} catch {
  if (raw===null) storageBlocked=true;
  else unreadable=true;
}
function statusLabel(saved) {
  const label=saved?'Saved locally':'Session only';
  if ($('saved').textContent!==label) {
    $('saved').innerHTML=(saved?icon('checkmark'):'')+label;
    $('saved').classList.toggle('unsaved',!saved);
  }
  const days=Math.max(0,Math.floor((Date.now()-state.lastBackup)/86400000));
  const note=state.lastBackup?'Last backup '+days+' day'+(days===1?'':'s')+' ago':'Export first backup';
  if ($('backup').textContent!==note) $('backup').textContent=note;
}
function warn(message) {
  $('warning').hidden=false;
  $('warning').textContent=message;
}
function lockStorage() {
  conflict=true;
  statusLabel(false);
  warn('Changed in another tab. Export any unsaved work, then reload to continue.');
}
window.addEventListener('storage',e=>{
  if ((e.key===key || e.key===null) && e.storageArea===localStorage) lockStorage();
});
function persist() {
  if (conflict || unreadable || storageBlocked) return statusLabel(false);
  try {
    if (localStorage.getItem(key)!==raw) return lockStorage();
    const next=JSON.stringify(state);
    if (next!==raw) localStorage.setItem(key,next);
    raw=next;
    statusLabel(true);
    $('warning').hidden=true;
  } catch {
    statusLabel(false);
    warn('Could not save locally. Export a backup before closing.');
  }
}
function exportBackup(name='derby-lab.json') {
  state.lastBackup=Date.now();
  download(name,JSON.stringify(state,null,2),'application/json');
  persist();
}
function recovery() {
  modal('Recover stored data',`<p>The saved workspace could not be read. Your original data is still in this browser. Download it before starting fresh. Closing this window keeps this session separate.</p>
    <button id="raw" class="outline">Download stored data</button>
    <button id="fresh" class="primary">Start fresh</button>`);
  $('raw').onclick=()=>download('derby-lab-recovery.json',raw,'application/json');
  $('fresh').onclick=()=>{
    if(conflict) return closeModal();
    if ($('fresh').textContent==='Start fresh') {
      $('fresh').textContent='Confirm replacement';
      return;
    }
    unreadable=false;
    state=fresh();
    setup();calculate();closeModal();
  };
}
let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(()=>$('toast').hidden=true,3600);
}
const active = () => state.cars[state.lane];
let runs, result, view=0, playing=false, elapsed=0, duration, stamp=0, frame, record=false;
function field(k,config,v) {
  const [name,unit,min,max,step] = config;
  const attr = `min="${min}" max="${max}" value="${v}" data-key="${k}"`;
  const title = name+' '+unit;
  return `<div class="field"><div class="row"><label for="n-${k}">${name}</label>
    <span class="num"><input id="n-${k}" type="number" step="${k==='spin'?1:'any'}" aria-label="${title}" ${attr} required>${unit}</span></div>
    <input id="s-${k}" type="range" step="${step}" aria-label="${title}" ${attr}></div>`;
}
function fill(input) {
  input.style.setProperty('--pct',100*(+input.value-input.min)/(input.max-input.min)+'%');
}
function wireFields(parent,fields,values,update) {
  parent.innerHTML = Object.entries(fields).map(([k,f])=>field(k,f,values[k])).join('');
  for (const input of parent.querySelectorAll('input')) {
    const k = input.dataset.key, range = $('s-'+k), num = $('n-'+k);
    fill(range);
    input.oninput = () => {
      if (!input.validity.valid) return;
      const v = input.valueAsNumber;
      if (input===num) range.value=v;
      else num.value=v;
      fill(range);
      update(k,v);
    };
    if (Object.hasOwn(carFields,k)) input.onchange=announce;
    if (input===num) input.onblur=()=>{
      if (!input.validity.valid) {
        input.value=values[k];
        toast('Restored '+values[k]+'. Choose '+input.min+' to '+input.max+'.');
      }
    };
  }
}
function switchTo(id,i) {
  for (const b of $(id).children) b.setAttribute('aria-pressed',+b.dataset.id===i);
}
function designMenu() {
  const car = active();
  const original=state.garage.find(c=>c.id===car.id);
  const matches=p=>p.name===car.name && p.shape===car.shape && Object.keys(carFields).every(k=>p[k]===car[k]);
  const same=original?-1:presets.findIndex(matches);
  const edited=original?!matches(original):same<0;
  $('design').innerHTML=(same<0?`<option value="-1" disabled>${escapeText(car.name)}${edited?' · edited':''}</option>`:'')+
    presets.map((p,i)=>`<option value="${i}">${p.name}</option>`).join('');
  $('design').value=same;
}
function setup() {
  switchTo('lanes',state.lane);
  document.documentElement.style.setProperty('--lane',state.lane?'var(--b)':'var(--a)');
  $('duplicate').innerHTML=icon('copy')+'Copy '+lanes[state.lane]+' to '+lanes[1-state.lane];
  $('drawing').innerHTML=Art.car(state.lane,active().shape,'preview');
  designMenu();
  function edit(k,v) {
    active()[k]=v;
    designMenu();
    calculate(false,false);
  }
  $('speak').checked=state.speak;
  const fields = Object.entries(carFields);
  wireFields($('primary'),Object.fromEntries(fields.slice(0,4)),active(),edit);
  wireFields($('secondary'),Object.fromEntries(fields.slice(4)),active(),edit);
  sweep();
}
function selectLane(i) {
  state.lane=i;
  setup();
  persist();
}
function replaceCar(c,i=state.lane) {
  state.cars[i]={...c};
  state.lane=i;
  setup();
  calculate();
}
function calculate(keepTimes=false,notify=true) {
  if (!keepTimes) delete state.measured;
  runs=state.cars.map(c=>simulate(c,state.track));
  result=compare(...runs);
  duration=Math.max(...runs.map(r=>r.time));
  $('trackName').textContent=state.track.name || trackLabel(state.track);
  $('speed').value=state.rate;
  rewind();
  report();
  showMeasured();
  if (notify) announce();
  sweep();
  persist();
}
function renderRace() {
  const g=geometry(state.track);
  const transition = Math.max(.18,Math.min(.8,g.flatStart/g.length));
  runs.forEach((r,i)=>{
    const progress = sample(r,elapsed).s/g.length;
    $('racer'+i).setAttribute('transform',Art.position(i,progress,transition));
  });
  $('timer').textContent=elapsed.toFixed(3)+' s';
  $('seek').value=duration ? elapsed/duration*10000 : 0;
  $('seek').setAttribute('aria-valuetext',elapsed.toFixed(3)+' seconds');
  fill($('seek'));
}
function actionLabel() {
  $('run').innerHTML=playing? icon('pause')+'Pause' : icon('play')+(elapsed>=duration?'Replay':elapsed?'Resume':'Run race');
}
function pause() {
  playing=false;
  cancelAnimationFrame(frame);
  actionLabel();
}
function rewind() {
  elapsed=0;
  record=false;
  pause();
  renderRace();
}
function saveRace(measured) {
  if (DerbyStore.saveRace(state,measured)) persist();
}
function announce() {
  $('announcement').textContent=outcome(result);
}
// Chrome fills the voice list asynchronously, so the first call can see an empty list.
// Wait once for voiceschanged, or 1.5 s if it never fires, then decide.
function speakVerdict(retry=true) {
  const synth=window.speechSynthesis;
  const voices=synth?.getVoices()||[];
  if(!voices.length && synth && retry) {
    let done=false;
    const again=()=>{ if(!done){done=true;speakVerdict(false);} };
    synth.addEventListener('voiceschanged',again,{once:true});
    setTimeout(again,1500);
    return;
  }
  const voice=voices.find(v=>v.localService && /^en/i.test(v.lang));
  if(!voice) return toast('No local English voice available.');
  const {winner,gap}=result;
  const words=winner<0 || gap===null?outcome(result):
    lanes[winner]+' wins by '+(gap<.0005?'less than one':Math.round(gap*1000))+' milliseconds';
  const phrase=new SpeechSynthesisUtterance(words);
  phrase.voice=voice;
  synth.cancel();
  synth.speak(phrase);
}
function tick(now) {
  if (!playing) return;
  elapsed=Math.min(duration,elapsed+Math.max(0,now-stamp)*.001*state.rate);
  stamp=now;
  renderRace();
  if (elapsed<duration) frame=requestAnimationFrame(tick);
  else {
    pause();
    if (record) {
      saveRace();
    }
    record=false;
    $('announcement').textContent='Race complete. '+outcome(result);
    if (state.speak) speakVerdict();
  }
}
function play() {
  if (playing) return pause();
  if (elapsed>=duration) rewind();
  if (!elapsed) record=true;
  playing=true;
  actionLabel();
  stamp=performance.now();
  frame=requestAnimationFrame(tick);
}
function outcome({winner,gap,margin}) {
  if (gap===null) return winner<0?'Both cars stopped before the finish.':'Only Car '+lanes[winner]+' finished.';
  if (winner<0) return 'Dead heat. Both cars finish together.';
  return `Car ${lanes[winner]} wins by ${gap<.0005?'less than 0.001':gap.toFixed(3)} s (${margin<.05?'<0.1':margin.toFixed(1)} in)`;
}
function badge(i) {
  const c=state.cars[i];
  return `<div class="carLabel">${Art.car(i,c.shape,'row'+i)}<div><b><i class="dot ${i?'blue':''}"></i>Car ${lanes[i]}</b><small title="${escapeText(c.name)}">${escapeText(c.name)}</small></div></div>`;
}
function table(headers,values) {
  return `<div class="scroll"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
    <tbody>${runs.map((r,i)=>'<tr>'+[badge(i),...values(r,i)].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
function chart() {
  const length=state.track.length*IN;
  const top=Math.max(2,Math.ceil(Math.max(...runs.map(r=>r.peak))/.44704/4)*4);
  let svg='<svg viewBox="0 0 720 226" role="img" aria-label="Speed in miles per hour over distance in feet" fill="#52606e" font-size="14">';
  for(let j=0;j<=4;j++) {
    const y=180-40*j, x=54+157*j;
    svg+=`<path d="M54 ${y}H682" stroke="#dbe2e8"/><text x="43" y="${y+5}" text-anchor="end">${top*j/4}</text>
    <text x="${x}" y="207" text-anchor="middle">${(state.track.length/12*j/4).toFixed(1)}</text>`;
  }
  runs.forEach((r,i)=>{
    const points = Array.from({length:321},(_,j)=>{
      const s=r.distance*j/320;
      return (54+s/length*628).toFixed(2)+','+(180-sample(r,s,'s').v/.44704/top*160).toFixed(2);
    });
    svg+=`<polyline points="${points.join(' ')}" stroke="${i?'#2774e8':'#f96210'}" stroke-width="3.5" ${i?'stroke-dasharray="8 5"':''} fill="none"/>`;
  });
  return '<div class="chart"><div class="legend"><i class="dot"></i>Car A<i class="dot blue"></i>Car B · mph over feet</div>'+svg+'</svg></div>';
}
function report() {
  switchTo('views',view);
  const {winner}=result;
  if(view===0) {
    $('report').innerHTML=table(['Car','Finish time','Peak speed','Finish speed'],r=>[
      '<strong>'+seconds(r)+'</strong>',mph(r.peak)+' mph',r.finished?mph(r.speed)+' mph':'—']);
  } else if(view===1) $('report').innerHTML=chart();
  else if(view===3) $('report').innerHTML=gapChart();
  else $('report').innerHTML=table(['Car','Motion','Wheel spin','Axles','Rolling','Air'],r=>
    [r.translation,r.rotation,r.losses.axle,r.losses.rolling,r.losses.air].map(n=>n.toFixed(3)))+
    '<p>Joules at the finish or stop. Motion and wheel spin retain energy. Axles, rolling and air account for the losses.</p>';
  const box=$('verdict');
  const warnings=state.cars.flatMap((c,i)=>violations(c,state.rules).map(k=>
    'Car '+lanes[i]+' · '+(k==='rear'?'Nose to rear axle '+c.rear+' in exceeds overall length '+c.bodyLength+' in':
      carFields[k][0]+' '+c[k]+' ('+(k==='spin'?'min ':'max ')+state.rules[k]+')')));
  $('violations').hidden=!warnings.length;
  $('violations').textContent='Outside race rules · '+warnings.join(' • ');
  box.style.setProperty('--tint',['#fff4e9','#edf5ff','#f3f5f7'][winner<0?2:winner]);
  box.style.setProperty('--win',['#c44800','#185fca','#526070'][winner<0?2:winner]);
  $('prediction').innerHTML=icon('flag')+'<strong>'+escapeText(outcome(result))+'</strong>';
}
function gapChart() {
  const data=gapSeries(...runs);
  const span=Math.max(1,Math.ceil(Math.max(...data.map(x=>Math.abs(x.ms)))));
  const g=geometry(state.track);
  const x=s=>54+s/g.length*628;
  const path=data.map(p=>x(p.s).toFixed(2)+','+(100-78*p.ms/span).toFixed(2)).join(' ');
  const markers=[g.straight,g.flatStart].map(s=>`<path d="M${x(s)} 18v164" stroke="#778899" stroke-dasharray="4 4"/>`).join('');
  const at=s=>1000*(sample(runs[1],s,'s').t-sample(runs[0],s,'s').t);
  const describe=s=>s>data.at(-1).s+1e-8?'unreached':at(s).toFixed(2)+' ms';
  return `<div class="chart"><div class="legend">Time gap in ms · positive favors A, negative favors B</div>
    <svg viewBox="0 0 720 220" role="img" aria-label="Time difference over feet. Dashed lines mark the start and end of the curve." fill="#52606e" font-size="14">
    <rect x="54" y="22" width="628" height="78" fill="#fff2e8"/><rect x="54" y="100" width="628" height="78" fill="#edf5ff"/>
    <path d="M54 100H682" stroke="#748190"/>${markers}
    ${[span,0,-span].map((v,i)=>`<text x="49" y="${27+78*i}" text-anchor="end">${v}</text>`).join('')}
    ${[0,1,2,3,4].map(i=>`<text x="${54+157*i}" y="204" text-anchor="middle">${(state.track.length*i/48).toFixed(1)} ft</text>`).join('')}
    <polyline points="${path}" stroke="#253c55" stroke-width="3" fill="none"/></svg></div>
    <p>Curve entry ${describe(g.straight)} · flat starts ${describe(g.flatStart)} · finish ${describe(g.length)}</p>`;
}
// ponytail: rotation settings last for this tab only. Store them on the track if retyping them gets old.
const timerPrefs={rotate:false,lanes:2};
function checkTimer() {
  modal('Check with timer',`<p>Paste one time in seconds per line, in heat order. Unmarked lines use the lane below. Add a lane after a time, like <b>3.0561, 2</b>, to override it. Leave either car blank. Each save records a new session.</p>
    <form id="measureForm"><div class="row"><label><input type="checkbox" id="rotate" ${timerPrefs.rotate?'checked':''}> Rotate each heat</label>
    <label>Lanes on track <input type="number" id="laneCount" min="2" step="1" value="${timerPrefs.lanes}" required></label></div>
    <p id="plan" class="hint" role="status"></p><div class="pair">${lanes.map((lane,i)=>`<div>
    <label for="timed${i}">Car ${lane} · model ${seconds(runs[i])}</label>
    <textarea id="timed${i}" rows="5" placeholder="Seconds, lane" spellcheck="false"></textarea>
    <label><span class="laneLabel">Default lane</span> <input type="number" min="1" step="1" value="${i+1}" id="lane${i}" aria-label="Car ${lane} lane" required></label></div>`).join('')}</div>
    <p id="error" class="error" role="alert"></p>
    <button class="primary">Compare and save</button></form>`);
  const plan=()=>{
    const rotate=$('rotate').checked, count=$('laneCount').valueAsNumber;
    for (const l of $('content').querySelectorAll('.laneLabel')) l.textContent=rotate?'Start lane':'Default lane';
    $('laneCount').disabled=!rotate;
    $('plan').textContent=!rotate?'Unmarked readings stay in one lane per car. Lane bias then mixes into the difference.':
      !(count>=2)?'Enter at least 2 lanes.':
      Array.from({length:Math.min(count,4)},(_,k)=>'Heat '+(k+1)+' · '+lanes.map((l,i)=>l+' lane '+laneAt($('lane'+i).valueAsNumber,k,count)).join(', ')).join(' · ')+(count>4?' …':'');
  };
  for (const id of ['rotate','laneCount','lane0','lane1']) $(id).oninput=plan;
  plan();
  $('measureForm').onsubmit=e=>{
    e.preventDefault();
    const log=[];
    timerPrefs.rotate=$('rotate').checked;
    if (timerPrefs.rotate) timerPrefs.lanes=$('laneCount').valueAsNumber;
    for (const i of [0,1]) {
      try {log.push(parseTimes($('timed'+i).value,$('lane'+i).valueAsNumber,timerPrefs.rotate?timerPrefs.lanes:0));}
      catch(err) { $('error').textContent='Car '+lanes[i]+' · '+err.message;return; }
    }
    if (!log.some(rows=>rows.length)) {
      $('error').textContent='Enter at least one measured time in seconds.';
      return;
    }
    saveRace(log);
    showMeasured();
    closeModal();
    $('measured').focus();
  };
  $('timed0').focus();
}
function showMeasured() {
  const log=state.measured, box=$('measured');
  box.hidden=!log;
  if (!log) {box.replaceChildren();return;}
  box.tabIndex=-1;
  const {stats,offsets,se,diff,diffCI,distinct,resolved,needed,confounded,lanesUnknown}=analyze(log,result.gap);
  const details=stats.map((s,i)=>{
    if (!s) return '';
    const residual=(s.mean-runs[i].time)*1000;
    const raw=log[i].map(r=>r.time+' s · '+(r.lane?'lane '+r.lane:'unknown lane')).join(', ');
    return `<div class="reading"><b>Car ${lanes[i]} · n = ${s.n} · ${offsets.size?'adjusted ':''}mean ${s.mean.toFixed(5)} s</b>
      <br>${s.sd===null?'Repeat for SD and 95% CI'+(s.n>1?' (lane offsets use up these readings)':''):'SD '+(s.sd*1000).toFixed(2)+' ms · 95% CI ±'+(s.ci*1000).toFixed(2)+' ms'}
      <br>${runs[i].finished?'Residual (timer − model) '+residual.toFixed(2)+' ms':'Model stopped short'}
      ${s.outliers.length?'<br><b>Possible outlier · check rows '+s.outliers.join(', ')+' (kept)</b>':''}
      <details><summary>Raw mean ${s.raw.toFixed(5)} s · readings</summary>${escapeText(raw)}</details></div>`;
  }).join('');
  const ms=v=>(v*1000).toFixed(2);
  const ahead=d=>Math.abs(d)<1e-9?'Measured tie':'Car '+(d>0?'B':'A')+' ahead by '+ms(Math.abs(d))+' ms';
  const verdict=(confounded && stats.every(Boolean)?'Lane-confounded · ':'')+(!stats.every(Boolean)?'':
    diff===undefined?ahead(stats[0].mean-stats[1].mean)+'. Repeat each car for a confidence interval.':
    diffCI===undefined?ahead(diff)+'. No measurable spread.':
    distinct?'Car '+(diff>0?'B':'A')+' faster by '+ms(Math.abs(diff))+' ± '+ms(diffCI)+' ms (95% CI).':
    'Not distinguishable yet · A − B = '+ms(diff)+' ± '+ms(diffCI)+' ms (95% CI).');
  const resolution=se===undefined?'Need more readings per car to estimate spread: at least two, plus one for each extra lane when lane offsets are subtracted.':
    diffCI===undefined?'Repeat at higher precision before estimating resolution.':
    result.gap===null?'Both cars must finish in the model to plan runs.':
    (resolved?'This session can detect the predicted gap (80% power).':'Too few runs to reliably detect the predicted gap.')+
    ' Predicted '+ms(result.gap)+' ms · SE '+ms(se)+' ms · '+
    (Number.isFinite(needed)?'about '+needed+' runs per car for 80% power.':'No finite estimate for a tie.');
  box.innerHTML=`<strong>Timer session</strong><div class="pair">${details}</div>
    <p>${offsets.size?'Estimated lane offsets subtracted · '+[...offsets].map(([l,v])=>'lane '+l+' '+(v*1000).toFixed(2)+' ms').join(', ')+'. Intervals assume fixed offsets.':
      confounded?'Lane-confounded. The cars ran different lane mixes, so lane bias is part of the difference. Next session, tick Rotate each heat.':
      lanesUnknown?'Unadjusted. Older readings have unknown lanes.':
      'Unadjusted. Rotate one car through every lane to estimate lane bias.'}</p>
    <b>${verdict}</b> ${resolution}
    ${stats[0]?`<div class="row"><button id="fit" class="outline">Fit track loss from A and check B</button></div>
      <small>Fits one rolling loss to this track. Car settings and Garage builds stay unchanged. B is never used to tune it. Save an unnamed track in Track settings.</small>`:'Measure Car A to fit a track loss.'}
    <div role="status" id="fitNote"></div>`;
  if (stats[0]) $('fit').onclick=()=>{
    let value;
    try { value=fitTrackLoss(state.cars[0],state.track,stats[0].mean); }
    catch(e) { $('fitNote').textContent=e.message;return; }
    state.track.rolling=value;
    const saved=state.tracks.find(t=>t.name===state.track.name);
    if (saved && Object.keys(trackFields).every(k=>saved[k]===state.track[k])) saved.rolling=value;
    calculate(true);
    $('fitNote').textContent='Track rolling loss '+fitLabel(value)+'. '+
      (!stats[1]?'Measure B for a check.':!runs[1].finished?'B did not finish.':
       'B residual '+((stats[1].mean-runs[1].time)*1000).toFixed(2)+' ms.');
    $('fit').focus({preventScroll:true});
  };
}
const experiments=Object.keys(carFields).filter(k=>carFields[k][5]);
const options=experiments.map(k=>`<option value="${k}">${carFields[k][0]}</option>`).join('');
const display=value=>String(+value.toFixed(6));
function preview(changes) {
  const candidate={...active(),...changes};
  if(violations(candidate,state.rules).length) return null;
  const r=simulate(candidate,state.track);
  return r.finished?r.time:Infinity;
}
function sweep() {
  const k=$('variable').value;
  const [name,unit]=carFields[k];
  const car=active(), vals=steps(car,k,state.rules);
  $('sweepNote').textContent='Only '+name.toLowerCase()+' changes. Choose a result for Car '+lanes[state.lane]+'.';
  $('sweep').innerHTML=vals.map((v,i)=>{
    const t=preview({[k]:v});
    return `<button data-value="${v}" title="Shortcut ${i+1}" class="${v===car[k]?'current':''}" aria-pressed="${v===car[k]}" ${t===null?'disabled':''}>${display(v)} ${unit}<small>${t===null?'Rule limit':isFinite(t)?t.toFixed(4)+' s':'DNF'}</small></button>`;
  }).join('');
  if ($('second').value===k) $('second').value=k==='weight'?'balance':'weight';
  for(const o of $('second').options) o.disabled=o.value===k;
  if ($('matrix').open) heatmap();
  if ($('ranking').open) gains();
}
function heatmap() {
  const x=$('variable').value,y=$('second').value;
  const columns=steps(active(),x,state.rules), rows=steps(active(),y,state.rules);
  const grid=rows.map(b=>columns.map(a=>preview({[x]:a,[y]:b})));
  const times=grid.flat().filter(Number.isFinite);
  const min=Math.min(...times),max=Math.max(...times);
  const axis=k=>carFields[k].slice(0,2).join(' ');
  $('heat').innerHTML=`<p>Across · ${axis(x)}. Down · ${axis(y)}. Darker green is faster. Choose a time in seconds to apply both values.</p>
    <div class="scroll"><table><thead><tr><th>↓ / →</th>${columns.map(a=>'<th>'+display(a)+'</th>').join('')}</tr></thead>
    <tbody>${grid.map((row,i)=>`<tr><th>${display(rows[i])}</th>${row.map((t,j)=>{
      if(!Number.isFinite(t)) return '<td>'+(t===null?'Limit':'DNF')+'</td>';
      const shade=(max-t)/(max-min || 1);
      return `<td><button data-x="${columns[j]}" data-y="${rows[i]}" aria-label="${axis(x)} ${columns[j]}, ${axis(y)} ${rows[i]}, ${t.toFixed(4)} seconds" style="background:hsl(160 52% ${96-shade*32}%)">${t.toFixed(4)}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function gains() {
  const rows=sensitivity(active(),state.track,state.rules);
  $('gains').innerHTML=`<p>Predicted gain per allowed step on Car ${lanes[state.lane]}. Each step starts from the same setup.</p>`+
    (rows.map(({k,value,gain})=>`<button class="gain" data-key="${k}" data-value="${value}"><span>${carFields[k][0]} · ${display(active()[k])} → ${display(value)} ${carFields[k][1]}</span><b>${gain.toFixed(2)} ms</b></button>`).join('') ||
      '<p>No faster legal step found. Check the rules and whether this car finishes.</p>');
}
function applyChanges(changes) {
  Object.assign(active(),changes);
  setup();calculate();
}
function rulesDialog() {
  modal('Race rules',`<p>Editable examples. Check your event’s rules. Overall dimensions affect eligibility only. The solver uses the nose-to-axle distance.</p>
    <form id="rulesForm">${Object.keys(DerbyStore.ruleDefaults).map(k=>{
      const [name,unit,min,max]=carFields[k];
      return `<label class="row">${k==='spin'?'Minimum wheels spinning':'Maximum '+name.toLowerCase()+' ('+unit+')'}
        <input type="number" id="rule-${k}" value="${state.rules[k]}" step="${k==='spin'?1:'any'}" min="${min}" max="${max}" required></label>`;
    }).join('')}<button class="primary">Apply rules</button></form>`);
  $('rulesForm').onsubmit=e=>{
    e.preventDefault();
    for (const k of Object.keys(DerbyStore.ruleDefaults)) state.rules[k]=$('rule-'+k).valueAsNumber;
    report();sweep();persist();closeModal();
  };
}
function measurementDialog() {
  modal('Measure Car '+lanes[state.lane],`<form id="balanceForm">
    <h3>Balance from two scales</h3><p>Use the same units for both axle loads.</p>
    <label class="row">Wheelbase (in)<input id="wheelbase" type="number" step="any" min="0" required></label>
    <label class="row">Front load<input id="front" type="number" step="any" min="0" required></label>
    <label class="row">Rear load<input id="rearLoad" type="number" step="any" min="0" required></label>
    <button class="primary">Apply balance</button></form>
    <form id="inertiaForm"><h3>Wheel inertia</h3><p>Using ${active().wheel} g per wheel and ${active().diameter} in diameter.</p>
    <label class="row">MOI (g·mm²)<input id="moi" type="number" step="any" min="0" required></label>
    <button class="primary">Apply inertia factor</button></form>
    <p id="helperError" class="error" role="alert"></p>`);
  for (const [k,inputs] of [['balance',['wheelbase','front','rearLoad']],['inertia',['moi']]]) {
    $(k+'Form').onsubmit=e=>{
      e.preventDefault();
      const args=inputs.map(id=>$(id).valueAsNumber);
      const v=helpers[k](...args,active().wheel,active().diameter);
      const [name,unit,min,max]=carFields[k];
      if(!(v>=min && v<=max)) {
        $('helperError').textContent='Check your readings. '+name+' must be between '+min+' and '+max+' '+unit+'.';
        return;
      }
      applyChanges({[k]:v});
      closeModal();toast(name+' set to '+display(v)+' '+unit);
    };
  }
}
function modal(title,html) {
  if (playing) pause();
  $('modalTitle').textContent=title;
  $('content').innerHTML=html;
  if (!$('modal').open) $('modal').showModal();
  $('modal').scrollTop=0;
}
function closeModal() { $('modal').close(); }
const fitLabel = v => (v<0?'':'+')+display(v)+' added to each car';
function trackDialog() {
  let draft=structuredClone(state.track), base=structuredClone(draft);
  const fitNote=()=>{
    const fitted=draft.rolling!==undefined, kept=fitted && DerbyStore.retrack(base,draft).rolling!==undefined;
    $('clearFit').hidden=!kept;
    $('trackFit').textContent=!fitted?'No fit. Cars use their own loss settings.':
      kept?'Fitted track rolling loss · '+fitLabel(draft.rolling):
      'Track inputs changed. Applying will forget the fit, so refit from a new timer session.';
  };
  modal('Track settings',`<label for="course">Saved tracks and presets</label>
    <select id="course"><option disabled value="0">Custom track</option>
      ${state.tracks.map((t,i)=>`<option value="t${i}">${escapeText(t.name)}</option>`).join('')}
      ${Object.entries(lengths).map(([inches,feet])=>`<option value="${inches}">${feet} ft aluminum · ${inches} in timed</option>`).join('')}</select>
    <p id="trackFit"></p><button id="clearFit" class="outline">Forget fit on apply</button>
    <p>Measure angle and drop first. The preset angle and straight–arc–flat profile are estimates. Nominal length includes the stopping area.</p>
    <details><summary>Calculate angle from rise and run</summary>
      <p>Measure the vertical rise and horizontal run of a straight section. For an 84 in sloping section, leave run blank to use its length.</p>
      <form id="angleForm"><label class="row">Rise (in)<input type="number" id="rise" min="0" step="any" required></label>
      <label class="row">Horizontal run (in)<input type="number" id="horizontal" min="0" step="any"></label>
      <button class="outline">Use calculated angle</button><p id="angleNote" role="status"></p></form>
    </details>
    <form id="trackForm"><div id="trackFields"></div><p id="invalid" class="error" role="alert"></p>
    <label>Track name (optional)<input type="text" id="courseName" maxlength="60"></label>
    <button class="primary" id="applyTrack">Apply track</button></form>`);
  function draw() {
    const index=state.tracks.findIndex(t=>t.name===draft.name);
    $('course').value=index>=0?'t'+index:trackLabel(draft).startsWith('Custom')?0:draft.length;
    $('courseName').value=draft.name||'';
    $('courseName').oninput();
    fitNote();
    wireFields($('trackFields'),trackFields,draft,(k,v)=>{
      draft[k]=v;
      $('course').value=0;
      $('invalid').textContent='';
      fitNote();
    });
  }
  $('clearFit').onclick=()=>{
    delete draft.rolling;
    $('clearFit').hidden=true;
    $('trackFit').textContent='Applying will forget this fit. Cars use their own loss settings.';
  };
  $('courseName').oninput=()=>{
    const name=$('courseName').value.trim();
    $('applyTrack').textContent=!name?'Apply track':state.tracks.some(t=>t.name===name)?'Update and apply track':'Save and apply track';
  };
  draw();
  $('course').onchange=e=>{
    const value=e.target.value;
    draft=value.startsWith('t')?structuredClone(state.tracks[+value.slice(1)]):{...defaults,length:+value};
    base=structuredClone(draft);
    draw();$('invalid').textContent='';
  };
  $('angleForm').onsubmit=e=>{
    e.preventDefault();
    const rise=$('rise').valueAsNumber;
    const run=$('horizontal').value===''?Math.sqrt(84**2-rise**2):$('horizontal').valueAsNumber;
    const angle=helpers.angle(rise,run);
    if(!(angle>=12 && angle<=45)) {
      $('angleNote').textContent='Check the dimensions. Angle must be 12° to 45°.';
      return;
    }
    $('n-angle').value=angle;
    $('n-angle').dispatchEvent(new Event('input'));
    $('angleNote').textContent='Ramp angle set to '+display(angle)+'°. Apply track to finish.';
  };
  $('trackForm').onsubmit=e=>{
    e.preventDefault();
    try { geometry(draft); } catch(err) { $('invalid').textContent=err.message;return; }
    draft=DerbyStore.retrack(base,draft);
    const name=$('courseName').value.trim();
    if(name) {
      draft.name=name;
      const i=state.tracks.findIndex(t=>t.name===name);
      if(i>=0) state.tracks[i]=structuredClone(draft);
      else state.tracks.push(structuredClone(draft));
    } else delete draft.name;
    const unchanged=Object.keys(trackFields).every(k=>draft[k]===state.track[k]) && draft.name===state.track.name;
    state.track=draft;
    setup();calculate(unchanged);
    closeModal();
  };
}
function saveCar() {
  const saved=state.garage.find(c=>c.id===active().id);
  modal('Save Car '+lanes[state.lane],`<form id="saveForm"><label for="carName">Name in Garage</label>
    <input type="text" id="carName" maxlength="60" value="${escapeText(active().name)}" required>
    <p>${summary(active())}</p>
    ${saved?`<button class="primary" value="update">Update “${escapeText(saved.name)}”</button>`:''}
    <button class="${saved?'outline':'primary'}" value="new">Save as new</button></form>`);
  $('carName').select();
  $('saveForm').onsubmit=e=>{
    e.preventDefault();
    const name=$('carName').value.trim() || active().name;
    saveBuild(state,name,e.submitter?.value==='update');
    persist();designMenu();report();
    closeModal();
    toast('Saved '+name+' to Garage');
  };
}
function summary(c) {
  return `${c.weight} oz · ${c.balance} in ahead of rear axle · μ ${c.axle} · Cd ${c.drag}`;
}
function download(name,data,type) {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function rankGarage() {
  const ranked=state.garage.map((saved,i)=>{
    const r=simulate(saved,state.track);
    return {i,car:saved,time:r.finished?r.time:Infinity};
  }).sort((a,b)=>a.time-b.time);
  const choices=ranked.map(({i,car,time})=>`<option value="${i}">${escapeText(car.name)} · ${isFinite(time)?time.toFixed(4)+' s':'DNF'}</option>`).join('');
  modal('Rank Garage',`<p>Predictions for ${escapeText(state.track.name||trackLabel(state.track))}. ${state.track.rolling!==undefined?'The fitted track loss applies to every build.':''}</p>
    <label>Car A<select id="pickA">${choices}</select></label><label>Car B<select id="pickB">${choices}</select></label>
    <button class="primary" id="loadPair">Compare selected cars</button>
    ${ranked.map(({car,time},i)=>`<div class="entry"><b>${i+1}. ${escapeText(car.name)} · ${isFinite(time)?time.toFixed(4)+' s':'DNF'}</b>
    <small>${summary(car)}${violations(car,state.rules).length?' · Outside race rules':''}</small></div>`).join('')}`);
  $('pickB').selectedIndex=Math.min(1,ranked.length-1);
  $('loadPair').onclick=()=>{
    state.cars=lanes.map(l=>({...state.garage[$('pick'+l).value]}));
    state.lane=0;
    setup();calculate();closeModal();
  };
}
function garage() {
  modal('Garage',`<div class="row"><button id="export" class="outline">Export backup</button>
    <button id="import" class="outline">Import backup</button><input hidden type="file" id="file" accept=".json,application/json"></div>
    <p>Backups include both cars, saved tracks, rules, Garage, every timer session and the last 50 recorded playbacks.</p>
    ${state.garage.length?'<button id="rankGarage" class="outline">Rank Garage</button>':''}
    <div id="notice" class="error" role="alert"></div>
    ${state.garage.length?state.garage.map((c,i)=>`<div class="entry"><b>${escapeText(c.name)}</b><small>${summary(c)}</small>
      <div class="row"><button class="outline" data-car="${i}" data-lane="0">Load A</button>
      <button class="outline" data-car="${i}" data-lane="1">Load B</button>
      <button class="text" data-delete="${i}">Remove</button></div></div>`).join(''):'<p>Choose Save car in Car setup to keep a build here.</p>'}`);
  if ($('rankGarage')) $('rankGarage').onclick=rankGarage;
  $('export').onclick=()=>exportBackup();
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const file=e.target.files[0], notice=$('notice');
    if(!file) return;
    try {
      if (conflict || unreadable) {
        $('notice').textContent='Resolve the storage warning before replacing this workspace.';
        return;
      }
      const restored=migrate(JSON.parse(await file.text()));
      if (!notice.isConnected || !$('modal').open) return;
      modal('Restore backup?',`<p>This replaces both lanes, the track, Garage and History with the backup containing ${restored.garage.length} saved cars and ${restored.history.length} races.</p>
        <button class="outline" id="beforeRestore">Export current setup first</button>
        <button class="primary" id="restore">Replace with backup</button>`);
      $('beforeRestore').onclick=()=>exportBackup('derby-lab-before.json');
      $('restore').onclick=()=>{if(conflict) return closeModal();state=restored;setup();calculate(true);closeModal();toast('Backup loaded');};
    } catch { notice.textContent='Unable to read that backup. Choose a valid Derby Lab JSON backup.'; }
  };
  for(const b of $('content').querySelectorAll('[data-car]')) b.onclick=()=>{
    replaceCar(state.garage[b.dataset.car],+b.dataset.lane);closeModal();
  };
  for(const b of $('content').querySelectorAll('[data-delete]')) b.onclick=()=>{
    if(b.textContent==='Remove') b.textContent='Confirm removal';
    else {state.garage.splice(+b.dataset.delete,1);designMenu();persist();garage();}
  };
}
function exportMeasurements() {
  const csv=[['Recorded UTC','Car','Build','Track','Lane','Measured seconds','Predicted seconds',
    ...Object.keys(carFields),...Object.keys(trackFields),'Track rolling fit']];
  for(const {date,cars,track,measured} of state.history) {
    if(!measured) continue;
    measured.forEach((rows,i)=>{
      const c=cars[i],run=simulate(c,track);
      for(const r of rows) csv.push([new Date(date).toISOString(),lanes[i],c.name,track.name||trackLabel(track),
        r.lane??'',r.time,run.finished?run.time:'DNF',...Object.keys(carFields).map(k=>c[k]),...Object.keys(trackFields).map(k=>track[k]),track.rolling??'']);
    });
  }
  const quote=v=>{
    const text=String(v);
    return '"'+(/^\s*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
  };
  download('derby-measurements.csv',csv.map(row=>row.map(quote).join(',')).join('\r\n'),'text/csv');
}
function historyDialog(measuredOnly=false) {
  modal('Race history',`<div class="row"><button id="csv" class="outline">Current race CSV</button>
    <button id="logCsv" class="outline">Measurement log CSV</button></div>
    <p>Times are recalculated with the current model. Reload a race to see the original timer session and fit a loss.</p>
    <label><input type="checkbox" id="onlyMeasured" ${measuredOnly?'checked':''}> Measured runs only</label>
    ${state.history.map(({cars,track,date,measured},i)=>{
      if (measuredOnly && !measured) return '';
      const pair=cars.map(c=>simulate(c,track));
      return `<div class="entry"><b>${new Date(date).toLocaleString()} · ${escapeText(track.name||trackLabel(track))}</b>
        <small>${pair.map((r,j)=>lanes[j]+' · '+escapeText(cars[j].name)+' · '+seconds(r)+(measured?.[j].length?' · timer '+measured[j].map(row=>escapeText(row.time)+' s'+(row.lane?' (lane '+row.lane+')':'')).join(', '):'')).join('<br>')}</small>
        <div class="row"><button class="outline" data-restore="${i}">Reload race</button><button class="text" data-remove="${i}">Delete</button></div></div>`;
    }).join('') || '<p>No matching races yet.</p>'}`);
  $('onlyMeasured').onchange=e=>{historyDialog(e.target.checked);$('onlyMeasured').focus();};
  $('logCsv').onclick=exportMeasurements;
  for(const b of $('content').querySelectorAll('[data-remove]')) b.onclick=()=>{
    if(b.textContent==='Delete') {b.textContent='Confirm deletion';return;}
    const [removed]=state.history.splice(+b.dataset.remove,1);
    if(removed.measured && JSON.stringify(removed.measured)===JSON.stringify(state.measured)) {
      delete state.measured;showMeasured();
    }
    persist();historyDialog(measuredOnly);
  };
  $('csv').onclick=()=>{
    const inputs={...carFields,...trackFields};
    const headers=Object.values(inputs).map(([label,unit])=>label+(unit?' ('+unit+')':''));
    const csv=[['Lane','Finished','Time (s)','Distance (m)','Speed (m/s)',...headers].join(',')];
    runs.forEach((run,i)=>{
      const params={...state.cars[i],...state.track};
      const row=Object.keys(inputs).map(k=>params[k]).join(',');
      run.samples.forEach(({s,v,t})=>csv.push([lanes[i],run.finished,t,s,v,row].join(',')));
    });
    download('derby-track-data.csv',csv.join('\r\n'),'text/csv');
  };
  for (const b of $('content').querySelectorAll('[data-restore]')) b.onclick=()=>{
    const r=state.history[b.dataset.restore];
    state.track={...r.track};
    state.cars=r.cars.map(c=>({...c}));
    state.measured=structuredClone(r.measured);
    setup();calculate(true);closeModal();
  };
}
const keys = '<h3>Shortcuts</h3><p><b>Space</b> runs or pauses the race. <b>R</b> rewinds. <b>A</b> and <b>B</b> choose a car. <b>C</b> copies, <b>S</b> saves, <b>H</b> opens History, <b>M</b> measures. <b>[ ]</b> cycle variables. <b>1–5</b> apply sweep results. <b>O</b> opens the design optimizer, <b>G</b> opens Garage, <b>T</b> opens the track and <b>?</b> opens this guide. Use arrow keys on sliders and Escape to close a window. Shortcuts pause while editing a control.</p>';
function guide() {
  modal('Physics guide',`<h3>Try a controlled race</h3>
    <p>Copy A to B, then change one setting on B. The results update before you press Run race. The gap in inches measures the trailing nose when the leader crosses the timer. Cars and slopes are enlarged for the illustration.</p>
    <h3>Measure your car</h3>
    <p>Weigh the complete car including wheels. Balance it across a narrow edge and measure forward from the rear axle to that edge. A rearward balance starts higher on the incline but can make steering less stable.</p>
    <p>All four wheel masses count toward total weight. Changing wheel mass at fixed weight assumes you replace the difference with ballast. Three spinning wheels means one is lifted. The inertia factor is I / (m r²), 0.5 for a solid disk and 1 for a thin hoop.</p>
    <h3>Where the energy goes</h3>
    <p>Gravity supplies mgΔh. Wheel spin adds ΣI/r² to the effective mass. Rolling resistance scales with normal load, including the extra mv²/R through the curve. Axle drag uses sliding friction μ times the supported load and the axle-to-wheel diameter ratio. Air drag is ½ρ Cd A v².</p>
    <p>The default 26° angle and straight ramp, circular transition and flat are estimates. Measure angle and drop first. We step through the balance point’s path in increments up to 4 mm. Nose-to-axle distance and balance affect the start and finish offsets. The model approximates the car as a rolling point through the bend.</p>
    <h3>Compare with a real timer</h3>
    <p>Set the measured gate distance, drop and slope. Treat drag, friction and presets as estimates. Fit one uncertain loss to repeated runs of a baseline car, then check a second build without refitting. One finish time cannot identify all losses.</p>
    <p>Predicted milliseconds show model differences. Actual run variation may be larger. The model omits rail strikes, alignment, wobble, slipping, body pitch dynamics, launch delays and lane variation. The timer log estimates lane offsets from rotated runs. The measured difference gets a Welch 95% interval. Run planning targets 80% power. Both assume independent runs. Possible outliers are flagged with a median-based check (modified z-score over 3.5) and stay in the data. Check your event rules separately.</p>
    <h3>References</h3>
    <p><a href="https://ms.copernicus.org/articles/3/73/2012/" target="_blank" rel="noopener">Mann et al., Dynamics of a gravity car race</a> covers wheel inertia, balance and losses. The <a href="https://www.besttrack.com/track_specs.html" target="_blank" rel="noopener">BestTrack timing distances</a> and <a href="https://www.besttrack.com/faq.htm" target="_blank" rel="noopener">curve radius</a> inform the aluminum presets.</p>${keys}`);
}
$('scene').innerHTML=Art.stage();
lanes.forEach((_,i)=>$('racer'+i).innerHTML=Art.racer(i));
$('variable').innerHTML=$('second').innerHTML=options;
$('variable').value='balance';
$('second').value='weight';
$('variable').onchange=sweep;
$('matrix').ontoggle=$('ranking').ontoggle=$('second').onchange=sweep;
$('heat').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  applyChanges({[$('variable').value]:+b.dataset.x,[$('second').value]:+b.dataset.y});
  $('matrix').querySelector('summary').focus({preventScroll:true});
};
$('gains').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  applyChanges({[b.dataset.key]:+b.dataset.value});
  $('ranking').querySelector('summary').focus({preventScroll:true});
};
$('sweep').onclick=e=>{
  const b=e.target.closest('button');
  if(!b || b.disabled) return;
  applyChanges({[$('variable').value]:+b.dataset.value});
  $('sweep').querySelector('.current')?.focus({preventScroll:true});
};
function cycle(delta) {
  const select=$('variable');
  select.selectedIndex=(select.selectedIndex+delta+experiments.length)%experiments.length;
  sweep();
  $('announcement').textContent=$('sweepNote').textContent;
  $('variable').scrollIntoView({block:'nearest'});
}
$('helpers').onclick=measurementDialog;
$('rulesBtn').onclick=rulesDialog;
$('backup').onclick=()=>exportBackup();
$('speak').onchange=e=>{
  state.speak=e.target.checked;
  if(state.speak) speakVerdict();
  else window.speechSynthesis?.cancel();
  persist();
};
$('trackBtn').onclick=trackDialog;
$('duplicate').onclick=()=>{
  const from=state.lane;
  const copy={...active()};
  delete copy.id;
  replaceCar(copy,1-from);
  toast('Copied '+lanes[from]+'. Now editing Car '+lanes[state.lane]);
};
$('resetCar').onclick=()=>replaceCar(presets[state.lane]);
$('design').onchange=e=>replaceCar(presets[+e.target.value]);
for(const b of $('lanes').children) b.onclick=()=>selectLane(+b.dataset.id);
for(const b of $('views').children) b.onclick=()=>{view=+b.dataset.id;report();};
$('rewind').onclick=rewind;
$('run').onclick=play;
$('seek').oninput=e=>{elapsed=duration*e.target.value/10000;pause();renderRace();};
$('speed').onchange=e=>{state.rate=+e.target.value;persist();};
$('sim').onclick=()=>window.scrollTo(0,0);
$('guide').onclick=guide;
$('timerCheck').onclick=checkTimer;
$('shortcuts').onclick=()=>modal('Keyboard shortcuts',keys.slice(keys.indexOf('<p>')));
$('saveCar').onclick=saveCar;
$('garageBtn').onclick=garage;
$('historyBtn').onclick=()=>historyDialog();
$('dismiss').onclick=closeModal;
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||$('modal').open||e.target.matches('input,select,textarea')) return;
  if(e.key===' ' && e.target.matches('button,summary')) return;
  if (/^[1-5]$/.test(e.key)) {
    e.preventDefault();
    $('sweep').children[+e.key-1]?.click();
    return;
  }
  const fn={c:()=>$('duplicate').click(),s:saveCar,h:()=>historyDialog(),m:checkTimer,
    '[':()=>cycle(-1),']':()=>cycle(1),' ':play,r:rewind,a:()=>selectLane(0),b:()=>selectLane(1),g:garage,t:trackDialog,'?':guide}[e.key.toLowerCase()];
  if(fn){e.preventDefault();fn();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden && playing) pause();});
setup();
calculate(true);
if (storageBlocked) warn('Storage unavailable. Export before closing this tab.');
if (unreadable) {
  warn('Stored data unreadable. Saving is paused. Reload for recovery options.');
  recovery();
}
