/* Filament Manager – synchronisatie met Firebase
   ------------------------------------------------------------
   Werking: elk toestel bewaart naast de huidige gegevens ook de "basis":
   de toestand waarover toestel en cloud het laatst eens waren.
   Verschilt de huidige toestand van de basis, dan moet er iets verstuurd worden.
   Wijzigingen worden per spoel, refill, filament, ... samengevoegd, zodat twee
   toestellen elkaars werk niet overschrijven en offline werk nooit verloren gaat. */

const BASE_KEY='filament_manager_v12_sync_base';
const RESCUE_KEY='filament_manager_v12_voor_overgang';
const FIREBASE_ALLOWED_UID='EOsNru7BilUx9GguaBk0QxxY9oo1';
const FIREBASE_CONFIG={
  apiKey:'AIzaSyD1tdycD-rLDVFQZSReIK4QgHN-m1JGNjA',
  authDomain:'filamentsynctest.firebaseapp.com',
  databaseURL:'https://filamentsynctest-default-rtdb.europe-west1.firebasedatabase.app',
  projectId:'filamentsynctest',
  storageBucket:'filamentsynctest.firebasestorage.app',
  messagingSenderId:'672569696347',
  appId:'1:672569696347:web:247fb11fd3d2f663f31f7e'
};
const SYNC_LISTS=['catalog','spools','refills','orders','history','rollUsage','manualOrderList'];

/* ---------- vergelijken en samenvoegen (zonder netwerk) ---------- */
function stableStringify(v){
  if(v===undefined)return 'null';
  if(v===null||typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(stableStringify).join(',')+']';
  return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stableStringify(v[k])).join(',')+'}';
}
// Firebase bewaart geen lege lijsten of lege objecten; die tellen dus niet als verschil.
function stripEmpty(v){
  if(v===null||v===undefined)return undefined;
  if(Array.isArray(v)){const a=v.map(stripEmpty).filter(x=>x!==undefined);return a.length?a:undefined}
  if(typeof v==='object'){
    const o={};
    for(const k of Object.keys(v)){const x=stripEmpty(v[k]);if(x!==undefined)o[k]=x}
    return Object.keys(o).length?o:undefined;
  }
  return v;
}
function canon(s){const c={...s};delete c.appVersion;return stableStringify(stripEmpty(c)??{})}
const same=(a,b)=>stableStringify(a)===stableStringify(b);
const itemKey=x=>x&&x.id?String(x.id):stableStringify(x);
const isPlain=v=>v&&typeof v==='object'&&!Array.isArray(v);

