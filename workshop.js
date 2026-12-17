/* Dimensioned workshop drawings and build notes for a single optimizer result.
   Model distances are inches. The blank and axle tooling are separate choices. */
(function(root) {
'use strict';
const node=typeof module==='object';
const {Page,encode}=node?require('./print-pdf'):root.DerbyPDF;
const {simulate}=node?require('./physics'):root.Derby;
const {carFields}=node?require('./store'):root.DerbyStore;
const {menus,locks}=node?require('./optimizer'):root.DerbyOptimizer;
const ink='172d43', gray='435d72', pale='eef4f8', green='006752', mint='e5f5ee';
const orange='bd4005',peach='ffefe4',edge='c8d5df',white='ffffff';
const shapes={bullet:'Low profile',wedge:'Wedge',block:'Block'};
const n=(x,d=5)=>String(+x.toFixed(d));
const sec=t=>t.toFixed(4)+' s';
const mph=v=>(v/.44704).toFixed(2)+' mph';
const grams=oz=>oz*28.349523125;
const setting=(car,k)=>k==='shape'?shapes[car.shape]:n(car[k],10)+' '+carFields[k][1];
const label=k=>k==='shape'?'Body shape':carFields[k][0];
const initial=car=>({wood:Math.max(1,Math.min(1.75,car.width-1)),wheelbase:4.375,up:.125,lift:'right'});
function geometry(car,input={}) {
  const {wood,wheelbase,up,lift}=Object.assign(initial(car),input);
  const {bodyLength:length,rear,spin,shape,diameter}=car;
  const front=rear-wheelbase, balance=rear-car.balance;
  if(length<rear) throw Error('The rear axle lies beyond the body. Increase the length or move the axle before printing.');
  if(!(wood>=1 && wood<=2)) throw Error('Choose a wooden blank width from 1 to 2 inches.');
  if(!(front>=.5 && wheelbase>=3)) throw Error('Choose at least 3 in between axles and allow at least 0.5 in ahead of the front axle.');
  if(!(up>=.09375 && up<=.1875)) throw Error('Choose an axle center from 0.09375 to 0.1875 in above the base.');
  if(!['right','left'].includes(lift)) throw Error('Choose a side for the raised front wheel.');
  const tail=length-rear;
  const clearance=diameter/2-up;
  const warnings=[];
  if(tail<.1875) warnings.push('Rear axle too close to the tail. Revise the model before cutting.');
  if(front<diameter/2 || tail<diameter/2) warnings.push('Wheels project past an end. Check overall length.');
  if(wood>=car.width) warnings.push('Wood leaves no room for wheels within the specified width.');
  if(clearance<.375) warnings.push('Nominal ground clearance below 3/8 in. Check the guide.');
  if(car.height<clearance) warnings.push('Target mass height is below the wood. Verify the assembly.');
  const pockets=[];
  function pocket(id,start,end) {
    const width=wood-.375;
    pockets.push({id,start,end,width,depth:9/32,center:(start+end)/2,
      columns:Math.floor((end-start-.03125)*4+1e-8),rows:Math.floor((width-.03125)*4+1e-8)});
  }
  pocket('A',rear-1.375,rear-.25);
  const space=Math.min(.5625,tail-7/16);
  if(space>=.3125) pocket('B',rear+(tail-space)/2,rear+(tail+space)/2);
  const deck=rear-1.5;
  // Full wood across both axle stations and every pocket. Height above the
  // track is a mass target, never the thickness of a board.
  const profile=shape==='block'?[[0,1.25],[length,1.25]]:
    shape==='wedge'?[[0,.3125],[rear,.75],[length,.75]]:
    [[0,.25],[Math.min(1,front*.75),.375],[front+.75,.375],
     [(front+.75+deck)/2,.3125],[deck,.5],[length,.5]];
  const right=up+(spin===3 && lift==='right'?1/16:0);
  const left=up+(spin===3 && lift==='left'?1/16:0);
  return {wood,length,rear,front,balance,wheelbase,clearance,up,left,right,lift,profile,pockets,warnings};
}

function ballast(car,g,dry,at) {
  const target=grams(car.weight);
  if(dry==null && at==null) return null;
  if(!(dry>0 && at!=null && at>=0 && at<=g.length)) throw Error('Enter both the unballasted weight in grams and its balance from the nose in inches.');
  const mass=target-dry;
  if(mass<=0) return {dry,at,mass,message:'Already at or above target. Check the finished weight before adding ballast.'};
  const center=(target*g.balance-dry*at)/mass;
  const [a,b]=g.pockets;
  const result={dry,at,mass,center};
  if(center<0 || center>g.length) {
    result.message='Required center lies outside the body. Recheck measurements or redistribute dry mass before cutting.';
  } else if(b && center>=a.center && center<=b.center) {
    result.B=mass*(center-a.center)/(b.center-a.center);
    result.A=mass-result.B;
    result.message='At the pocket centers, try '+n(result.A,2)+' g in A and '+n(result.B,2)+' g in B. Check available space and reweigh.';
  } else if(center>=a.start && center<=a.end) {
    result.message='Use pocket A only. Check the load fits at this position and reweigh.';
  } else if(b && center>=b.start && center<=b.end) {
    result.message='Use pocket B only. Check the load fits at this position and reweigh.';
  } else {
    result.message='The pockets cannot achieve this balance. Reposition the load or revise the body before cutting.';
  }
  return result;
}
function makeContext(plan,entry,rank,input={}) {
  const car=entry.car, g=geometry(car,input);
  const theoretical=plan.opt.mode==='theory';
  const caution=theoretical?'THEORY ONLY   /   RULES IGNORED':g.warnings.length?'CHECK DIMENSIONS':'VERIFY EVENT RULES';
  const id=(rank?'Design '+rank:'Baseline')+'   /   '+shapes[car.shape]+'   /   '+car.spin+' spinning   /   '+n(car.weight)+' oz   /   '+n(car.balance)+' in balance';
  return {plan,entry,car,g,caution,id,load:ballast(car,g,input.dry,input.at)};
}
function page(ctx,title,kind) {
  const p=new Page();
  p.rect(0,0,612,6,'fd7123');
  p.text(40,33,'DERBY',14,true,ink);
  p.text(92,33,'LAB',14,true,orange);
  p.text(572,32,kind+'   /   '+ctx.caution,9.4,true,gray,414,'right');
  p.line(40,44,572,44,edge);
  p.text(40,76,title,23,true,ink);
  p.text(40,97,ctx.id,11,true,gray);
  return p;
}
function finish(pages,type) {
  pages.forEach((p,i)=>{
    p.line(40,750,572,750,edge);
    p.text(40,769,'DERBY LAB    /    '+type+'    /    US LETTER',9,true,gray);
    p.text(572,769,(i+1)+'   /   '+pages.length,10,true,ink,85,'right');
  });
  return encode(pages);
}
function heading(p,y,title,detail='') {
  p.rect(40,y-11,3,13,'fd7123');
  p.text(50,y,title,12,true,ink,242);
  p.text(572,y,detail,10,true,gray,280,'right');
}
function band(p,y,values) {
  p.rect(40,y,532,56,ink);
  values.forEach(([name,value],i)=>{
    const x=53+176*i;
    p.text(x,y+18,name,9,true,'cedce7',157);
    p.text(x,y+41,value,16,true,white,157);
  });
}
function row(p,y,values,columns,background,header=false,height=23) {
  if(background) p.rect(40,y,532,height,background);
  values.forEach((v,i)=>p.text(columns[i],y+height*.67,v,header?9.5:10.8,header||!i,
    header?white:ink,(columns[i+1]||572)-columns[i]-8));
}
function pocketTable(p,g,y) {
  const cols=[49,134,221,300,385,476];
  row(p,y,['POCKET','START','END','LENGTH','WIDTH','DEPTH'],cols,ink,true);
  g.pockets.forEach((a,i)=>row(p,y+23*(1+i),[a.id,n(a.start),n(a.end),n(a.end-a.start),n(a.width),n(a.depth)],cols,i?mint:pale));
  if(g.pockets.length===1) p.text(49,y+62,'B omitted. Insufficient tail length for a second recess clear of the axle.',10.5,true,orange);
}
function loadText(ctx) {
  const {load,car,g}=ctx;
  if(!load) return 'Target '+grams(car.weight).toFixed(2)+' g including all hardware. Subtract the dry mass for ballast. With all positions measured from the nose, the ballast center equals (target grams × '+n(g.balance)+' - dry grams × dry balance) / added grams.';
  const measured='Dry car '+n(load.dry,3)+' g at '+n(load.at)+' in. ';
  const target=load.mass>0?'Ballast target '+n(load.mass,2)+' g at '+n(load.center,3)+' in from the nose. ':'';
  return measured+target+load.message;
}
function build(plan,entry,rank,input) {
  const ctx=makeContext(plan,entry,rank,input);
  const {car,g}=ctx;
  const pages=[];
  const specs=page(ctx,'Build specifications','BUILD SHEET');
  pages.push(specs);
  band(specs,113,[['FINISHED MASS',grams(car.weight).toFixed(2)+' g'],['BALANCE FROM NOSE',n(g.balance)+' in'],['MEAN FINISH',sec(entry.metrics.time)]]);
  heading(specs,193,'Design vs. baseline','Tinted rows changed   /   * locked');
  specs.text(40,213,'Baseline   /   '+plan.base.name,11,true,gray);
  const cols=[50,254,373,473];
  row(specs,225,['INPUT','BASELINE','DESIGN','METRIC'],cols,ink,true);
  locks.forEach((k,i)=>{
    const metric=k==='weight'?grams(car.weight).toFixed(2)+' g':k==='area'?n(car.area*645.16,1)+' mm²':
      carFields[k]?.[1]==='in'?n(car[k]*25.4,3)+' mm':'';
    row(specs,248+22*i,[label(k)+(plan.opt.locked.includes(k)?' *':''),setting(plan.base,k),setting(car,k),metric],
      cols,entry.changes.includes(k)?mint:i%2?pale:white,false,22);
  });
  const rules=plan.rules;
  heading(specs,625,'Limits and assumptions');
  specs.text(40,646,'Entered limits   /   '+rules.weight+' oz   ·   '+rules.bodyLength+' × '+rules.width+' in   ·   '+rules.spin+' or more wheels spinning',11,true,ink);
  const afterLimits=specs.paragraph(40,665,'Predictions use estimated drag, friction and inertia. Overall width includes wheels. Balance height is measured above the track. The blank, profile and pocket dimensions are workshop proposals. Confirm fit and event limits.',532,10.5,13.5);
  specs.paragraph(40,afterLimits+4,g.warnings.join(' ')||'Verify axle locations, guide clearance and allowable wheel work against your kit.',532,9.5,11.5,orange);

  const shop=page(ctx,'Workshop sequence','BUILD SHEET');
  pages.push(shop);
  heading(shop,126,'Layout from the nose','All dimensions in inches');
  band(shop,140,[['FRONT AXLE',n(g.front)],['REAR AXLE',n(g.rear)],['WHEELBASE',n(g.wheelbase)]]);
  const steps=[
    ['Mark the square blank','Start with '+n(g.length)+' × '+n(g.wood)+' × 1.25 in wood. Mark the flat base, both axles and the balance line at '+n(g.balance)+' in. Keep mandatory factory slots.'],
    ['Prepare the axle stations','Measure up from the base. Rear pair '+n(g.up)+' in, left front '+n(g.left)+' in and right front '+n(g.right)+' in. '+(car.spin===3?'Raise one front wheel only if allowed.':'All four wheels should roll.')],
    ['Shape the body','Use the matching full-scale template. Mark all faces before shaping. Keep the axle bridges and full width at each axle. Leave the outline and sand to it.'],
    ['Fit the running gear','Fit four '+n(car.wheel)+' g wheels and matching axles. Check free rotation and even gaps. Nominal base clearance is '+n(g.clearance)+' in. Verify on your actual track.']
  ];
  steps.forEach(([title,copy],i)=>{
    const y=225+67*i;
    heading(shop,y,(i+1)+'   '+title);
    shop.paragraph(50,y+18,copy,519,11,14);
  });
  heading(shop,490,'5   Ballast and final checks','Measure recesses from the nose');
  pocketTable(shop,g,503);
  const afterLoad=shop.paragraph(40,594,loadText(ctx),532,10.8,14.5);
  shop.paragraph(40,Math.max(afterLoad+6,650),'Dry-fit the load symmetrically. Check balance '+n(car.balance)+' in ahead of the rear axle. Include adhesive and covers in the final weight. Secure the load flush with the base. Check the official scale and roll-test before racing.',532,10.8,14.5);
  shop.text(40,727,'[   ] Weight     [   ] Balance     [   ] Clearance     [   ] Wheel contact     [   ] Straight roll',11,true,green);

  const opt=plan.opt;
  for(let start=0;start<plan.tracks.length;start+=5) {
    const p=page(ctx,'Predicted performance','BUILD SHEET');
    pages.push(p);
    p.text(40,123,menus.mode[opt.mode]+'   /   '+menus.goal[opt.goal]+'   /   '+menus.depth[opt.depth],12,true,ink);
    const value=opt.goal==='speed'?mph(-entry.metrics.score):opt.goal==='spread'?(entry.metrics.score*1000).toFixed(2)+' ms':sec(entry.metrics.score);
    const goal=opt.goal==='spread'?'WIDEST TIME RANGE':opt.mode==='robust'?'WORST CASE':'MEAN SCORE';
    band(p,137,[[goal,value],['NOMINAL MEAN SPEED',mph(entry.metrics.speed)],['DESIGNS TESTED',plan.designs.length]]);
    plan.tracks.slice(start,start+5).forEach((track,i)=>{
      const m=entry.metrics.rows[start+i], base=simulate(plan.base,track);
      const y=211+i*87;
      p.rect(40,y,532,80,i%2?mint:pale);
      p.text(50,y+16,(start+i+1)+'   '+(track.name||n(track.length)+' in track'),11.4,true,ink,308);
      p.text(561,y+16,sec(m.time)+'   /   '+mph(m.speed),11.5,true,green,188,'right');
      const gain=(base.time-m.time)*1000;
      const delta=Math.abs(gain)<.005?'Matches baseline':Math.abs(gain).toFixed(2)+' ms '+(gain>0?'faster':'slower')+' than baseline';
      p.text(50,y+34,base.finished?'Baseline '+sec(base.time)+'    ·    '+delta:'Baseline did not finish.',10.7,true,gray);
      p.text(50,y+51,n(track.length)+' in timed   /   '+n(track.drop)+' in drop   /   '+n(track.angle)+'° ramp   /   '+n(track.radius)+' in radius   /   '+n(track.density)+' kg/m³ air',10.4);
      p.text(50,y+68,'Track rolling offset '+n(track.rolling||0,10)+(plan.stress?'   ·   Range '+sec(m.fast)+' to '+sec(m.slow)+'   ·   Lowest speed '+mph(m.low):''),10.4);
    });
    if(start===0 && plan.tracks.length<=3 && entry.changes.length) {
      const effects=entry.changes.filter(k=>k!=='shape').map(k=>{
        const run=simulate({...car,[k]:plan.base[k]},plan.tracks[0]);
        return {k,gain:run.finished?(run.time-entry.metrics.rows[0].time)*1000:null};
      }).filter(e=>e.gain>0.005).sort((a,b)=>b.gain-a.gain).slice(0,3);
      if(effects.length) {
        const top=240+plan.tracks.length*87;
        heading(p,top,'Largest gains on track 1','One setting reverted at a time');
        effects.forEach((e,i)=>row(p,top+12+i*23,[label(e.k),setting(plan.base,e.k)+' to '+setting(car,e.k),e.gain.toFixed(2)+' ms'],[50,265,475],i%2?pale:mint));
        p.text(40,top+102,'These estimates can overlap. Do not add them together.',10.5,false,gray);
      }
    }
    if(plan.stress) p.paragraph(40,665,'Tolerance checks vary balance by ±0.1 in, axle friction by ±0.01, track rolling loss by ±0.001 and air density by ±0.1 kg/m³ together. No probabilities are implied.',532,10.7,14);
    p.paragraph(40,708,'Validate with repeated runs on alternating lanes. The solver omits rail strikes, steering and wobble. Actual times can differ from these predictions.',532,10.8,14,gray);
  }
  return finish(pages,'BUILD SHEET');
}

// Split longer blanks along their length. Each half includes a quarter
// inch past the join line, even when the right strip is mirrored.
function tiles(length) {
  return length<=7?[{start:0,end:length}]:[
    {start:0,end:length/2+.25,side:'Nose'},
    {start:length/2-.25,end:length,side:'Tail'}
  ];
}
function view(p,g,tile,y,height,mirror,draw) {
  const w=(tile.end-tile.start)*72;
  const left=(612-w)/2;
  const x=q=>left+72*(mirror?tile.end-q:q-tile.start);
  p.clip(left-1,y-6,w+2,height+12,()=>{
    p.rect(left,y,w,height,'f7f9fb');
    p.clip(left,y,w,height,()=>{
      for(let a=0;a<w+height;a+=8) p.line(left+a,y,left+a-height,y+height,edge,.45);
    });
    draw(x);
    p.line(left,y,left+w,y,gray,.5,[2,3]);
    p.line(left,y+height,left+w,y+height,gray,.5,[2,3]);
    for(const q of [tile.start,tile.end]) p.line(x(q),y,x(q),y+height,gray,.5,[2,3]);
  });
  if(tile.side) {
    const mid=x(g.length/2);
    for(const cy of [y-4,y+height+4]) {
      p.line(mid-5,cy,mid+5,cy,orange,1);
      p.line(mid,cy-4,mid,cy+4,orange,1);
    }
  }
}
function topOutline(g,shape) {
  const {front,rear,wood,length}=g;
  if(shape!=='bullet') return [[0,0],[length,0],[length,wood],[0,wood]];
  const end=Math.min(.875,front*.62),start=front+.75,deck=rear-1.5;
  const edgePoints=[];
  // Smooth taper and waist. Straight, full-width wood carries both axles.
  function segment(a,b,from,to) {
    for(let i=0;i<=24;i++) {
      const t=i/24;
      edgePoints.push([a+(b-a)*t,from+(to-from)*t*t*(3-2*t)]);
    }
  }
  segment(0,end,Math.min(.375,wood*.2),0);
  segment(start,(start+deck)/2,0,Math.min(.25,wood*.15));
  segment((start+deck)/2,deck,Math.min(.25,wood*.15),0);
  edgePoints.push([length,0]);
  return edgePoints.concat(edgePoints.slice().reverse().map(([q,d])=>[q,wood-d]));
}
function face(p,ctx,tile,y,kind) {
  const {car,g}=ctx;
  const h=g.wood*72;
  view(p,g,tile,y,h,false,x=>{
    p.polygon(topOutline(g,car.shape).map(([q,d])=>[x(q),y+d*72]),white,ink);
    p.line(x(0),y+h/2,x(g.length),y+h/2,gray,.45,[9,3,1,3]);
    if(g.front>=.875) p.text(x(.13),y+h/2-6,'NOSE',8.5,true,gray,40);
    for(const axle of [g.front,g.rear]) p.line(x(axle),y-3,x(axle),y+h+3,ink,.9,[4,3]);
    for(const a of g.pockets) {
      const top=y+13.5,w=72*(a.end-a.start),height=72*a.width;
      if(kind==='top') {
        for(const v of [top,top+height]) p.line(x(a.start),v,x(a.end),v,gray,.65,[1,2.5]);
        for(const q of [a.start,a.end]) p.line(x(q),top,x(q),top+height,gray,.65,[1,2.5]);
      } else {
        p.rect(x(a.start),top,w,height,mint,green,1.1);
        if(kind==='grid') {
          for(let u=0;u<a.columns;u++) for(let v=0;v<a.rows;v++) {
            p.rect(x(a.center)-9*a.columns+18*u,y+h/2-9*a.rows+18*v,18,18,null,green,.55);
          }
        } else p.text(x(a.center),y+h/2+5,a.id,14,true,green,w,'center');
      }
    }
    // Edge ticks avoid obscuring the pocket/cube layout.
    const center=x(g.balance);
    if(kind==='top') p.line(center,y-4,center,y+h+4,orange,1.2,[6,2,1,2]);
    else for(const v of [y-4,y+h-9]) p.line(center,v,center,v+13,orange,1.5);
  });
}
function side(p,ctx,tile,y,right,showPockets) {
  const g=ctx.g, floor=y+90;
  view(p,g,tile,y,90,right,x=>{
    const profile=g.profile.map(([q,d])=>[x(q),floor-d*72]);
    p.polygon([[x(0),floor],...profile,[x(g.length),floor]],white,ink);
    if(g.front>=.875) p.text(x(.45),floor-6,'NOSE',8,true,gray,40,'center');
    for(const q of [g.front,g.rear]) {
      const cx=x(q),cy=floor-72*(q===g.rear?g.up:right?g.right:g.left);
      p.line(cx,y,cx,floor+4,gray,.7,[4,3]);
      p.rect(cx-3,cy-3,6,6,white,ink,.65);
      p.line(cx-5,cy,cx+5,cy,ink,.8);
      p.line(cx,cy-5,cx,cy+5,ink,.8);
    }
    if(showPockets) for(const a of g.pockets) {
      const v=floor-a.depth*72;
      p.line(x(a.start),v,x(a.end),v,green,.8,[3,2]);
      for(const q of [a.start,a.end]) p.line(x(q),v,x(q),floor,green,.8,[3,2]);
    }
  });
}
function scaleCheck(p,g,tile) {
  p.rect(500,663,72,72,white,ink,.75);
  p.text(536,694,'1 × 1 in',11,true,ink,70,'center');
  p.text(536,711,'CHECK',9,true,gray,70,'center');
  p.text(40,675,'US Letter   /   Print at 100% or Actual Size. Disable Fit.',11.5,true,orange,440);
  const copy='Verify both sides of the square and the assembled '+n(g.length)+' in length. '+
    (tile.side?'Match orange crosses at '+n(g.length/2)+' in from the nose. Overlap by 0.5 in and tape the halves together before transferring.':
      'Align nose and base with the square blank. Preserve required factory slots. Check axle, wheel and guide clearance before cutting.');
  p.paragraph(40,694,copy,442,10.8,14);
}
function template(plan,entry,rank,input) {
  const ctx=makeContext(plan,entry,rank,input);
  const {car,g}=ctx, pages=[];
  const frontLabel='Front '+n(g.front)+' in   /   Rear '+n(g.rear)+' in';
  const blank=n(g.length)+' × '+n(g.wood)+' × 1.25 in blank';
  for(const tile of tiles(g.length)) {
    const part=tile.side?'   /   '+tile.side+' half':'';
    const p=page(ctx,'Three views'+part,'CUTTING TEMPLATE');
    pages.push(p);
    heading(p,121,'TOP   /   Nose left',blank);
    p.text(54,139,frontLabel+'   /   Balance '+n(g.balance)+' in from nose   /   Dotted recesses below',10.1,true,gray,504);
    face(p,ctx,tile,150,'top');
    heading(p,321,'LEFT SIDE   /   Nose left','Pocket depth is shown in dashes only');
    side(p,ctx,tile,334,false,true);
    p.text(54,442,'Solid = body outline     /     Hatched = waste     /     Axles = dashed     /     Orange = balance',10.2,true,gray,504);
    heading(p,468,'BOTTOM   /   Nose left','Green pockets open from the flat base');
    face(p,ctx,tile,481,'bottom');
    p.text(40,647,'Wheelbase '+n(g.wheelbase)+' in    ·    Balance '+n(car.balance)+' in ahead of rear axle    ·    All measurements from nose',10.5,true,ink);
    scaleCheck(p,g,tile);

    const strips=page(ctx,'Axle transfer strips'+part,'CUTTING TEMPLATE');
    pages.push(strips);
    heading(strips,129,'LEFT   /   Nose left','Front '+n(g.left)+' in up   /   Rear '+n(g.up)+' in up');
    side(strips,ctx,tile,142,false,false);
    heading(strips,266,'RIGHT   /   Nose right','Front '+n(g.right)+' in up   /   Rear '+n(g.up)+' in up');
    side(strips,ctx,tile,279,true,false);
    heading(strips,402,'Transfer before shaping',frontLabel);
    strips.paragraph(40,424,'The two strips face opposite ways. Align each flat base and the correct end of the blank. Crosshairs mark centers only. Use the axle size and slot locations allowed by your event.',532,11,15);
    strips.paragraph(40,474,car.spin===3?'Three spinning wheels. The '+g.lift+' front center is raised 1/16 in. Verify this is allowed and check contact on a flat surface.':'Four spinning wheels. Use level centers on both sides. Check that all four wheels contact a flat surface.',532,11,15);
    heading(strips,524,'Side outline stations','Distance from nose / wood thickness in inches');
    strips.text(40,547,g.profile.map(([q,d])=>n(q)+' / '+n(d)).join('    ·    '),11,true,green);
    const afterProfile=strips.paragraph(40,572,'The profile is a proposed cut for this body style. Height of the assembled center of mass ('+n(car.height)+' in above track) is a separate model input. Use the top view for width.',532,10.6,13.5);
    strips.paragraph(40,afterProfile+4,g.warnings.join(' ')||'Leave the outline on the workpiece and sand to the line. Keep both axle stations full width.',532,9.5,11.5,orange);
    scaleCheck(strips,g,tile);

    const weights=page(ctx,'Ballast placement'+part,'CUTTING TEMPLATE');
    pages.push(weights);
    heading(weights,123,'UNDERSIDE   /   Nose left','1/4 in cubes   /   Grid shows available space');
    face(weights,ctx,tile,137,'grid');
    pocketTable(weights,g,302);
    weights.paragraph(40,394,'All dimensions in inches from the nose. Leave 3/16 in on each side. Keep the axle bridge intact and recess only from below. '+g.pockets.map(a=>a.id+' center '+n(a.center)+' in ('+a.columns+' × '+a.rows+' spaces)').join('. ')+'.',532,10.9,14);
    heading(weights,455,'Balance the finished car',n(g.balance)+' in from nose   /   '+n(g.length-g.balance)+' in from tail');
    const afterWeights=weights.paragraph(40,477,loadText(ctx),532,10.8,14.5);
    const afterGuide=weights.paragraph(40,Math.max(afterWeights+8,546),'Keep the load even left to right. If the nose tips down at the balance mark, move weight back. If the tail drops, move weight forward. Include covers and adhesive. Weigh before securing the load and leave the base flush.',532,10.8,14.5);
    weights.paragraph(40,Math.max(afterGuide+8,616),'Check the pocket depth against your actual wood and weights. Do not fill every square by default. The target finished weight is '+n(car.weight)+' oz.',532,10.4,13.5,orange);
    scaleCheck(weights,g,tile);
  }
  return finish(pages,'CUTTING TEMPLATE   /   ACTUAL SIZE');
}
const api={initial,geometry,ballast,tiles,build,template};
if(node) module.exports=api;
else root.DerbyWorkshop=api;
})(globalThis);
