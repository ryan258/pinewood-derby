const test=require('node:test');
const assert=require('node:assert/strict');
const {defaults,stock,simulate,compare}=require('./physics');
const {fresh}=require('./store');
const {analyze,parseTimes,fitTrackLoss,steps,sensitivity,violations,gapSeries,helpers}=require('./analysis');
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);

test('timer input preserves precision, supports spreadsheet columns and rejects partial data',()=>{
  assert.deepEqual(parseTimes('3.1000\n3.2\t2\r\n3.0, 3',1),
    [{time:'3.1000',lane:1},{time:'3.2',lane:2},{time:'3.0',lane:3}]);
  for(const value of ['-2','0','300.1','1 0','1, 2, 3','3.1\nX','1 2.5']) assert.throws(()=>parseTimes(value,1));
});
test('sample SD, t interval, pooled resolution and zero-gap handling',()=>{
  const log=[parseTimes('3\n3.01\n3.02',1),parseTimes('3.1\n3.11\n3.12',2)];
  const r=analyze(log,.01);
  assert.equal(r.offsets.size,0);
  near(r.stats[0].mean,3.01);
  near(r.stats[0].sd,.01);
  near(r.stats[0].ci,4.303*.01/Math.sqrt(3));
  near(r.se,.01*Math.sqrt(2/3));
  assert.equal(r.resolved,false);
  assert.equal(r.needed,16);
  assert.ok(analyze(log,.03).resolved);
  assert.equal(analyze(log,0).needed,Infinity);
  assert.equal(analyze(log,null).resolved,undefined);
  near(analyze(log,null).diff,-.1);
  assert.equal(analyze([log[0],[]],.01).se,undefined);
});
test('lane offsets use within-car rotations and outliers stay in the log',()=>{
  const r=analyze([parseTimes('3.01 1\n2.99 2',1),parseTimes('3.11',1)],.01);
  near(r.offsets.get(1),.01);
  near(r.stats[1].mean,3.1);
  assert.equal(r.stats[1].ci,null);
  const [s]=analyze([parseTimes('3\n'.repeat(12)+'4',1),[]],0).stats;
  assert.deepEqual(s.outliers,[13]);
  assert.equal(s.n,13);
});
test('track fit recovers a known loss, keeps build differences and rejects unreachable targets',()=>{
  for(const d of [.0012,-.001]) {
    const target=simulate(stock,{...defaults,rolling:d}).time;
    near(fitTrackLoss(stock,defaults,target),d);
  }
  assert.throws(()=>fitTrackLoss(stock,defaults,1));
  assert.throws(()=>fitTrackLoss(stock,defaults,200));
  const track={...defaults,drop:12,length:526};
  near(fitTrackLoss(stock,track,simulate(stock,track).time),0);
  const fitted={...defaults,rolling:fitTrackLoss(stock,defaults,3.1)};
  assert.ok(simulate(stock,fitted).time-simulate({...stock,axle:.075},fitted).time>.015);
});
test('legal steps include off-grid values and respect weight, dimensions and wheel limits',()=>{
  const {cars:[car],rules,track}=fresh();
  const gains=sensitivity(car,track,rules);
  assert.ok(gains.length>4);
  assert.ok(gains.every((r,i)=>!i || r.gain<=gains[i-1].gain));
  assert.ok(!gains.some(r=>r.k==='weight'));
  assert.equal(steps(car,'weight',rules).length,5);
  assert.ok(steps({...car,wheel:1.37},'wheel',rules).includes(1.37));
  rules.spin=4;
  assert.deepEqual(steps(car,'spin',rules),[4]);
  assert.ok(!sensitivity(car,track,rules).some(r=>r.k==='spin'));
  rules.weight=4.87;
  assert.ok(steps(car,'weight',rules).every(v=>v<=4.87));
  assert.equal(violations({...car,width:3,bodyLength:8,spin:3},rules).length,4);
});
test('gap sign and magnitude agree with the finish and helpers convert measured units',()=>{
  const {cars}=fresh(), [a,b]=cars.map(c=>simulate(c));
  near(gapSeries(a,b).at(-1).ms,-compare(a,b).gap*1000);
  near(helpers.angle(42,Math.sqrt(84**2-42**2)),30);
  near(helpers.balance(4.5,1,2),1.5);
  near(helpers.inertia(2*12.7**2*.56,2,1),.56);
});

