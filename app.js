'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const dateLabel=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);
const ui={date:today(),auto:true,groups:[],exercise:'',busy:false};

const exercise=n=>state.exercises.find(e=>e.name===n);
const imageOf=e=>e&&(state.images[e.name]||e.asset)||'';
const recordsOf=n=>state.records.filter(r=>r.exercise===n).sort(byTime);
const listFor=groups=>state.exercises.filter(e=>!e.archived&&e.groups.some(g=>groups.includes(g))).sort((a,b)=>a.name.localeCompare(b.name));

function toast(msg,bad){const t=$('toast');t.textContent=msg;t.className=bad?'bad':'';t.hidden=false;clearTimeout(t.timer);t.timer=setTimeout(()=>t.hidden=true,bad?8000:2200)}

// Every change goes through here: stored first, shown only if storage succeeded.
async function save(ops,done){
  if(ui.busy)return false;ui.busy=true;
  try{await write(ops);await reload();if(done)toast(done);return true}
  catch(e){console.error(e);toast(`NOT SAVED: ${e&&e.name==='QuotaExceededError'?'phone storage is full.':(e&&e.message)||'storage error.'} Export a backup.`,true);return false}
  finally{ui.busy=false}
}

/* Navigation (the Android back button steps back through screens) */
const TABS={home:'home',list:'home',detail:'home',history:'history',reports:'reports',library:'library',backup:'backup'};
function show(screen,push=true){
  if(screen==='detail'&&!exercise(ui.exercise))screen='list';
  if(screen==='list'&&!ui.groups.length)screen='home';
  document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===screen));
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===TABS[screen]));
  if(push&&history.state!==screen)history.pushState(screen,'');
  $('sheet').hidden=true;render(screen);window.scrollTo(0,0);
}
const current=()=>document.querySelector('.screen.active').id;
const render=s=>({home:renderHome,list:renderList,detail:renderDetail,history:renderHistory,reports:renderReports,library:renderLibrary,backup:renderBackup})[s]();
addEventListener('popstate',e=>show(e.state||'home',false));

function remember(){try{localStorage.setItem('replog.ui',JSON.stringify({groups:ui.groups,date:ui.date,day:today(),auto:ui.auto}))}catch{}}

/* Home */
const LOOK={'UPPER':['upper','↟','Upper body'],'LOWER':['lower','⌁','Lower body'],'CHEST & BACK':['chest','◫','Push + pull'],'ARMS & SHOULDERS':['arms','✳','Details & strength'],'CORE':['core','◎','Abs & stability'],'CARDIO':['cardio','⌁','Conditioning']};
let installPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false});
function renderHome(){
  $('date').value=ui.date;
  $('todayPill').textContent=new Date().toLocaleDateString('en-US',{day:'numeric',month:'short',year:'numeric'}).toUpperCase();
  $('groups').innerHTML=GROUPS.map((g,i)=>{const [cls,sym,sub]=LOOK[g],on=ui.groups.includes(g);return `<button class="session-card ${cls}" data-group="${esc(g)}" aria-pressed="${on}"><span class="card-index">0${i+1}</span><span class="tick">${on?'✓':''}</span><span class="session-symbol">${sym}</span><strong>${esc(g)}</strong><small>${sub}</small></button>`}).join('');
  $('go').disabled=!ui.groups.length;
  const last=state.meta.lastBackup;
  const age=last?Math.floor((Date.now()-new Date(last))/864e5):null;
  $('reminder').hidden=age!==null&&age<7;
  $('reminder').textContent=age===null?'No backup yet. Tap to back up your workouts.':`Last backup was ${age} days ago. Tap to back up.`;
  const days=[...group([...state.records].sort(byTime),r=>r.date)].reverse().slice(0,3);
  $('recent').innerHTML=days.map(([d,x])=>`<button class="row" data-day="${d}"><b>${dateLabel(d)}</b><small>${new Set(x.map(r=>r.exercise)).size} exercises · ${x.length} sets</small></button>`).join('')||'<p class="muted">Your first workout is waiting.</p>';
}

