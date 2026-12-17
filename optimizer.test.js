const test=require('node:test');
const assert=require('node:assert/strict');
const {fresh,validate,migrate,saveBuild}=require('./store');
const {simulate}=require('./physics');
const {violations}=require('./analysis');
const {prepare,search,evaluate,settings,locks}=require('./optimizer');

function run(state,options) {
  const plan=prepare(state,options);
  const job=search(plan);
  while(job.step()) {}
  assert.equal(job.done,plan.designs.length);
  return {plan,job,winner:job.best[0]};
}
test('default and rule searches reproduce benchmark cars without editing work or copying IDs',()=>{
  const s=fresh();
  saveBuild(s,'Reference',false);
  const original=structuredClone(s);
  const practical=run(s,{}), rules=run(s,{mode:'rules',depth:'thorough'});
  assert.equal(practical.winner.metrics.time.toFixed(6),'2.990953');
  assert.equal(rules.winner.metrics.time.toFixed(6),'2.976874');
  assert.equal(rules.job.done,288);
  for(const {car} of rules.job.best) {
    assert.equal(car.id,undefined);
    validate({...s,cars:[s.cars[0],car]});
  }
  assert.deepEqual(s,original);
});
test('wheel, axle, contact, weight, custom balance endpoints and exact input locks',()=>{
  const s=fresh();
  s.lane=1;
  Object.assign(s.cars[1],{wheel:1.373,drag:.467,area:3.321,weight:4.72});
  s.rules.spin=4;
  s.rules.weight=4.83;
  const options={contact:'four',axles:'custom',mu:.062,wheels:'modified',min:.817,max:.941,locked:['wheel','drag','area']};
  const {plan}=run(s,options);
  assert.ok(plan.designs.every(c=>c.wheel===1.373 && c.drag===.467 && c.area===3.321 && c.spin===4 &&
    c.axle===.062 && c.balance>=.817 && c.balance<=.941 && !violations(c,s.rules).length));
  assert.ok(plan.designs.some(c=>c.weight===4.83 && c.balance===.817));
  assert.throws(()=>prepare(s,{contact:'three'}),/No matching/);
  assert.throws(()=>prepare(s,{min:1,max:.5}),/balance/);
  assert.throws(()=>prepare(s,{locked:['balance'],min:1}),/locked/);
  s.rules.bodyLength=6;
  assert.throws(()=>prepare(s,{}),/length/);
});
test('all tracks honors unique rolling fits and ranks by equal-weight mean finish speed',()=>{
  const s=fresh();
  s.tracks=[{...s.track,name:'Same'},{...s.track,name:'Fitted',rolling:.002},{...s.track,name:'Short',length:358}];
  const {plan,winner}=run(s,{goal:'speed',tracks:'all'});
  assert.equal(plan.tracks.length,3);
  assert.ok(winner.metrics.rows[1].time>winner.metrics.rows[0].time);
  const speed=c=>plan.tracks.reduce((sum,t)=>sum+simulate(c,t).speed,0)/3;
  assert.equal(winner.metrics.speed,Math.max(...plan.designs.map(speed)));
});
test('robust and consistency modes use worst-case outcomes and within-track ranges',()=>{
  const s=fresh();
  s.tracks=[{...s.track,name:'Short',length:358}];
  const {plan,job}=run(s,{tracks:'all',mode:'robust'});
  for(const {car,metrics} of job.best) {
    const times=plan.tracks.map(t=>simulate({...car,balance:car.balance+.1,axle:car.axle+.01},
      {...t,density:t.density+.1,rolling:.001}).time);
    assert.equal(metrics.score,Math.max(...times));
    assert.ok(metrics.score>metrics.time);
    const spread=evaluate(car,{...plan,opt:{...plan.opt,goal:'spread'}});
    assert.equal(spread.score,Math.max(...spread.rows.map(r=>r.slow-r.fast)));
    assert.ok(spread.score>0 && spread.score<.1);
  }
});
test('single change preserves everything else and theory is explicit about crossing rules',()=>{
  const s=fresh();
  const {plan,winner}=run(s,{mode:'improve'});
  assert.deepEqual(winner.changes,['axle']);
  for(const c of plan.designs) {
    const changed=locks.filter(k=>s.cars[0][k]!==c[k]);
    assert.ok(changed.length===1 || changed.every(k=>['shape','area','drag','height'].includes(k)));
  }
  const theory=run(s,{mode:'theory',locked:['wheel','shaft','axle','spin','drag']});
  assert.ok(violations(theory.winner.car,s.rules).includes('weight'));
  assert.equal(theory.winner.car.wheel,s.cars[0].wheel);
});
test('stopped runs are excluded, fully locked inputs are stable, and progress can stop',()=>{
  const s=fresh();
  const job=search(prepare(s,{}));
  assert.ok(job.step());
  assert.equal(job.done,1);
  const {winner}=run(s,{locked:locks});
  assert.deepEqual(winner.changes,[]);
  Object.assign(s.track,{length:526,drop:12,rolling:.05});
  const failed=run(s,{locked:locks});
  assert.equal(failed.job.dnf,1);
  assert.equal(failed.winner,undefined);
});
test('saved search options round trip and unknown values never become controls',()=>{
  const s=fresh();
  s.optimizer=settings({mode:'robust',locked:['axle','bad'],goal:'injected',tracks:'all'});
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(s))),s);
  assert.deepEqual(s.optimizer.locked,['axle']);
  assert.equal(s.optimizer.goal,'time');
  assert.deepEqual(settings(null),settings());
});