test('perfect lane corrections do not imply a repeatable zero-error experiment',()=>{
  const log=[parseTimes('3.01 1\n2.99 2\n3.01 1\n2.99 2',1),parseTimes('3.11 1\n3.09 2\n3.11 1\n3.09 2',1)];
  const r=analyze(log,.01);
  assert.ok(r.se<1e-12);
  assert.equal(r.resolved,undefined);
  assert.equal(r.needed,undefined);
});
test('median-based outlier check flags a wild run in a small session and ignores normal spread',()=>{
  const flag=text=>analyze([parseTimes(text,1),[]],0).stats[0].outliers;
  assert.deepEqual(flag('3.05\n'.repeat(9)+'3.40'),[10]);
  assert.deepEqual(flag('3.050\n3.052\n3.049\n3.051\n3.300'),[5]);
  assert.deepEqual(flag('3.050\n3.052\n3.049\n3.051\n3.053'),[]);
  assert.deepEqual(flag('3\n3\n3'),[]);
});
test('Welch interval on the measured difference handles unequal spread',()=>{
  const r=analyze([parseTimes('3.000\n3.002\n3.004\n3.006',1),parseTimes('3.010\n3.020\n3.030\n3.040',1)],null);
  const va=r.stats[0].sd**2/4, vb=r.stats[1].sd**2/4;
  near(r.se,Math.sqrt(va+vb));
  near(r.df,(va+vb)**2/(va**2/3+vb**2/3));
  near(r.diffCI,3.182*r.se);
  near(r.diff,-.022);
  assert.equal(r.distinct,true);
  const close=analyze([parseTimes('3\n3.01\n3.02',1),parseTimes('3.005\n3.015\n3.025',1)],.005);
  assert.equal(close.distinct,false);
  assert.equal(close.resolved,false);
});
test('rotated heats assign lanes in order, explicit lanes win and bad starts fail',()=>{
  assert.deepEqual(parseTimes('3.1\n3.2\n3.3, 4\n\n3.4',2,3).map(r=>r.lane),[2,3,4,2]);
  assert.deepEqual(parseTimes('3.1\n3.2',2).map(r=>r.lane),[2,2]);
  assert.throws(()=>parseTimes('3.1',4,3));
});
test('different lane mixes without offsets are confounded, rotated or shared lanes are not',()=>{
  const fixed=analyze([parseTimes('3.0\n3.01',1),parseTimes('3.1\n3.11',2)],.01);
  assert.equal(fixed.confounded,true);
  const rotated=analyze([parseTimes('3.0\n3.01\n3.0',1,2),parseTimes('3.1\n3.11\n3.1',2,2)],.01);
  assert.ok(rotated.offsets.size && !rotated.confounded);
  assert.equal(analyze([parseTimes('3.0\n3.01',1),parseTimes('3.1\n3.11',1)],.01).confounded,false);
  const legacy=analyze([[{time:'3',lane:null}],[{time:'3.1',lane:null}]],.01);
  assert.ok(legacy.lanesUnknown && !legacy.confounded);
});
test('lane offsets cost each covering car one degree of freedom per extra lane',()=>{
  const r=analyze([parseTimes('3.00 1\n3.02 2\n3.01 1\n3.03 2',1),parseTimes('3.10 1\n3.12 2\n3.11 1\n3.13 2',1)],.01);
  const [a]=r.stats;
  assert.equal(a.df,2);
  near(a.sd,Math.sqrt(1e-4/2));
  near(a.ci,4.303*a.sd/2);
  assert.equal(analyze([parseTimes('3.01 1\n2.99 2',1),parseTimes('3.1',1)],.01).stats[0].sd,null);
  assert.equal(analyze([parseTimes('3\n3.01\n3.02',1),[]],0).stats[0].df,2);
});
test('a rear axle beyond the overall length is flagged and excluded from sweeps',()=>{
  const {cars:[car],rules,track}=fresh();
  assert.deepEqual(violations({...car,bodyLength:5.5},rules),['rear']);
  assert.deepEqual(violations({...car,bodyLength:6},rules),[]);
  assert.ok(!sensitivity({...car,bodyLength:6},track,rules).some(r=>r.k==='rear' && r.value>6));
});