/* Exercise list */
function card(e){
  const all=recordsOf(e.name),last=all[all.length-1],img=imageOf(e),done=all.filter(r=>r.date===ui.date).length;
  return `<button class="card" data-ex="${esc(e.name)}">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:'<span class="noimg">R</span>'}<b>${esc(e.name)}</b><small>${last?'LAST: '+esc(setText(last,true)):'NO LOG YET'}</small>${done?`<i>${done} ✓</i>`:''}</button>`;
}
function renderList(){
  $('listTitle').textContent=ui.groups.join(' + ');$('listDate').textContent=dateLabel(ui.date);
  $('cards').innerHTML=listFor(ui.groups).map(card).join('')||'<p class="muted">No exercises in these categories yet.</p>';
}

/* Exercise detail and logging */
const FIELDS={
  strength:[['weight','Weight','decimal'],['unit'],['reps','Reps','numeric'],['sets','Sets','numeric']],
  core:[['duration','Duration (sec)','numeric'],['reps','Reps','numeric'],['weight','Weight (optional)','decimal'],['unit'],['sets','Sets','numeric']],
  cardio:[['minutes','Duration (min)','decimal'],['speed','Speed','decimal'],['incline','Incline','decimal'],['distance','Distance','decimal'],['distanceUnit'],['resistance','Resistance','decimal']]
};
const UNITS={unit:['Unit',['lb','kg','plates']],distanceUnit:['Distance unit',['km','mi','m']]};
// Form values that reproduce a stored set (also reads v4 records).
function values(r){
  if(!r)return {};
  const v={reps:r.reps,speed:r.speed,incline:r.incline,distance:r.distance,distanceUnit:r.distanceUnit,resistance:r.resistance,duration:r.duration};
  if(r.unit==='min')v.minutes=r.weight;else if(r.unit==='sec')v.duration=r.weight;else if(r.unit==='reps')v.reps=r.weight;
  else{v.weight=r.weight;if(isLoad(r.unit))v.unit=r.unit}
  const old=/Incline ([\d.]+) · Speed ([\d.]+)/.exec(r.note||'');
  if(old){v.incline??=Number(old[1]);v.speed??=Number(old[2])}
  return v;
}
function renderForm(e,v){
  $('fields').innerHTML=FIELDS[e.type].map(([k,label,mode])=>{
    if(UNITS[k]){const [l,opts]=UNITS[k];return `<label>${l}<select name="${k}">${k==='unit'&&e.type==='core'?'<option value="">–</option>':''}${opts.map(o=>`<option ${v[k]===o?'selected':''}>${o}</option>`).join('')}</select></label>`}
    const val=k==='sets'?1:v[k]??'';
    return `<label>${label}<span class="step"><button type="button" data-step="-1" aria-label="Less">−</button><input name="${k}" inputmode="${mode}" value="${esc(val)}" autocomplete="off"><button type="button" data-step="1" aria-label="More">+</button></span></label>`}).join('');
}
function renderDetail(){
  const e=exercise(ui.exercise);if(!e)return show('list');
  const all=recordsOf(e.name),img=imageOf(e);
  $('name').textContent=e.name;
  $('photo').hidden=!img;if(img)$('photo').src=img;
  const before=all.filter(r=>r.date<ui.date),prevDate=before.length?before[before.length-1].date:'';
  const prev=all.filter(r=>r.date===prevDate);
  $('last').innerHTML=prev.length?`<small>LAST PERFORMANCE · ${dateLabel(prevDate)}</small>${prev.map((r,i)=>`<div>${i+1}. ${esc(setText(r))}</div>`).join('')}`:'<small>LAST PERFORMANCE</small><div class="muted">No earlier sets for this exercise.</div>';
  const key=r=>JSON.stringify(values(r));
  const recent=e.type==='cardio'?[]:[...new Map([...all].reverse().filter(r=>r.weight!=null&&r.unit!=='unspecified').map(r=>[r.weight+'|'+r.unit,r])).values()].slice(0,6);
  $('chips').innerHTML=recent.map(r=>`<button type="button" class="chip" data-v="${esc(key(r))}"><b>${esc(r.weight)}</b><small>${esc(r.unit)}${r.reps?` × ${r.reps}`:''}</small></button>`).join('');
  const todays=all.filter(r=>r.date===ui.date);
  renderForm(e,values(todays[todays.length-1]||all[all.length-1]));
  const others=listFor(ui.groups.length?ui.groups:e.groups).filter(x=>x.name!==e.name);
  $('superset').innerHTML='<option value="">No superset</option>'+others.map(x=>`<option>${esc(x.name)}</option>`).join('');
  $('superset').value=todays.length?todays[todays.length-1].superset||'':'';
  $('note').value='';
  renderToday();
}
function setRow(r,i){return `<div class="set"><span>SET ${i+1}</span><b>${esc(setText(r))}</b><button data-delete="${esc(r.id)}" aria-label="Delete set">×</button></div>`}
function renderToday(){
  const x=recordsOf(ui.exercise).filter(r=>r.date===ui.date);
  $('todayTitle').textContent=`${ui.date===today()?'TODAY':dateLabel(ui.date).toUpperCase()} · ${x.length} SETS`;
  $('todaySets').innerHTML=x.map(setRow).join('');
}
async function saveSet(ev){
  ev.preventDefault();
  const e=exercise(ui.exercise),f=Object.fromEntries(new FormData($('log')));
  const n=k=>{const s=String(f[k]??'').trim().replace(',','.');if(!s)return null;const v=Number(s);return Number.isFinite(v)&&(v>=0||k==='incline')?v:NaN};
  const v={};for(const k of ['weight','reps','sets','duration','minutes','speed','incline','distance','resistance']){v[k]=n(k);if(Number.isNaN(v[k]))return toast('Check the numbers: one field is not valid.',true)}
  const base={date:ui.date,exercise:e.name,session:(ui.groups.length?ui.groups:e.groups).join(' + ')};
  let r;
  if(e.type==='strength'){
    if(v.weight===null||!(v.reps>=1))return toast('Enter a weight and reps.',true);
    r={weight:v.weight,unit:f.unit,reps:v.reps};
  }else if(e.type==='core'){
    if(!v.duration&&!v.reps)return toast('Enter a duration or reps.',true);
    if(v.weight!==null){if(!f.unit)return toast('Choose a unit for the weight.',true);r={weight:v.weight,unit:f.unit,reps:v.reps,duration:v.duration}}
    else if(v.duration)r={weight:v.duration,unit:'sec',reps:v.reps};
    else r={weight:v.reps,unit:'reps',reps:null};
  }else{
    if(!v.minutes&&!v.distance)return toast('Enter a duration or distance.',true);
    r={weight:v.minutes,unit:'min',reps:null,speed:v.speed,incline:v.incline,distance:v.distance,distanceUnit:f.distanceUnit,resistance:v.resistance};
  }
  const sets=e.type==='cardio'?1:v.sets??1;
  if(!Number.isInteger(sets)||sets<1||sets>20)return toast('Sets must be 1 to 20.',true);
  if(f.note.trim())r.note=f.note.trim();if(f.superset)r.superset=f.superset;
  const have=recordsOf(e.name).filter(x=>x.date===ui.date).length,now=Date.now();
  const rows=Array.from({length:sets},(_,i)=>({id:uid(),...base,...r,setNo:have+i+1,created:new Date(now+i).toISOString()}));
  if(await save(rows.map(x=>['records','put',x]),sets>1?`${sets} sets saved ✓`:'Set saved ✓')){$('note').value='';renderToday();askPersist()}
}
async function deleteSet(id){
  const r=state.records.find(x=>x.id===id);
  if(!r||!confirm(`Delete this set?\n${r.exercise}, ${dateLabel(r.date)}\n${setText(r)}`))return;
  if(await save([['records','delete',id]],'Set deleted'))current()==='history'?renderHistory():renderToday();
}

