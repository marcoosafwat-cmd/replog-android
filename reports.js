'use strict';
// CSV and PDF reports, generated on the device.
const byTime=(a,b)=>(a.date+a.created).localeCompare(b.date+b.created);
const isLoad=u=>['lb','kg','plates'].includes(u);
const num=v=>v===null||v===undefined||v==='';
function setText(r,noNote){
  const p=[];
  if(r.unit==='min'||r.unit==='sec')p.push(`${r.weight} ${r.unit}`);
  else if(r.unit==='reps')p.push(`${r.weight} reps`);
  else if(!num(r.weight))p.push(`${r.weight} ${r.unit}${r.reps?` × ${r.reps}`:''}`);
  else if(r.reps)p.push(`${r.reps} reps`);
  if(r.duration&&r.unit!=='sec'&&r.unit!=='min')p.push(`${r.duration} sec`);
  if(!num(r.speed))p.push(`speed ${r.speed}`);
  if(!num(r.incline))p.push(`incline ${r.incline}`);
  if(!num(r.distance))p.push(`${r.distance} ${r.distanceUnit||'km'}`);
  if(!num(r.resistance))p.push(`resistance ${r.resistance}`);
  if(!noNote){if(r.superset)p.push(`superset with ${r.superset}`);if(r.note)p.push(r.note)}
  return p.join(' · ');
}
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};

function summarize(records){
  const rows=[...records].sort(byTime);
  const months=[...group(rows,r=>r.date.slice(0,7))].map(([month,x])=>{const days=new Set(x.map(r=>r.date)).size;
    const [y,m]=month.split('-').map(Number),now=new Date();
    const length=now.getFullYear()===y&&now.getMonth()+1===m?now.getDate():new Date(y,m,0).getDate();
    return {month,days,perWeek:(days/Math.max(1,length/7)).toFixed(1),sets:x.length,reps:x.reduce((s,r)=>s+(r.reps||(r.unit==='reps'?r.weight:0)||0),0),exercises:new Set(x.map(r=>r.exercise)).size}});
  const exercises=[...group(rows,r=>r.exercise)].sort((a,b)=>a[0].localeCompare(b[0])).map(([name,x])=>({name,sets:x.length,
    reps:x.reduce((s,r)=>s+(r.reps||(r.unit==='reps'?r.weight:0)||0),0),days:new Set(x.map(r=>r.date)).size,last:x[x.length-1].date}));
  // Best weight per day, kept separate for each unit (kg, lb and plates are never mixed).
  const progress=[...group(rows.filter(r=>isLoad(r.unit)&&!num(r.weight)),r=>r.exercise+'\u0000'+r.unit)]
    .sort((a,b)=>a[0].localeCompare(b[0])).map(([k,x])=>{const [name,unit]=k.split('\u0000');
      return {name,unit,points:[...group(x,r=>r.date)].map(([date,d])=>{const best=Math.max(...d.map(r=>r.weight));
        return {date,best,sets:d.length,reps:Math.max(0,...d.filter(r=>r.weight===best).map(r=>r.reps||0))}})}});
  return {rows,months,exercises,progress,days:new Set(rows.map(r=>r.date)).size};
}

