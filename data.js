'use strict';
// Data layer: IndexedDB storage, migration from v4, backup validation.
const DB_NAME='replog', DB_VERSION=1, LEGACY_KEY='replog.v2';
const GROUPS=['UPPER','LOWER','CHEST & BACK','ARMS & SHOULDERS','CORE','CARDIO'];
const STORES=['records','exercises','images','meta'];
const DATA_IMAGE=/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
let idb=null;
const state={records:[],exercises:[],images:{},meta:{}};
// Accepts old relative or absolute photo addresses and corrects mismatched ones.
function fixAsset(v){const m=/assets\/exercises\/[\w.-]+$/.exec(String(v||''));if(!m)return '';const a='./'+m[0];return a in REMAP?REMAP[a]:a}

function openDb(){return new Promise((ok,no)=>{
  const q=indexedDB.open(DB_NAME,DB_VERSION);
  q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('records',{keyPath:'id'});d.createObjectStore('exercises',{keyPath:'name'});d.createObjectStore('images');d.createObjectStore('meta')};
  q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();ok(q.result)};
  q.onerror=()=>no(q.error);q.onblocked=()=>no(Error('Close other RepLog windows and reopen.'));
})}

// One atomic transaction. ops: [store,'put'|'delete'|'clear',value,key]
function write(ops){return new Promise((ok,no)=>{
  const t=idb.transaction(STORES,'readwrite');
  t.oncomplete=()=>ok();t.onabort=()=>no(t.error||Error('Write failed'));
  try{for(const [s,op,v,k] of ops){const st=t.objectStore(s);
    if(op==='clear')st.clear();else if(op==='delete')st.delete(v);else if(k===undefined)st.put(v);else st.put(v,k)}}
  catch(e){t.abort();no(e)}
})}

function readAll(){return new Promise((ok,no)=>{
  const t=idb.transaction(STORES,'readonly'),out={images:{},meta:{}};
  t.objectStore('records').getAll().onsuccess=e=>out.records=e.target.result;
  t.objectStore('exercises').getAll().onsuccess=e=>out.exercises=e.target.result;
  for(const s of ['images','meta'])t.objectStore(s).openCursor().onsuccess=e=>{const c=e.target.result;if(c){out[s][c.key]=c.value;c.continue()}};
  t.oncomplete=()=>ok(out);t.onabort=()=>no(t.error);
})}

const typeFor=groups=>groups.includes('CARDIO')?'cardio':groups.includes('CORE')?'core':'strength';

// Turn v4 data ({records,custom,renames,exerciseImages}) into the v5 shape.
function fromLegacy(data){
  const fixed={'Calf Raises':'Horizontal Calf Raise','Seated Row':'Wide Grip Row'};
  const renames=Object.entries(data.renames||{});
  const rename=n=>{n=fixed[n]||n;for(const [a,b] of renames)if(n===a)n=b;return n};
  const records=data.records.map(r=>({...r,exercise:rename(r.exercise)}));
  const ex=new Map();
  const add=(name,group,asset)=>{let e=ex.get(name);if(!e){e={name,groups:[],archived:false,asset:''};ex.set(name,e)}
    if(group&&!e.groups.includes(group))e.groups.push(group);if(asset)e.asset=asset;return e};
  for(const g of GROUPS){for(const n of DEFAULT_CATALOG[g])add(rename(n),g,EXERCISE_IMAGES[n]||EXERCISE_IMAGES[rename(n)]);
    for(const n of (data.custom||{})[g]||[])add(rename(n),g)}
  for(const n of Object.keys(data.hiddenExercises||{})){const e=ex.get(rename(n));if(e)e.archived=true}
  // Anything only found in history stays restorable, but hidden.
  for(const r of records)if(!ex.has(r.exercise)){const g=GROUPS.filter(x=>String(r.session).split(' + ').includes(x));add(r.exercise,g[0]||'UPPER').archived=true}
  const images={};
  for(const [n,v] of Object.entries(data.exerciseImages||{})){const e=ex.get(rename(n));if(!e)continue;
    if(DATA_IMAGE.test(v))images[e.name]=v;else if(fixAsset(v))e.asset=fixAsset(v)}
  const exercises=[...ex.values()].map(e=>({...e,type:typeFor(e.groups)}));
  return {records,exercises,images};
}

function replaceOps(d,meta){
  return [['records','clear'],['exercises','clear'],['images','clear'],
    ...d.records.map(r=>['records','put',r]),...d.exercises.map(e=>['exercises','put',e]),
    ...Object.entries(d.images).map(([k,v])=>['images','put',v,k]),
    ...Object.entries(meta).map(([k,v])=>['meta','put',v,k])];
}