/* History */
function renderHistory(open){
  const opened=new Set([...document.querySelectorAll('#days details[open]')].map(d=>d.dataset.date));if(open)opened.add(open);
  $('days').innerHTML=[...group([...state.records].sort(byTime),r=>r.date)].reverse().map(([d,day])=>
    `<details data-date="${d}" ${opened.has(d)?'open':''}><summary><b>${dateLabel(d)}</b><small>${esc([...new Set(day.flatMap(r=>String(r.session).split(' + ')))].join(' · '))} · ${day.length} sets</small></summary>${[...group(day,r=>r.exercise)].map(([n,x])=>`<h3>${esc(n)}</h3>${x.map(setRow).join('')}`).join('')}</details>`).join('')||'<p class="muted">No workouts logged yet.</p>';
}

/* Catalog */
function renderLibrary(){
  const q=$('search').value.toLowerCase(),match=e=>e.name.toLowerCase().includes(q);
  const sorted=[...state.exercises].sort((a,b)=>a.name.localeCompare(b.name)).filter(match);
  const row=e=>`<div class="lib">${imageOf(e)?`<img src="${esc(imageOf(e))}" alt="" loading="lazy">`:'<span class="noimg">R</span>'}<span><b>${esc(e.name)}</b><small>${esc(e.groups.join(' · '))}</small></span><button data-${e.archived?'restore':'edit'}="${esc(e.name)}">${e.archived?'Restore':'Edit'}</button></div>`;
  $('catalog').innerHTML=sorted.filter(e=>!e.archived).map(row).join('');
  const gone=sorted.filter(e=>e.archived);
  $('deleted').innerHTML=gone.length?`<h2>Deleted exercises</h2><p class="muted">Their history is kept.</p>${gone.map(row).join('')}`:'';
}
let editing=null,photo=null;
function openSheet(name){
  editing=name?exercise(name):null;photo=null;
  const groups=editing?editing.groups:ui.groups.slice(0,1);
  $('sheetTitle').textContent=editing?'Edit exercise':'Add exercise';
  $('exName').value=editing?editing.name:'';
  $('exType').value=editing?editing.type:typeFor(groups);
  $('exGroups').innerHTML=GROUPS.map(g=>`<label class="check"><input type="checkbox" value="${esc(g)}" ${groups.includes(g)?'checked':''}>${esc(g)}</label>`).join('');
  $('exPhoto').value='';const src=imageOf(editing);$('preview').hidden=!src;if(src)$('preview').src=src;
  $('exDelete').hidden=!editing;$('sheet').hidden=false;
}
function compress(file){return new Promise((ok,no)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const k=Math.min(1,800/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
    let out=c.toDataURL('image/webp',.8);if(!out.startsWith('data:image/webp'))out=c.toDataURL('image/jpeg',.8);ok(out)};
  img.onerror=()=>{URL.revokeObjectURL(url);no(Error('image'))};img.src=url})}