function csv(table){
  const cell=v=>{let s=v==null?'':String(v);if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return '\ufeff'+table.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
function setsCsv(records){
  const h=['Date','Session','Exercise','Set','Weight','Unit','Reps','Duration (sec)','Duration (min)','Speed','Incline','Distance','Distance unit','Resistance','Superset','Note'];
  const out=[h];
  for(const day of group([...records].sort(byTime),r=>r.date).values()){const n={};
    for(const r of day){n[r.exercise]=(n[r.exercise]||0)+1;const load=isLoad(r.unit)||r.unit==='unspecified';
      out.push([r.date,r.session,r.exercise,n[r.exercise],load?r.weight:'',load?r.unit:'',r.unit==='reps'?r.weight:r.reps,
        r.unit==='sec'?r.weight:r.duration,r.unit==='min'?r.weight:'',r.speed,r.incline,r.distance,r.distance!=null?r.distanceUnit:'',r.resistance,r.superset,r.note])}}
  return csv(out);
}
function summaryCsv(records){
  const s=summarize(records);
  return csv([['MONTHLY SUMMARY'],['Month','Workout days','Days per week','Sets','Reps','Exercises'],...s.months.map(m=>[m.month,m.days,m.perWeek,m.sets,m.reps,m.exercises]),
    [],['SETS AND REPS BY EXERCISE'],['Exercise','Workout days','Sets','Reps','Last done'],...s.exercises.map(e=>[e.name,e.days,e.sets,e.reps,e.last]),
    [],['WEIGHT PROGRESSION'],['Exercise','Unit','Date','Best weight','Reps at best','Sets'],...s.progress.flatMap(p=>p.points.map(x=>[p.name,p.unit,x.date,x.best,x.reps,x.sets]))]);
}

// Minimal PDF writer: A4, built-in Helvetica, Latin text only.
function makePdf(records,title){
  const s=summarize(records),pages=[];let ops=[],y=0;
  const extra={'–':150,'—':151,'’':146,'‘':145,'“':147,'”':148,'•':149,'…':133};
  const enc=t=>[...String(t)].map(c=>{const n=extra[c]||c.codePointAt(0);if(n>255||n<32)return '?';
    if(c==='('||c===')'||c==='\\')return '\\'+c;return n<127?c:'\\'+n.toString(8).padStart(3,'0')}).join('');
  const text=(x,t,size=9,bold=false)=>ops.push(`BT /${bold?'B':'R'} ${size} Tf ${x} ${y} Td (${enc(t)}) Tj ET`);
  const page=()=>{ops=[];pages.push(ops);y=800};
  const need=h=>{if(y-h<45)page()};
  const clip=(t,n)=>String(t).length>n?String(t).slice(0,n-1)+'…':String(t);
  const heading=t=>{need(50);y-=14;text(40,t,13,true);y-=18};
  const table=(cols,head,rows)=>{const row=(c,b)=>{c.forEach((v,i)=>text(cols[i][0],clip(v,cols[i][1]),9,b));y-=13};
    need(30);row(head,true);for(const r of rows){if(y<55){page();row(head,true)}row(r)}};
  page();text(40,'RepLog training report',18,true);y-=18;text(40,title,10);y-=14;
  text(40,`${s.days} workout days · ${s.rows.length} sets · ${s.exercises.length} exercises`,10);y-=10;
  heading('Monthly summary and workout frequency');
  table([[40,10],[130,8],[220,8],[310,8],[390,8],[470,10]],['Month','Days','Per week','Sets','Reps','Exercises'],s.months.map(m=>[m.month,m.days,m.perWeek,m.sets,m.reps,m.exercises]));
  heading('Sets and reps by exercise');
  table([[40,52],[320,8],[375,8],[430,8],[485,12]],['Exercise','Days','Sets','Reps','Last done'],s.exercises.map(e=>[e.name,e.days,e.sets,e.reps,e.last]));
  heading('Weight progression by exercise');
  for(const p of s.progress){need(55);text(40,`${p.name} (${p.unit})`,10,true);y-=14;
    table([[52,12],[160,12],[260,12],[360,8]],['Date','Best weight','Reps at best','Sets'],p.points.map(x=>[x.date,x.best,x.reps||'-',x.sets]));y-=6}
  heading('Workout history');
  for(const [date,day] of [...group(s.rows,r=>r.date)].reverse()){need(45);
    text(40,`${date}   ${[...new Set(day.flatMap(r=>String(r.session).split(' + ')))].join(', ')}`,10,true);y-=14;
    for(const [name,x] of group(day,r=>r.exercise)){
      const line=x.map((r,i)=>`${i+1}) ${setText(r)}`).join('   ');
      const parts=[];let cur='';for(const w of line.split(' ')){if((cur+' '+w).length>68){parts.push(cur);cur=w}else cur=cur?cur+' '+w:w}parts.push(cur);
      need(12*Math.min(parts.length,4));text(52,clip(name,34),9,true);
      for(const t of parts){need(12);text(230,t);y-=12}}
    y-=8}
  const objs=['<< /Type /Catalog /Pages 2 0 R >>','',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids=[];
  pages.forEach((p,i)=>{y=25;ops=p;text(500,`Page ${i+1} of ${pages.length}`,8);
    const body=p.join('\n'),id=objs.length+1;kids.push(`${id} 0 R`);
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${id+1} 0 R >>`,`<< /Length ${body.length} >>\nstream\n${body}\nendstream`)});
  objs[1]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
  let out='%PDF-1.4\n';const at=[];
  objs.forEach((o,i)=>{at.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
  const x=out.length;
  out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n${at.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return out; // pure ASCII, so string offsets equal byte offsets
}
