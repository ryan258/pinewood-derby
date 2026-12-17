/* Minimal, offline PDF 1.4 writer for US Letter workshop drawings.
   The layout uses top-left coordinates in points (exactly 72 per inch).
   Only ASCII reaches the stream so string lengths equal PDF byte offsets. */
(function(root) {
'use strict';
const pt=n=>{
  if(!Number.isFinite(n)) throw Error('Invalid drawing dimension.');
  return String(+n.toFixed(5));
};
const color=hex=>hex.match(/../g).map(pair=>pt(parseInt(pair,16)/255)).join(' ');
const latin=s=>String(s).normalize('NFC').replace(/μ/g,'µ').replace(/[−–—]/g,'-')
  .replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/→/g,'->').replace(/•/g,'·')
  .replace(/\s/g,' ').replace(/[^\x20-\x7e\xa0-\xff]/gu,'?');
function literal(text) {
  return latin(text).replace(/[()\\\x80-\xff]/g,ch=>'\\'+ch.charCodeAt(0).toString(8).padStart(3,'0'));
}
// Standard Helvetica advance widths, ASCII 32 through 126 in thousandths of an em.
const widths=[
  [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
   556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
   667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
   278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
  [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,
   556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,
   722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
   333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]
];
const extra={176:[400,400],177:[549,549],178:[333,333],179:[333,333],181:[576,611],183:[278,278],215:[584,584]};
const width=(s,size,bold)=>Array.from(s).reduce((n,ch)=>{
  const code=ch.charCodeAt(0);
  return n+(widths[+bold][code-32]??extra[code]?.[+bold]??800);
},0)*size/1000;

class Page {
  constructor() { this.commands=[]; }
  line(x,y,x2,y2,ink,weight=.7,dash=[]) {
    this.commands.push('q '+color(ink)+' RG '+pt(weight)+' w ['+dash.join(' ')+'] 0 d '+
      pt(x)+' '+pt(792-y)+' m '+pt(x2)+' '+pt(792-y2)+' l S Q');
  }
  rect(x,y,w,h,fill,stroke,weight=.7) {
    this.commands.push('q '+(fill?color(fill)+' rg ':'')+(stroke?color(stroke)+' RG ':'')+
      pt(weight)+' w '+[x,792-y-h,w,h].map(pt).join(' ')+' re '+(stroke?(fill?'B':'S'):'f')+' Q');
  }
  clip(x,y,w,h,draw) {
    this.commands.push('q '+[x,792-y-h,w,h].map(pt).join(' ')+' re W n');
    draw();
    this.commands.push('Q');
  }
  polygon(points,fill,stroke,weight=1) {
    const path=points.map(([x,y],i)=>pt(x)+' '+pt(792-y)+(i?' l':' m')).join(' ');
    this.commands.push('q '+pt(weight)+' w '+color(fill)+' rg '+color(stroke)+' RG '+path+' h B Q');
  }
  text(x,y,value,size=11,bold=false,ink='233d52',max=574-x,align='left') {
    const s=latin(value);
    const w=width(s,size,bold);
    const scale=Math.min(1,max/(w||1));
    if(align==='right') x-=w*scale;
    if(align==='center') x-=w*scale/2;
    this.commands.push('BT /'+(bold?'Bold':'Regular')+' '+pt(size)+' Tf '+color(ink)+' rg '+
      pt(scale*100)+' Tz '+pt(x)+' '+pt(792-y)+' Td ('+literal(s)+') Tj ET');
  }
  paragraph(x,y,text,max=532,size=11,leading=15,ink='233d52') {
    let row='';
    for(const word of latin(text).split(/\s+/)) {
      if(row && width(row+' '+word,size,false)>max) {
        this.text(x,y,row,size,false,ink,max);
        y+=leading;
        row='';
      }
      row+=(row?' ':'')+word;
    }
    this.text(x,y,row,size,false,ink,max);
    return y+leading;
  }
}

function encode(pages) {
  const font=name=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /Encoding /WinAnsiEncoding >>';
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','',font('Helvetica'),font('Helvetica-Bold')];
  const kids=[];
  for(const page of pages) {
    const stream=page.commands.join('\n')+'\n';
    const content=objects.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
    const id=objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] '+
      '/Resources << /Font << /Regular 3 0 R /Bold 4 0 R >> >> /Contents '+content+' 0 R >>');
    kids.push(id+' 0 R');
  }
  objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';
  let file='%PDF-1.4\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
  objects.forEach((obj,i)=>{
    xref+=String(file.length).padStart(10,'0')+' 00000 n \n';
    file+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';
  });
  return new TextEncoder().encode(file+xref+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+file.length+'\n%%EOF\n');
}
const api={Page,encode};
if(typeof module==='object') module.exports=api;
else root.DerbyPDF=api;
})(globalThis);