async function saveExercise(ev){
  ev.preventDefault();
  const name=$('exName').value.trim().replace(/\s+/g,' '),groups=[...document.querySelectorAll('#exGroups input:checked')].map(x=>x.value),old=editing&&editing.name;
  if(!name)return toast('Enter an exercise name.',true);
  if(!groups.length)return toast('Choose at least one category.',true);
  const clash=state.exercises.find(e=>e.name.toLowerCase()===name.toLowerCase()&&e.name!==old);
  if(clash)return toast(clash.archived?`"${clash.name}" was deleted. Restore it from the list.`:'An exercise with this name already exists.',true);
  const e={name,groups,type:$('exType').value,archived:false,asset:editing?editing.asset:''};
  const ops=[['exercises','put',e]];
  const image=photo||(old&&state.images[old]);
  if(image)ops.push(['images','put',image,name]);
  if(photo)e.asset='';
  if(old&&old!==name){
    ops.push(['exercises','delete',old],['images','delete',old]);
    for(const r of state.records)if(r.exercise===old||r.superset===old)ops.push(['records','put',{...r,exercise:r.exercise===old?name:r.exercise,...(r.superset===old?{superset:name}:{})}]);
  }
  if(await save(ops,'Exercise saved ✓')){$('sheet').hidden=true;if(ui.exercise===old)ui.exercise=name;render(current())}
}
async function deleteExercise(){
  const n=recordsOf(editing.name).length;
  if(!confirm(`Delete "${editing.name}" from your exercise list?\n\nIts ${n} logged sets stay in History and reports. You can restore it later.`))return;
  if(await save([['exercises','put',{...editing,archived:true}]],'Exercise deleted. History kept.')){$('sheet').hidden=true;current()==='detail'?show('list'):render(current())}
}

