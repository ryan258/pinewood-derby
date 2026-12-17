const test=require('node:test');
const assert=require('node:assert/strict');
const {fresh,presets}=require('./store');
const {prepare,search}=require('./optimizer');
const {geometry,ballast,tiles,build,template}=require('./workshop');

function results(patch={},options={},tracks=[]) {
  const s=fresh();
  Object.assign(s.cars[0],patch);
  s.tracks=tracks;
  const plan=prepare(s,{tracks:'all',...options});
  const job=search(plan);
  while(job.step()) {}
  return {plan,best:job.best,baseline:job.baseline};
}
function inspect(pdf,count) {
  const s=Buffer.from(pdf).toString('ascii');
  const offset=Number(s.match(/startxref\n(\d+)/)[1]);
  assert.equal(s.slice(offset,offset+4),'xref');
  const entries=s.slice(offset).split('\n');
  for(let i=1;i<Number(entries[1].split(' ')[1]);i++) {
    assert.ok(s.slice(+entries[2+i].slice(0,10)).startsWith(i+' 0 obj\n'));
  }
  assert.equal(s.match(/\/MediaBox \[0 0 612 792\]/g).length,count);
  for(const match of s.matchAll(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/g)) {
    assert.equal(match[2].length,+match[1]);
  }
  assert.doesNotMatch(s,/NaN|Infinity|undefined/);
  return s;
}
test('practical profile retains the original axle, pocket and mass layout',()=>{
  const {plan,best:[entry]}=results();
  const g=geometry(entry.car);
  assert.deepEqual([g.front,g.rear,g.balance,g.left,g.right],[1.625,6,5.25,.125,.1875]);
  assert.deepEqual(g.pockets.map(a=>[a.start,a.end,a.columns,a.rows]),[[4.625,5.75,4,5],[6.21875,6.78125,2,5]]);
  const pdf=inspect(template(plan,entry,1),3);
  assert.equal(pdf.match(/500 \d+ 72 72 re/g).length,3);
  assert.match(pdf,/54 \d+ 504 126 re/);
  assert.match(pdf,/387 [\d.]+ 81 99 re/);
  assert.match(pdf,/501\.75 [\d.]+ 40\.5 99 re/);
  // Bottom left of each 6 pt crosshair box is 3 pt below and left of center.
  assert.match(pdf,/168 566 6 6 re/);
  assert.match(pdf,/438 433\.5 6 6 re/);
});
test('every rank uses its own car, metrics and changes without writing optimizer state',()=>{
  const {plan,best}=results();
  const before=structuredClone({plan,best});
  assert.equal(best.length,3);
  best.forEach((e,i)=>{
    const pdf=inspect(build(plan,e,i+1),3);
    assert.ok(pdf.includes('Design '+(i+1)+'   /'));
    assert.ok(pdf.includes(e.metrics.time.toFixed(4)+' s'));
    assert.ok(pdf.includes(e.car.balance+' in balance'));
    assert.ok(inspect(template(plan,e,i+1),3).includes(e.car.balance+' in balance'));
  });
  assert.deepEqual({plan,best},before);
});
test('custom blank, body shape, wheelbase and lift produce matching side and top dimensions',()=>{
  const {plan,best:[entry]}=results({shape:'block',bodyLength:6.75,rear:5.75},{locked:['shape'],contact:'four'});
  const settings={wood:1.5,wheelbase:4.125,up:.15};
  const g=geometry(entry.car,settings);
  assert.equal(g.front,1.625);
  assert.equal(g.right,g.left);
  assert.deepEqual(g.profile,[[0,1.25],[6.75,1.25]]);
  const drawing=inspect(template(plan,entry,1,settings),3);
  assert.match(drawing,/63 \d+ 486 108 re/);
  assert.ok(drawing.includes('Four spinning wheels'));
  const wedge=geometry({...entry.car,shape:'wedge',spin:3},{lift:'left'});
  assert.equal(wedge.left,.1875);
  assert.equal(wedge.right,.125);
  assert.ok(wedge.profile[0][1]<wedge.profile.at(-1)[1]);
});
test('long bodies tile at full scale with registration overlap, short tails omit pocket B',()=>{
  const {plan,best:[entry]}=results({bodyLength:12},{mode:'theory',locked:['wheel','drag','spin']});
  const [a,b]=tiles(12);
  assert.equal(a.end-b.start,.5);
  const text=inspect(template(plan,entry,1),6);
  assert.equal(text.match(/500 \d+ 72 72 re/g).length,6);
  assert.match(text,/81 \d+ 450 126 re/);
  assert.ok(text.includes('THEORY ONLY'));
  const short=geometry({...entry.car,bodyLength:6.75,rear:6.5});
  assert.equal(short.pockets.length,1);
  assert.ok(short.warnings.length);
});
test('ballast positions conserve mass and moment, reject incomplete measurements and flag infeasible loads',()=>{
  const car=presets[8],g=geometry(car);
  const {mass,A,B}=ballast(car,g,90,4.75);
  assert.equal(A+B,mass);
  assert.ok(Math.abs((A*g.pockets[0].center+B*g.pockets[1].center+90*4.75)/(90+mass)-5.25)<1e-10);
  assert.match(ballast(car,g,140,2).message,/outside the body/);
  const short=geometry({...car,bodyLength:6.5});
  assert.match(ballast(car,short,90,5.25).message,/pocket A only/);
  assert.match(ballast(car,g,90,5.5).message,/pocket A only/);
  assert.match(ballast(car,g,90,4.45).message,/pocket B only/);
  assert.ok(!ballast(car,g,145,4).A);
  assert.throws(()=>ballast(car,g,90,null),/both/);
  assert.throws(()=>geometry(car,{wheelbase:6}),/axles/);
  assert.throws(()=>geometry(car,{wood:0}),/width/);
  assert.throws(()=>geometry(car,{up:.4}),/above the base/);
});
test('track pages include calibrated, stressed and escaped labels without leaking PDF operators',()=>{
  const s=fresh();
  const tracks=Array.from({length:6},(_,i)=>({...s.track,name:'Race (A)\\ '+i,length:350+i,rolling:.002}));
  const {plan,best:[entry]}=results({name:'Test (x)\\ racer'},{mode:'robust',locked:['weight','drag','balance','spin','axle']},tracks);
  const pdf=inspect(build(plan,entry,1),4);
  assert.ok(pdf.includes('Race \\050A\\051\\134 5'));
  assert.ok(pdf.includes('Track rolling offset 0.002'));
  assert.ok(pdf.includes('Lowest speed'));
  assert.ok(pdf.includes('WORST CASE'));
});
test('baseline printing and multi-warning cars produce valid PDFs without footer overlap',()=>{
  const {plan,baseline}=results();
  const baseEntry={car:plan.base,changes:[],metrics:baseline};
  assert.ok(inspect(build(plan,baseEntry,0),3).includes('Baseline   /'));
  assert.ok(inspect(template(plan,baseEntry,0),3).includes('Baseline   /'));
  const tight={...plan.base,bodyLength:6.1,rear:6,width:1.75,height:.25,diameter:1};
  const settings={wood:1.75,up:.15};
  const g=geometry(tight,settings);
  assert.equal(g.warnings.length,5);
  const tightEntry={car:tight,changes:[],metrics:baseline};
  inspect(build(plan,tightEntry,0,settings),3);
  inspect(template(plan,tightEntry,0,settings),3);
});
