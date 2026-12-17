const test = require('node:test');
const assert = require('node:assert/strict');
const {G, IN, OZ, defaults, stock, simulate, compare, sample, geometry} = require('./physics');
const near = (observed, target, tolerance) =>
  assert.ok(Math.abs(observed-target)<tolerance,observed+' vs '+target);
const ideal = {...stock,drag:0,axle:0,rolling:0};

test('lossless finish speed matches the energy solution with COM and wheel spin',()=>{
  const theta=defaults.angle*Math.PI/180;
  for(const balance of [.75,2]) {
    const car={...ideal,balance};
    const dh=(defaults.drop+(car.rear-balance)*Math.sin(theta)+car.height*(Math.cos(theta)-1))*IN;
    const m=car.weight*OZ;
    const v=Math.sqrt(2*G*dh/(1+car.spin*car.wheel*.001*car.inertia/m));
    const run=simulate(car);
    near(run.speed,v,.000001);
    near(run.potential,m*G*dh,.000001);
    near(run.distance,defaults.length*IN,1e-9);
    near(run.peak,run.speed,1e-9);
  }
});
test('straight descent from rest matches constant acceleration',()=>{
  const a=G*Math.sin(defaults.angle*Math.PI/180);
  const run=simulate({...ideal,inertia:0});
  near(sample(run,1,'s').t,Math.sqrt(2/a),.000001);
});
test('energy ledger closes and finite drag reduces speed',()=>{
  const run=simulate(stock);
  assert.ok(run.speed<run.peak && run.peak<simulate(ideal).speed);
  const losses=Object.values(run.losses);
  assert.ok(losses.every(x=>x>0));
  near(run.potential,run.translation+run.rotation+losses.reduce((a,b)=>a+b),1e-10);
});
test('finer spatial steps converge in time, including the bend',()=>{
  for (const length of [358,442,526]) {
    const track={...defaults,length};
    near(simulate(stock,track).time,simulate(stock,track,.001).time,.00001);
  }
});
test('controlled comparisons and nose margin',()=>{
  const a=simulate(stock), b=simulate({...stock,balance:.75});
  assert.equal(compare(a,a).winner,-1);
  const {winner,gap,margin}=compare(a,b);
  assert.equal(winner,1);
  near(margin*IN/gap,b.speed,.03);
  for(const change of [{axle:.05},{spin:3},{wheel:1},{area:2},{weight:6}])
    assert.ok(simulate({...stock,...change}).time<a.time);
});
test('stops short and impossible track are distinguished from a finish',()=>{
  const track={...defaults,length:526,drop:12};
  const stall=simulate({...stock,rolling:.05},track);
  assert.equal(stall.finished,false);
  assert.equal(stall.speed,0);
  assert.ok(stall.distance<track.length*IN);
  assert.equal(compare(stall,simulate(ideal,track)).winner,1);
  assert.equal(compare(stall,stall).gap,null);
  assert.throws(()=>geometry({...defaults,length:180,angle:12,drop:72}));
});

test('stock car on the default track stays at the reference finish time',()=>{
  near(simulate(stock).time,3.05612071,1e-7);
});
test("a fitted track loss shifts every car's rolling resistance",()=>{
  near(simulate(stock,{...defaults,rolling:.001}).time,simulate({...stock,rolling:.004}).time,1e-12);
  near(simulate(stock,{...defaults,rolling:-.003}).time,simulate({...stock,rolling:0}).time,1e-12);
});