/* Reports */
function inRange(){const m=$('month').value;return m?state.records.filter(r=>r.date.startsWith(m)):state.records}
function chart(points){
  if(points.length<2)return '';
  const v=points.map(p=>p.best),lo=Math.min(...v),hi=Math.max(...v),x=i=>4+i*292/(v.length-1),y=n=>hi===lo?30:54-(n-lo)/(hi-lo)*48;
  return `<svg viewBox="0 0 300 60" role="img" aria-label="Weight trend"><polyline points="${v.map((n,i)=>`${x(i)},${y(n)}`).join(' ')}"/>${v.map((n,i)=>`<circle cx="${x(i)}" cy="${y(n)}" r="3"/>`).join('')}</svg>`;
}
function renderReports(){
  const months=[...new Set(state.records.map(r=>r.date.slice(0,7)))].sort().reverse(),sel=$('month').value;
  $('month').innerHTML='<option value="">All time</option>'+months.map(m=>`<option>${m}</option>`).join('');$('month').value=months.includes(sel)?sel:'';
  const s=summarize(inRange());
  $('monthly').innerHTML='<tr><th>Month<th>Days<th>/week<th>Sets<th>Reps</tr>'+[...s.months].reverse().map(m=>`<tr><td>${m.month}<td>${m.days}<td>${m.perWeek}<td>${m.sets}<td>${m.reps}</tr>`).join('');
  $('progress').innerHTML=s.progress.map(p=>{const a=p.points[0],b=p.points[p.points.length-1];return `<div class="panel"><b>${esc(p.name)}</b><small>Best ${Math.max(...p.points.map(x=>x.best))} ${p.unit} · ${p.points.length>1?`${a.best} → ${b.best} ${p.unit}`:`${a.best} ${p.unit} once`}</small>${chart(p.points)}</div>`}).join('')||'<p class="muted">No weighted sets in this period.</p>';
}
function download(name,text,type){
  const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function report(kind){
  const rows=inRange(),m=$('month').value,tag=m||today();
  if(!rows.length)return toast('Nothing to export yet.',true);
  if(kind==='pdf')download(`replog-report-${tag}.pdf`,makePdf(rows,`${m||'All time'} · created ${today()}`),'application/pdf');
  else download(`replog-${kind}-${tag}.csv`,(kind==='sets'?setsCsv:summaryCsv)(rows),'text/csv;charset=utf-8');
}

/* Backup and restore */
async function renderBackup(){
  const l=state.meta.lastBackup;
  $('stats').textContent=`${state.records.length} sets · ${new Set(state.records.map(r=>r.date)).size} workout days · ${state.exercises.filter(e=>!e.archived).length} exercises · ${Object.keys(state.images).length} of your own photos`;
  $('lastBackup').textContent=l?`Last backup: ${new Date(l).toLocaleString('en-US')}`:'No backup exported yet.';
  const p=navigator.storage&&navigator.storage.persisted?await navigator.storage.persisted():false;
  $('persist').textContent=p?'Protected storage: ON. The browser will not clear your data to free space.':'Protected storage: not granted yet. Install the app, then tap the button. Keep regular backups.';
  $('askPersist').hidden=p;
}
async function askPersist(){try{if(navigator.storage&&navigator.storage.persist&&!await navigator.storage.persisted())await navigator.storage.persist()}catch{}}
async function exportBackup(){
  download(`replog-backup-${today()}.json`,JSON.stringify(makeBackup()),'application/json');
  await save([['meta','put',new Date().toISOString(),'lastBackup']],'Backup downloaded. Check your Downloads folder.');
  if(current()==='backup')renderBackup();
}
async function importBackup(ev){
  const file=ev.target.files[0];ev.target.value='';if(!file)return;
  let d;try{d=parseBackup(await file.text())}catch(e){return alert(e.message)}
  const dates=d.records.map(r=>r.date).sort();
  if(!confirm(`Restore "${file.name}"?\n\nBackup: ${d.records.length} sets, ${d.exercises.length} exercises${dates.length?`, ${dates[0]} to ${dates[dates.length-1]}`:''}.\nOn this phone now: ${state.records.length} sets.\n\nEverything on this phone will be REPLACED, not merged. Anything not in the backup is lost. To keep it, tap Cancel and export a backup first.`))return;
  if(await save(replaceOps(d,{restored:new Date().toISOString(),v6merged:true}),'Backup restored ✓')){ui.exercise='';renderBackup()}
}

/* Events */
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.tab)show(d.tab==='home'&&current()==='home'?'home':d.tab);
  else if(d.group!==undefined){ui.groups=ui.groups.includes(d.group)?ui.groups.filter(g=>g!==d.group):GROUPS.filter(g=>g===d.group||ui.groups.includes(g));remember();renderHome()}
  else if(d.ex!==undefined){ui.exercise=d.ex;show('detail')}
  else if(d.delete!==undefined)deleteSet(d.delete);
  else if(d.day){show('history');renderHistory(d.day)}
  else if(d.edit!==undefined)openSheet(d.edit);
  else if(d.restore!==undefined)save([['exercises','put',{...exercise(d.restore),archived:false}]],'Exercise restored ✓').then(ok=>ok&&renderLibrary());
  else if(d.step){const i=b.parentElement.querySelector('input'),k=i.name,s=k==='weight'?2.5:k==='duration'?5:k==='speed'||k==='incline'?.5:k==='distance'?.1:1;
    let v=Math.round(((Number(i.value.replace(',','.'))||0)+s*d.step)*100)/100;i.value=Math.max(k==='sets'?1:0,v)}
  else if(d.v){const v=JSON.parse(d.v);for(const [k,x] of Object.entries(v)){const i=$('log').elements[k];if(i&&x!=null)i.value=x}document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c===b))}
  else if(d.report)report(d.report);
  else if(d.back!==undefined)history.back();
  else if(d.add!==undefined)openSheet();
});