// Bij een echt conflict (zelfde veld op twee toestellen gewijzigd) wint 'local'.
function merge3Value(b,l,r){
  if(same(l,b))return r;
  if(same(r,b)||same(l,r))return l;
  if(isPlain(l)&&isPlain(r)){
    const o={},bb=isPlain(b)?b:{};
    for(const k of new Set([...Object.keys(r),...Object.keys(l)])){
      const v=merge3Value(bb[k],l[k],r[k]);
      if(v!==undefined)o[k]=v;
    }
    return o;
  }
  return l;
}
function merge3List(base,local,remote){
  const B=new Map((base||[]).map(x=>[itemKey(x),x])),L=new Map((local||[]).map(x=>[itemKey(x),x])),R=new Map((remote||[]).map(x=>[itemKey(x),x]));
  const out=[];
  for(const [k,r] of R){
    if(L.has(k))out.push(merge3Value(B.get(k),L.get(k),r));
    else if(!B.has(k))out.push(r);          // elders toegevoegd
  }                                          // anders: hier verwijderd
  for(const [k,l] of L)if(!R.has(k)&&!B.has(k))out.push(l); // hier toegevoegd
  return out;
}
function merge3Set(base,local,remote){
  const b=new Set(base||[]),l=new Set(local||[]),r=new Set(remote||[]);
  return [...new Set([...r,...l])].filter(x=>l.has(x)&&r.has(x)||!b.has(x));
}
function merge3(base,local,remote){
  const b=base||{libraries:{}},out={...remote};
  for(const k of new Set([...Object.keys(remote),...Object.keys(local)])){
    if(k==='libraries'||k==='appVersion')continue;
    if(SYNC_LISTS.includes(k))out[k]=merge3List(b[k],local[k],remote[k]);
    else out[k]=merge3Value(b[k],local[k],remote[k]);
  }
  for(const k of ['history','rollUsage'])if(out[k])out[k]=out[k].map((x,i)=>[x,i]).sort((a,c)=>String(a[0].date||'').localeCompare(String(c[0].date||''))||a[1]-c[1]).map(x=>x[0]);
  const bl=b.libraries||{},ll=local.libraries||{},rl=remote.libraries||{};
  out.libraries={};
  for(const k of ['categories','colors','brands','suppliers'])out.libraries[k]=merge3Set(bl[k],ll[k],rl[k]);
  out.libraries.types={};
  for(const c of new Set([...Object.keys(rl.types||{}),...Object.keys(ll.types||{})]))
    out.libraries.types[c]=merge3Set(bl.types?.[c],ll.types?.[c],rl.types?.[c]);
  // Een filament dat elders verwijderd werd maar hier nog gebruikt wordt, blijft bestaan.
  const have=new Set((out.catalog||[]).map(f=>f.id));
  for(const x of [...(out.spools||[]),...(out.refills||[]),...(out.orders||[]).filter(o=>o.status!=='Geleverd')]){
    if(have.has(x.filamentId))continue;
    const f=[local,remote,b].flatMap(s=>s.catalog||[]).find(f=>f.id===x.filamentId);
    if(f){out.catalog.push(f);have.add(f.id)}
  }
  out.appVersion=APP_VERSION;
  return out;
}
// Firebase verbiedt . # $ / [ ] in namen, bijvoorbeeld bij een categorie als "PA/Nylon".
const encodeKey=k=>k.replace(/[.#$/[\]]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
const decodeKey=k=>k.replace(/%(2E|23|24|2F|5B|5D)/g,(m,h)=>String.fromCharCode(parseInt(h,16)));
function mapTypeKeys(s,fn){
  const t=s?.libraries?.types;
  if(!t)return s;
  return {...s,libraries:{...s.libraries,types:Object.fromEntries(Object.entries(t).map(([k,v])=>[fn(k),v]))}};
}
const toCloud=s=>JSON.parse(JSON.stringify(mapTypeKeys({...s,appVersion:APP_VERSION},encodeKey)));
const fromCloud=raw=>normalizeBackupData(mapTypeKeys(raw,decodeKey));
function duplicateNumbers(){
  const seen=new Set(),dup=new Set();
  for(const x of [...state.spools,...state.refills]){const n=String(x.number||'').toUpperCase();seen.has(n)?dup.add(n):seen.add(n)}
  return [...dup];
}

/* ---------- toestand van de synchronisatie ---------- */
const firebaseSync={modules:null,auth:null,db:null,ref:null,user:null,ready:false,connected:false,writing:false,timer:null,retry:null,stops:[],base:null,sent:null};
function loadBase(){try{const s=localStorage.getItem(BASE_KEY);return s?JSON.parse(s):null}catch{return null}}
function storeBase(s){firebaseSync.base=structuredClone(s);try{localStorage.setItem(BASE_KEY,JSON.stringify(s))}catch(e){console.warn('Basis niet bewaard',e)}}
function hasPendingChanges(){return !firebaseSync.base||canon(state)!==canon(firebaseSync.base)}
function hasMeaningfulState(s=state){return SYNC_LISTS.some(k=>Array.isArray(s?.[k])&&s[k].length)}

function setFirebaseStatus(text,kind='idle',short=text){
  const el=$('firebaseSyncStatus');if(el)el.textContent=text;
  document.querySelectorAll('.sync-chip').forEach(c=>{c.dataset.kind=kind;c.querySelector('.sync-text').textContent=short;c.title=text});
}
function showSyncState(){
  if(!firebaseSync.user)return;
  const pending=hasPendingChanges();
  if(!firebaseSync.connected)return setFirebaseStatus(pending?'Geen verbinding. Je wijzigingen staan veilig op dit toestel en worden verstuurd zodra er weer internet is.':'Geen verbinding. Je ziet de laatst ontvangen gegevens.','offline',pending?'Offline, nog te versturen':'Offline');
  if(!firebaseSync.ready)return setFirebaseStatus('Gegevens laden uit Firebase…','busy','Laden…');
  if(pending)return setFirebaseStatus('Wijzigingen versturen…','busy','Versturen…');
  const dup=duplicateNumbers();
  if(dup.length)return setFirebaseStatus(`Gesynchroniseerd, maar deze nummers komen dubbel voor: ${dup.join(', ')}. Geef één van beide een ander nummer.`,'error','Dubbel nummer');
  setFirebaseStatus('Alles is gesynchroniseerd.','ok','Gesynchroniseerd');
}

/* ---------- ontvangen ---------- */
function receiveCloud(raw){
  const remote=fromCloud(raw);
  let next;
  const sent=firebaseSync.sent;
  if(sent&&canon(remote)===canon(sent.result)){
    // Eigen verzending komt terug: vergelijk met wat we toen verstuurden.
    next=merge3(sent.local,state,remote);
    firebaseSync.sent=null;
  }else if(firebaseSync.base){
    next=merge3(firebaseSync.base,state,remote);
  }else{
    // Eerste keer met versie 12: bewaar altijd een kopie van wat er op dit toestel stond.
    try{if(!localStorage.getItem(RESCUE_KEY)&&hasMeaningfulState())localStorage.setItem(RESCUE_KEY,JSON.stringify(state))}catch{}
    next=isSyncDirty()&&hasMeaningfulState()?merge3(null,state,remote):remote;
  }
  const changed=canon(next)!==canon(state);
  state=next;state.appVersion=APP_VERSION;
  persistLocalState();
  storeBase(remote);
  if(!hasPendingChanges())clearSyncDirty();
  if(changed)renderAll();
}

/* ---------- versturen ---------- */
function queueFirebaseWrite(delay=250){
  showSyncState();
  clearTimeout(firebaseSync.timer);
  firebaseSync.timer=setTimeout(pushChanges,delay);
}
async function pushChanges(){
  const s=firebaseSync;
  if(!s.ready||!s.connected||s.writing)return;
  if(!hasPendingChanges())return showSyncState();
  s.writing=true;showSyncState();
  const ref=s.ref;
  let failed=false;
  try{
    // Een transactie leest eerst de nieuwste cloudgegevens en wordt herhaald als een ander toestel net iets wijzigde.
    const res=await s.modules.runTransaction(ref,current=>{
      const local=structuredClone(state);
      const result=current===null?local:merge3(s.base,local,fromCloud(current));
      s.sent={local,result:normalizeBackupData(structuredClone(result))};
      return toCloud(result);
    },{applyLocally:false});
    if(ref===s.ref&&res.committed&&s.sent)receiveCloud(res.snapshot.val());
  }catch(e){
    failed=true;s.sent=null;
    console.warn('Verzenden mislukt',e);
  }finally{s.writing=false}
  if(ref!==s.ref)return;
  if(failed&&s.connected){
    setFirebaseStatus('Versturen is niet gelukt. De app probeert het zo opnieuw; je wijzigingen staan veilig op dit toestel.','error','Niet verstuurd');
    clearTimeout(s.retry);s.retry=setTimeout(pushChanges,8000);
  }else if(!failed&&hasPendingChanges())queueFirebaseWrite(50);
  else showSyncState();
}
async function overwriteCloud(){
  const s=firebaseSync;
  if(!s.ready||!s.connected)return alert('Dit kan alleen met een werkende verbinding met Firebase.');
  if(!confirm('Alles in de cloud vervangen door de gegevens op dit toestel?\n\nWijzigingen van andere toestellen die hier niet staan, gaan verloren.'))return;
  const local=structuredClone(state);
  setFirebaseStatus('Cloud vervangen…','busy');
  try{storeBase(local);await s.modules.set(s.ref,toCloud(local));showSyncState();showAppToast('De cloud is vervangen door de gegevens op dit toestel.')}
  catch(e){console.error(e);setFirebaseStatus('De cloud vervangen is niet gelukt.','error')}
}

/* ---------- verbinding en aanmelden ---------- */
function stopFirebaseListeners(){
  const s=firebaseSync;s.stops.forEach(f=>f());s.stops=[];clearTimeout(s.timer);clearTimeout(s.retry);s.ready=false;s.connected=false;s.ref=null;s.sent=null;
}
function startFirebaseDataListener(user){
  const s=firebaseSync,{ref,onValue}=s.modules;
  stopFirebaseListeners();
  s.base=loadBase();
  s.ref=ref(s.db,`users/${user.uid}/filamentManager/state`);
  showSyncState();
  s.stops.push(onValue(ref(s.db,'.info/connected'),snap=>{
    s.connected=snap.val()===true;showSyncState();
    if(s.connected&&s.ready)queueFirebaseWrite(50);
  }));
  s.stops.push(onValue(s.ref,snap=>{
    const raw=snap.val();
    try{
      if(raw!==null)receiveCloud(raw);
      else if(hasMeaningfulState())s.base=null;   // lege cloud: opnieuw vullen vanaf dit toestel
      else storeBase(state);                    // niets hier, niets daar
      s.ready=true;
      queueFirebaseWrite(50);
    }catch(e){
      console.error(e);
      setFirebaseStatus('De gegevens uit Firebase konden niet gelezen worden. Er is niets gewijzigd op dit toestel.','error','Fout in cloudgegevens');
    }
  },e=>{s.ready=false;setFirebaseStatus(`Firebase weigert de toegang (${e.code||'fout'}). De gegevens op dit toestel blijven bruikbaar.`,'error','Geen toegang')}));
}
function setFirebaseUserUI(user){
  $('firebaseLoginBox').classList.toggle('hidden',!!user);
  $('firebaseUserBox').classList.toggle('hidden',!user);
  $('firebaseUserText').textContent=user?.email?`Aangemeld als ${user.email}`:'';
}
async function initFirebaseSync(){
  setFirebaseStatus('Synchronisatie starten…','busy','Starten…');
  let m;
  try{m=await import('./vendor/firebase.js?v=12.4.4')}
  catch(e){console.error(e);return setFirebaseStatus('De synchronisatie kon niet starten. Alles wordt op dit toestel bewaard. Herlaad de app om opnieuw te proberen.','error','Niet gestart')}
  const app=m.initializeApp(FIREBASE_CONFIG),auth=m.getAuth(app);
  Object.assign(firebaseSync,{modules:m,auth,db:m.getDatabase(app)});
  m.setPersistence(auth,m.browserLocalPersistence).catch(()=>{});
  m.onAuthStateChanged(auth,async user=>{
    stopFirebaseListeners();
    firebaseSync.user=user||null;
    setFirebaseUserUI(user);
    if(!user)return setFirebaseStatus('Niet aangemeld. Gegevens worden alleen op dit toestel bewaard.','idle','Niet aangemeld');
    if(user.uid!==FIREBASE_ALLOWED_UID){await m.signOut(auth);return setFirebaseStatus('Dit account heeft geen toegang tot deze app.','error','Geen toegang')}
    startFirebaseDataListener(user);
  });
  $('firebaseLoginForm').onsubmit=async e=>{
    e.preventDefault();
    const btn=$('firebaseLoginBtn'),pw=$('firebasePassword');
    btn.disabled=true;setFirebaseStatus('Aanmelden…','busy');
    try{await m.signInWithEmailAndPassword(auth,$('firebaseEmail').value.trim(),pw.value);pw.value=''}
    catch(err){setFirebaseStatus(err.code==='auth/network-request-failed'?'Aanmelden lukt niet zonder internet.':'Aanmelden is niet gelukt. Controleer je e-mailadres en wachtwoord.','error','Niet aangemeld')}
    finally{btn.disabled=false}
  };
  $('firebaseLogoutBtn').onclick=()=>{
    if(hasPendingChanges()&&!confirm('Er zijn nog wijzigingen die niet verstuurd zijn. Ze blijven op dit toestel staan. Toch afmelden?'))return;
    m.signOut(auth);
  };
  $('firebasePushLocalBtn').onclick=overwriteCloud;
}