// First run of v5. The old localStorage copy is left untouched as a fallback.
async function migrate(){
  const raw=localStorage.getItem(LEGACY_KEY);
  let data={records:[]},source='new';
  if(raw){
    data=JSON.parse(raw);source='v4';
    if(!data||!Array.isArray(data.records))throw Error('The old RepLog data could not be read.');
  }
  const d=fromLegacy(data),seen=new Set();
  d.records=d.records.map((r,i)=>{let id=String(r.id||'legacy-'+i);while(seen.has(id))id+='-'+i;seen.add(id);return {...r,id}});
  await write(replaceOps(d,{migrated:{from:source,at:new Date().toISOString(),records:d.records.length},v6merged:true}));
}

async function initData(){
  idb=await openDb();
  let all=await readAll();
  if(!all.meta.migrated){await migrate();all=await readAll()}
  Object.assign(state,all);
  if(!state.meta.v6merged)await mergeV6();
  await syncSourceCatalog();
  const wrong=state.exercises.filter(e=>e.asset&&fixAsset(e.asset)!==e.asset);
  if(wrong.length){await write(wrong.map(e=>['exercises','put',{...e,asset:fixAsset(e.asset)}]));await reload()}
}
// v6 saved to localStorage only. Once, bring over what was logged there after v5 last imported.
async function mergeV6(){
  let data=null;try{data=JSON.parse(localStorage.getItem(LEGACY_KEY))}catch{}
  const ops=[['meta','put',true,'v6merged']];
  if(data&&Array.isArray(data.records)){
    const d=fromLegacy(data),have=new Set(state.records.map(r=>r.id)),names=new Set(state.exercises.map(e=>e.name));
    for(const r of d.records)if(r.id&&!have.has(r.id)&&r.created>state.meta.migrated.at)ops.push(['records','put',r]);
    for(const e of d.exercises)if(!names.has(e.name))ops.push(['exercises','put',e]);
    for(const [n,v] of Object.entries(d.images))if(!state.images[n])ops.push(['images','put',v,n]);
  }
  await write(ops);await reload();
}
// Apply the bundled exercise catalog once per source release. Existing workout
// records and user-uploaded photos remain untouched. Catalog metadata/photos
// are refreshed to match the checked-in source snapshot.
async function syncSourceCatalog(){
  const marker='sourceCatalog20261230';
  if(state.meta[marker])return;
  const ops=[];
  for(const src of SOURCE_EXERCISES){
    const current=state.exercises.find(e=>e.name===src.name);
    ops.push(['exercises','put',{...src,groups:[...src.groups]}]);
    if(src.asset && state.images[src.name]) ops.push(['images','delete',src.name]);
  }
  ops.push(['meta','put',true,marker]);
  await write(ops); await reload();
}

async function reload(){Object.assign(state,await readAll())}

function makeBackup(){return {app:'RepLog',format:2,exportedAt:new Date().toISOString(),records:state.records,exercises:state.exercises,images:state.images}}

// Returns clean data or throws. Accepts v5 backups and v4 "replog-backup.json".
function parseBackup(text){
  let x;try{x=JSON.parse(text)}catch{throw Error('This is not a valid JSON file (it may be incomplete).')}
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  if(!obj(x)||!Array.isArray(x.records))throw Error('This is not a RepLog backup.');
  if(x.format!==undefined&&x.format!==2)throw Error('This backup was made by a newer RepLog. Update the app first.');
  const ids=new Set();
  x.records.forEach((r,i)=>{const bad=m=>{throw Error(`Record ${i+1}: ${m}. Nothing was imported.`)};
    if(!obj(r))bad('not a record');
    if(typeof r.id!=='string'||!r.id||ids.has(r.id))bad('missing or duplicate ID');ids.add(r.id);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date))bad('bad date');
    if(typeof r.exercise!=='string'||!r.exercise)bad('missing exercise name');
    for(const k of ['weight','reps','duration','speed','incline','distance','resistance'])if(r[k]!=null&&!Number.isFinite(r[k]))bad(`bad ${k}`);
    for(const k of ['unit','session','note','superset','created','distanceUnit'])if(r[k]!=null&&typeof r[k]!=='string')bad(`bad ${k}`)});
  const records=x.records.map(r=>({...r,created:r.created||r.date+'T00:00:00Z',session:r.session||''}));
  if(x.format!==2)return fromLegacy({...x,records});
  if(!Array.isArray(x.exercises)||!obj(x.images))throw Error('The backup is missing its exercise list or images.');
  const names=new Set();
  const exercises=x.exercises.map(e=>{
    if(!obj(e)||typeof e.name!=='string'||!e.name||names.has(e.name)||!Array.isArray(e.groups))throw Error('The exercise list is damaged. Nothing was imported.');
    names.add(e.name);const groups=e.groups.filter(g=>GROUPS.includes(g));
    return {name:e.name,groups,archived:!!e.archived,asset:fixAsset(e.asset),type:['strength','core','cardio'].includes(e.type)?e.type:typeFor(groups)}});
  for(const v of Object.values(x.images))if(!DATA_IMAGE.test(v))throw Error('An image in the backup is damaged. Nothing was imported.');
  return {records,exercises,images:x.images};
}