async function start(){
  try{const p=JSON.parse(localStorage.getItem('replog.ui'));if(p){ui.groups=p.groups.filter(g=>GROUPS.includes(g));if(p.day===today()){ui.date=p.date;ui.auto=p.auto}}}catch{}
  try{await initData()}catch(e){
    console.error(e);
    $('fatal').hidden=false;$('fatalText').textContent=`RepLog could not open your data: ${e.message||e.name}. Nothing has been changed or deleted.`;
    let raw=null;try{raw=localStorage.getItem(LEGACY_KEY)}catch{}
    $('rescue').hidden=!raw;$('rescue').onclick=()=>download('replog-old-data.json',raw,'application/json');
    return;
  }
  $('date').onchange=()=>{ui.date=$('date').value||today();ui.auto=ui.date===today();remember()};
  $('go').onclick=()=>show('list');
  $('historyBtn').onclick=()=>show('history');$('allHistory').onclick=()=>show('history');$('dataLink').onclick=()=>show('backup');
  $('install').onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('install').hidden=true};$('reminder').onclick=()=>show('backup');
  $('log').onsubmit=saveSet;$('exForm').onsubmit=saveExercise;$('exDelete').onclick=deleteExercise;$('exClose').onclick=()=>$('sheet').hidden=true;
  $('editThis').onclick=()=>openSheet(ui.exercise);
  $('exPhoto').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;try{photo=await compress(f);$('preview').src=photo;$('preview').hidden=false}catch{toast('Could not read that image.',true)}};
  $('search').oninput=renderLibrary;$('month').onchange=renderReports;
  $('export').onclick=exportBackup;$('import').onchange=importBackup;
  $('askPersist').onclick=async()=>{await askPersist();renderBackup()};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ui.auto&&ui.date!==today()){ui.date=today();if(current()!=='history')render(current())}});
  history.replaceState('home','');show('home',false);document.body.classList.add('ready');askPersist();
}
start();

/* Offline + safe updates: a new version waits until you tap Update. */
if('serviceWorker' in navigator){
  const offer=w=>{$('update').hidden=false;$('update').onclick=()=>w.postMessage('update')};
  let had=!!navigator.serviceWorker.controller,reloading=false;
  navigator.serviceWorker.register('./sw.js').then(reg=>{
    if(reg.waiting&&had)offer(reg.waiting);
    reg.onupdatefound=()=>{const w=reg.installing;w.onstatechange=()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)}};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})});
  }).catch(e=>console.warn('Offline mode unavailable',e));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloading){reloading=true;location.reload()}had=true});
}
