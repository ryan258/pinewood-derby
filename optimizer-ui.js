/* Classic script for file://. The search never receives a mutable workspace. */
(() => {
'use strict';
const engine=DerbyOptimizer;
const limits={
  practical:'Uses stock wheel mass and compares stock and polished axles. Check the rules for lifted wheels.',
  rules:'Tests stock, light and current wheel masses, with your event limits enforced.',
  robust:'Ranks the worst finish time or lowest speed across tracks and tolerance checks.',
  improve:'Tests one change at a time, counting a different body profile as one change.',
  theory:'Ignores event limits. Tests up to 8 oz, idealized zero losses and extreme wheel geometry. A model limit only.'
};
const label=k=>k==='shape'?'Body shape':carFields[k][0];
const unit=k=>k==='shape'?'':carFields[k][1];
const format=(key,v)=>key==='shape'?({bullet:'Low profile',wedge:'Wedge',block:'Block'})[v]:
  String(v)+(unit(key)?' '+unit(key):'');
const ms=seconds=>(seconds*1000).toFixed(2)+' ms';
const time=t=>t.toFixed(4)+' s';
const trackName=t=>t.name || trackLabel(t);
const titleFor=car=>format('shape',car.shape)+' · '+car.spin+' spinning · '+car.wheel+' g';
const field=(k,title)=>`<label>${title}<select name="${k}">${Object.entries(engine.menus[k])
  .map(([value,text])=>`<option value="${value}">${text}</option>`).join('')}</select></label>`;
const input=(name,title,min,max)=>`<label>${title}<input type="number" name="${name}" min="${min}" max="${max}" step="any" required></label>`;
const safety='Predictions only. Steering, rail contact and machining limits are outside the model. Verify local rules.';
const stress='Checks ±0.10 in balance, ±0.01 μ, ±0.001 track rolling loss and ±0.10 kg/m³ air density together. These scenarios have no assigned probability.';

function metric(plan,m) {
  if(!m) return 'DNF';
  return plan.opt.goal==='speed'?mph(-m.score)+' mph':plan.opt.goal==='spread'?ms(m.score):time(m.score);
}
function metricName(plan) {
  const robust=plan.opt.mode==='robust';
  if(plan.opt.goal==='spread') return 'Largest time range';
  if(plan.opt.goal==='speed') return robust?'Lowest speed':plan.tracks.length>1?'Mean finish speed':'Finish speed';
  return robust?'Slowest finish':plan.tracks.length>1?'Mean time':'Finish time';
}
function improvement(plan,m,base) {
  if(!base) return 'Baseline DNF';
  const d=base.score-m.score;
  if(Math.abs(d)<1e-9) return 'Matches baseline';
  const value=plan.opt.goal==='speed'?mph(Math.abs(d))+' mph':ms(Math.abs(d));
  return value+(d>0?' better':' worse');
}
function explanation(plan,entry) {
  const {car,metrics,changes}=entry;
  // Revert each difference separately while keeping every other choice fixed.
  const effects=changes.filter(k=>k!=='shape').map(k=>{
    const r=simulate({...car,[k]:plan.base[k]},plan.tracks[0]);
    return {k,gain:r.finished?r.time-metrics.rows[0].time:null};
  }).filter(x=>x.gain>1e-7).sort((a,b)=>b.gain-a.gain);
  if(!changes.length) return 'The selected car already matches this result.';
  if(!effects.length) return 'No single change here saves time on the current track. Review the objective and constraints.';
  return 'Largest time gains on the current track · '+effects.slice(0,3).map(({k,gain})=>
    label(k)+' '+ms(gain)).join(' · ')+'. Each estimate reverts one setting. Gains can overlap.';
}
function specLines(plan,entry) {
  return engine.locks.map(k=>[label(k),format(k,plan.base[k]),format(k,entry.car[k])]);
}
function reportText(plan,entry,baseline) {
  const {opt,rules}=plan;
  return [
    'Derby Lab • '+titleFor(entry.car),engine.menus.mode[opt.mode]+' · '+engine.menus.goal[opt.goal],
    'Compared with '+plan.base.name+' · '+metricName(plan)+' '+metric(plan,entry.metrics)+' · '+improvement(plan,entry.metrics,baseline),
    'Limits · '+ruleText(rules)+(opt.mode==='theory'?' (ignored)':''),safety,
    '', 'Setting | Baseline | Design',...specLines(plan,entry).map(a=>a.join(' | ')),
    '',explanation(plan,entry),plan.stress?stress:'',
    ...plan.tracks.map((t,i)=>{
      const row=entry.metrics.rows[i];
      return trackName(t)+' · '+t.length+' in timed · '+t.drop+' in drop · '+t.angle+'° · '+t.radius+' in radius · '+t.density+
        ' kg/m³ · rolling offset '+(t.rolling||0)+' · '+time(row.time)+' · '+mph(row.speed)+' mph'+
        (plan.stress?' · '+time(row.fast)+' to '+time(row.slow):'');
    })
  ].join('\n');
}
function ruleText(r) {
  return r.weight+' oz · '+r.bodyLength+' × '+r.width+' in · '+r.spin+'+ spinning';
}
function workshopControls(car,i) {
  const defaults=DerbyWorkshop.initial(car), target=i<0?'baseline':'design '+(i+1);
  const box=(k,title,min,max)=>`<label>${title}<input type="number" name="${k}" min="${min}" max="${max}" step="any"
    ${k in defaults?`value="${defaults[k]}" required`:''}></label>`;
  return `<div class="opt-prints">
    <div class="opt-buttons">
      <button class="outline" data-pdf="build" data-index="${i}" aria-label="Build sheet PDF for ${target}">Build sheet PDF</button>
      <button class="outline" data-pdf="template" data-index="${i}" aria-label="Cutting template PDF for ${target}">Cutting template PDF</button>
    </div>
    <details><summary>Template settings &amp; ballast</summary>
      <p>Proposed dimensions in inches. Match your kit and event rules before cutting. These settings affect this result’s PDFs only.</p>
      <div class="opt-range">
        ${box('wood','Wood width',1,2)}
        ${box('wheelbase','Wheelbase',3,car.rear-.5)}
        ${box('up','Axle height from base',.09375,.1875)}
        ${car.spin===3?'<label>Raised front wheel<select name="lift"><option value="right">Right</option><option value="left">Left</option></select></label>':''}
      </div>
      <p>Optional ballast calculation. Weigh the complete car before adding ballast. Measure its current balance from the nose.</p>
      <div class="opt-range">${box('dry','Dry mass (g)',.001,10000)}${box('at','Dry balance (in)',0,car.bodyLength)}</div>
    </details>
    <small>Print the template at 100% on US Letter. Check the 1 in square.${car.bodyLength>7?' Join the overlapping halves.':''}</small>
    <div class="opt-print-status" role="status"></div>
  </div>`;
}
function exportPDF(button,plan,entry) {
  const panel=button.closest('.opt-prints'), status=panel.querySelector('.opt-print-status');
  const rank=Number(button.dataset.index)+1;
  const kind=button.dataset.pdf;
  const settings={};
  try {
    for(const control of panel.querySelectorAll('input,select')) {
      if(!control.validity.valid) {
        panel.querySelector('details').open=true;
        control.focus();
        control.reportValidity();
        status.textContent='Check the highlighted workshop measurement.';
        return;
      }
      if(control.value!=='') settings[control.name]=control.type==='number'?control.valueAsNumber:control.value;
    }
    const pdf=DerbyWorkshop[kind](plan,entry,rank,settings);
    const title=kind==='template'?'cutting-template':'build-sheet';
    const {shape,spin}=entry.car;
    const filename=`derby-${rank?'design-'+rank:'baseline'}-${shape}-${spin}w-${title}.pdf`;
    download(filename,pdf,'application/pdf');
    status.textContent='Generated '+filename;
  } catch(error) {
    panel.querySelector('details').open=true;
    status.textContent=error.message;
  }
}
function resultCard(plan,job,entry,i) {
  const {car,metrics,changes}=entry;
  const bad=violations(car,plan.rules);
  const warning=plan.opt.mode==='theory'?'Theoretical only · event limits ignored':
    bad.length?'Outside rules · '+bad.map(label).join(', '):'Within entered limits';
  const tracks=plan.tracks.map((t,j)=>{
    const row=metrics.rows[j];
    return `<div class="opt-track"><span>${escapeText(trackName(t))}${t.rolling?' · fitted':''}</span>
      <b>${time(row.time)} · ${mph(row.speed)} mph</b>${plan.stress?`<small>Range ${time(row.fast)} – ${time(row.slow)}</small>`:''}</div>`;
  }).join('');
  return `<article class="opt-card">
    <div class="opt-top"><div><span class="opt-tag">#${i+1} · ${warning}</span>
      <h3>${titleFor(car)}</h3><div>${car.weight} oz · ${car.balance} in ahead of rear axle · μ ${car.axle}</div></div>
      ${Art.car(1-state.lane,car.shape,'opt'+i)}</div>
    <div class="opt-score"><div><small>${metricName(plan)}</small><strong>${metric(plan,metrics)}</strong></div>
      <div><small>vs. ${metric(plan,job.baseline)}</small><strong>${improvement(plan,metrics,job.baseline)}</strong></div></div>
    ${tracks}
    <p>${explanation(plan,entry)}</p>
    <div class="opt-buttons">
      <button class="primary" data-race="${i}" ${!changes.length?'disabled':''}>Race against my car</button>
      <button class="outline" data-keep="${i}">Save to Garage</button>
    </div>
    ${workshopControls(car,i)}
    <details><summary>Compare settings · ${changes.length} differences</summary>
      <div class="scroll"><table><thead><tr><th>Setting</th><th>Mine</th><th>Design</th></tr></thead>
      <tbody>${specLines(plan,entry).map((line,j)=>`<tr class="${changes.includes(engine.locks[j])?'opt-change':''}">${line.map(s=>'<td>'+escapeText(s)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
      <button class="outline" data-sheet="${i}">Download text build sheet</button>
    </details>
  </article>`;
}

function saveCandidate(car) {
  const title=titleFor(car).slice(0,50);
  const names=new Set(state.garage.map(c=>c.name));
  let name=title;
  for(let n=2;names.has(name);n++) name=title+' #'+n;
  // Use a temporary lane so saving can never rename or re-link the selected car.
  const copy={...state,cars:state.cars.map(c=>({...c})),garage:state.garage.slice()};
  copy.cars[copy.lane]={...car};
  saveBuild(copy,name,false);
  state.garage=copy.garage;
  persist();
}
function raceCandidate(car) {
  const lane=state.lane, other=1-lane;
  const previous=structuredClone({car:state.cars[other],measured:state.measured});
  const snapshot=()=>JSON.stringify([state.cars,state.track,state.measured]);
  closeModal();
  replaceCar({...car,name:titleFor(car)},other);
  selectLane(lane);
  const expected=snapshot(), undo=$('optimizerUndo');
  undo.hidden=false;
  undo.innerHTML=`<span>Testing a design in Car ${lanes[other]}</span><button class="outline">Restore previous pair</button><button class="text">Keep pair</button>`;
  undo.querySelector('.text').onclick=()=>{undo.hidden=true;};
  undo.querySelector('.outline').onclick=()=>{
    if(snapshot()!==expected) {
      toast('Setup has changed. Current work preserved.');
    } else {
      state.cars[other]=previous.car;
      state.measured=previous.measured;
      state.lane=lane;
      setup();calculate(true);
    }
    undo.hidden=true;
  };
  $('run').focus();
  play();
}

function openOptimizer() {
  const lane=state.lane, base=active();
  modal('Design optimizer',`<div id="optimizer">
    <div class="opt-baseline">
      <div><span class="opt-tag">Baseline · Car ${lanes[lane]}</span><b>${escapeText(base.name)} · ${seconds(runs[lane])}</b></div>
      <div><span class="opt-tag">Current track</span><b>${escapeText(trackName(state.track))}${state.track.rolling?' · fitted':''}</b></div>
    </div>
    <div class="opt-layout">
      <form id="optForm"><fieldset>
        ${field('mode','Design target')}<p id="optHint"></p>
        ${field('goal','Rank by')}${field('tracks','Track selection')}${field('depth','Search depth')}
        <details id="optParts"><summary>Parts and balance</summary>
          ${field('wheels','Wheels')}${field('axles','Axles')}
          <div id="optCustom">${input('mu','Custom axle μ',0,.4)}</div>
          ${field('contact','Wheel contact')}
          <div class="opt-range">${input('min','Min balance (in)',.25,4)}${input('max','Max balance (in)',.25,4)}</div>
        </details>
        <details><summary id="lockSummary">Lock measurements</summary>
          <p>Locks keep this car’s exact values and override parts choices. Event limits and balance range still apply.</p>
          <button type="button" class="outline" id="unlock">Unlock all</button>
          ${engine.locks.map(k=>`<label class="opt-lock"><input type="checkbox" name="locked" value="${k}">${label(k)} · ${format(k,base[k])}</label>`).join('')}
        </details>
        <details><summary>Search assumptions</summary>
          <p>Compare your body with wedge, block and low-profile packages. Each combines area, drag and balance height. Weight samples cover the top half ounce and your current weight when allowed.</p>
          <p>Quick samples 2 weights and 3 balances, Thorough 3 and 4, Exhaustive 5 and 9. Eligible baseline values are added. Every combination on the selected grid is tested.</p>
          <p>Automatic wheels use 2.6 g for Practical. Other targets also test 1.7 g and your wheel mass, with wider extremes for Theory. Automatic axles compare μ 0.075, 0.12 and your value except in Theory.</p>
          <p>All tracks counts identical physics once, including the fitted rolling offset. Time and speed use equal-weight means, except for Most robust. Consistency minimizes the widest time range within any track.</p>
          <p>${stress}</p><p>${safety}</p>
        </details>
        <button type="submit" class="primary" id="optStart">Find designs</button>
        <button type="button" class="text" id="optDefaults">Reset search settings</button>
      </fieldset></form>
      <section aria-label="Design results" id="optResults">
        <div id="optStatus" role="status" tabindex="-1"></div>
        <div id="optProgress" hidden><progress aria-label="Search progress"></progress><button class="outline" id="optCancel">Cancel search</button></div>
        <div id="optCards"></div>
      </section>
    </div>
  </div>`);
  const form=$('optForm'), fields=form.elements, cards=$('optCards'), status=$('optStatus');
  const controls=form.querySelector('fieldset'), progress=$('optProgress'), bar=progress.querySelector('progress');
  let timer;
  const config=()=>{
    const values=Object.fromEntries(new FormData(form));
    for(const k of ['min','max','mu']) values[k]=fields[k].valueAsNumber;
    values.locked=[...form.querySelectorAll('[name=locked]:checked')].map(b=>b.value);
    return engine.settings(values);
  };
  function sync() {
    const opt=config();
    $('optCustom').hidden=opt.axles!=='custom';
    fields.mu.disabled=opt.axles!=='custom';
    fields.mu.required=opt.axles==='custom';
    if(opt.axles!=='custom' && !fields.mu.validity.valid) fields.mu.value=.075;
    $('lockSummary').textContent='Lock measurements · '+opt.locked.length;
    $('optHint').textContent=limits[opt.mode]+(opt.mode==='theory'?'':' Limits · '+ruleText(state.rules));
    cards.replaceChildren();
    status.textContent='Choose Find designs to compare with Car '+lanes[lane]+'.';
  }
  function setConfig(options) {
    const opt=engine.settings(options);
    for(const k of [...Object.keys(engine.menus),'min','max','mu']) fields[k].value=opt[k];
    for(const b of form.querySelectorAll('[name=locked]')) b.checked=opt.locked.includes(b.value);
    sync();
  }
  function stop() {
    clearTimeout(timer);
    controls.disabled=false;
    progress.hidden=true;
  }
  function fail(e) {
    stop();
    status.textContent=e.message;
    status.focus();
  }
  function start(e) {
    e?.preventDefault();
    if(controls.disabled) return;
    cards.replaceChildren();
    let plan,job;
    try {
      plan=engine.prepare(state,config());
      job=engine.search(plan);
    } catch(err) {fail(err);return;}
    state.optimizer=plan.opt;
    persist();
    controls.disabled=true;
    progress.hidden=false;
    bar.max=plan.designs.length;
    bar.value=0;
    status.textContent='Testing '+bar.max.toLocaleString()+' designs on '+plan.tracks.length+' track(s)…';
    if(e) $('optCancel').focus();
    function batch() {
      if(!form.isConnected || !$('modal').open) return;
      try {
        const deadline=performance.now()+12;
        do {job.step();} while(job.done<bar.max && performance.now()<deadline);
        bar.value=job.done;
        if(job.done<bar.max) {timer=setTimeout(batch,0);return;}
        stop();
        const summary=job.done.toLocaleString()+' designs tested · '+plan.tracks.length+' track'+(plan.tracks.length===1?'':'s')+
          (job.dnf?' · '+job.dnf+' excluded for DNF':'');
        const basePrint=job.baseline?`<details class="opt-reference"><summary>Print baseline · Car ${lanes[lane]}</summary>
          ${workshopControls(plan.base,-1)}</details>`:'';
        if(!job.best.length) {
          status.textContent=summary+'. No design finished every required run. Check track losses and locked inputs.';
          cards.innerHTML=basePrint;
        } else {
          const worse=job.baseline && job.best[0].metrics.score>=job.baseline.score-1e-9;
          status.textContent=summary+(worse?' · No improvement over baseline':'');
          cards.innerHTML=basePrint+`<p>Best ${job.best.length} on this grid. Race replaces Car ${lanes[1-lane]} on the current track. Restore before editing or reloading.</p>
            ${plan.stress?'<p>'+stress+'</p>':''}`+
            job.best.map((entry,i)=>resultCard(plan,job,entry,i)).join('')+'<p>'+safety+'</p>';
        }
        if(e) status.focus();
      } catch(err) {fail(err);}
    }
    cards.onclick=event=>{
      const b=event.target.closest('button');
      if(!b || b.disabled) return;
      const {keep,race,sheet,index}=b.dataset;
      const entry=index==='-1'?{car:plan.base,changes:[],metrics:job.baseline}:job.best[keep??race??sheet??index];
      if(!entry) return;
      if(index!==undefined) return exportPDF(b,plan,entry);
      if(sheet!==undefined) return download('derby-design-'+(+sheet+1)+'.txt',reportText(plan,entry,job.baseline),'text/plain');
      if(keep!==undefined) {
        saveCandidate(entry.car);
        b.textContent='Added to Garage';b.disabled=true;
        if(!$('warning').hidden) status.textContent=$('warning').textContent;
      } else if(race!==undefined) raceCandidate(entry.car);
    };
    timer=setTimeout(batch,0);
  }
  form.oninput=sync;
  form.onsubmit=start;
  $('optDefaults').onclick=()=>setConfig();
  $('unlock').onclick=()=>setConfig({...config(),locked:[]});
  $('optCancel').onclick=()=>{
    stop();
    status.textContent='Search cancelled. Your cars are unchanged.';
    $('optStart').focus();
  };
  $('modal').addEventListener('close',stop,{once:true});
  setConfig(state.optimizer);
  // A fresh workspace gets an immediate, small comparison. Larger searches
  // resume from their settings and wait for an explicit start.
  if(!state.optimizer) start();
  else $('optStart').focus({preventScroll:true});
}
$('optimizerBtn').onclick=openOptimizer;
document.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()!=='o' || e.ctrlKey || e.metaKey || e.altKey || e.repeat ||
    $('modal').open || e.target.matches('input,select,textarea,[contenteditable]')) return;
  e.preventDefault();
  openOptimizer();
});
})();
