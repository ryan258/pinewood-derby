const test=require('node:test');
const assert=require('node:assert/strict');
const {fresh,saveRace,saveBuild,migrate,validate,retrack}=require('./store');
const log=[[{time:'3.1200',lane:1}],[]];

test('v1 upgrades both lanes, saved builds, old timer checks and history without touching the original',()=>{
  const {cars,track,lane,rate}=fresh();
  delete cars[0].rolling;
  delete cars[0].width;
  cars[1].weight=9;
  const old={version:1,cars,track,lane,rate,garage:[cars[0]],measured:[3.1201,null],
    history:[{cars,track,date:42,measured:[3.1201,3]}]};
  const next=migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(next.cars[0].rolling,.003);
  assert.equal(next.garage[0].width,2.75);
  assert.equal(next.history[0].cars[1].weight,8);
  assert.deepEqual(next.measured,[[{time:'3.1201',lane:null}],[]]);
  assert.equal(next.history[0].measured[1][0].time,'3');
  assert.deepEqual(migrate(next),next);
  assert.equal(old.version,1);
  assert.equal(cars[0].rolling,undefined);
});
test('off-grid readings and named fits round trip, invalid values and future versions fail',()=>{
  const state=fresh();
  Object.assign(state.cars[0],{wheel:1.37,axle:.062});
  state.tracks.push({...state.track,name:'Pack',angle:28.165,rolling:-.001237});
  saveRace(state,log);
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(state))),state);
  for(const patch of [{version:4},{track:{...state.track,rolling:.06}},{history:null},{measured:[[{time:'<script>',lane:1}],[]]},
    {measured:[[{time:'3',lane:0}],[]]},{track:{...state.track,angle:12,drop:72,length:180}}]) {
    assert.throws(()=>migrate({...state,...patch}));
  }
  for(const wheel of [null,NaN,'1.37',Infinity]) {
    state.cars[0].wheel=wheel;
    assert.throws(()=>migrate(state));
  }
});
test('playback never duplicates readings or evicts measured records',()=>{
  const s=fresh();
  assert.ok(saveRace(s));
  assert.equal(saveRace(s),false);
  saveRace(s,log,10);
  assert.equal(saveRace(s),false);
  saveRace(s,log,11);
  s.measured[0][0].time='2';
  for(let i=0;i<75;i++) {
    s.cars[0].axle=i*.001;
    saveRace(s);
    assert.equal(saveRace(s),false);
  }
  assert.equal(s.history.length,52);
  assert.equal(s.history.filter(r=>r.measured).length,2);
  assert.equal(s.history.at(-1).measured[0][0].time,'3.1200');
  assert.equal(s.history.at(-1).cars[0].axle,.12);
  validate(s);
});
test('update by stable ID distinguishes identical names and leaves history intact',()=>{
  const s=fresh();
  saveBuild(s,'Red',false);
  saveRace(s);
  saveBuild(s,'Red',false);
  s.cars[0].wheel=1.37;
  saveBuild(s,'Blue',true);
  assert.deepEqual(s.garage.map(c=>c.name),['Blue','Red']);
  assert.equal(s.history[0].cars[0].wheel,2.6);
  assert.equal(s.garage[0].wheel,1.37);
  validate(s);
});
test('v2 fits become plain tracks and never change a saved build',()=>{
  const s=fresh();
  s.version=2;
  s.track.fit={key:'axle',value:.1};
  s.tracks.push({...s.track,name:'Pack'});
  s.history.push({cars:s.cars,track:s.track,date:1});
  const next=migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(next.version,3);
  for(const t of [next.track,next.tracks[0],next.history[0].track]) assert.ok(!('fit' in t) && !('rolling' in t));
  assert.equal(next.cars[0].axle,.12);
});
test('a fit survives renaming but not any change to track inputs',()=>{
  const base={...fresh().track,name:'Home',rolling:.0044};
  assert.equal(retrack(base,{...base,name:'Garage'}).rolling,.0044);
  for(const k of ['length','drop','angle','radius','density'])
    assert.ok(!('rolling' in retrack(base,{...base,[k]:base[k]+1})));
  assert.equal(base.rolling,.0044);
});
