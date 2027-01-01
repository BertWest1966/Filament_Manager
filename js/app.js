/* Filament Manager 12 – gegevens, schermen en handelingen.
   Synchronisatie staat in sync.js, het opstarten in start.js. */
const APP_VERSION='12.9.0';
const KEY='filament_manager_v10_0'; // bewust ongewijzigd: bestaande gegevens blijven zichtbaar
const SOURCE_KEYS=['filament_manager_firebase_test_v9_0_1','filament_manager_v7_1'];
const SYNC_DIRTY_KEY='filament_manager_v10_0_dirty_v1';
const LEVELS=[100,80,60,40,20,0]; // oudere waarden zoals 75% blijven staan tot je ze wijzigt
const DEFAULTS={categories:['PLA','PETG','TPU','ABS','ASA','Andere'],types:{PLA:['Basic','Matte'],PETG:['Basic'],TPU:['95A'],ABS:['Basic'],ASA:['Basic'],Andere:[]},colors:[],brands:['Bambu Lab'],suppliers:['Bambu Lab']};
let state=load();
if(!Array.isArray(state.rollUsage))state.rollUsage=[];
state.appVersion=APP_VERSION;
let currentView='dashboard',previousView='dashboard',detailId=null,editFilamentId=null,editSpoolId=null,editRefillId=null,activeLibraryKind='categories',editingLibraryValue=null;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const clone=x=>JSON.parse(JSON.stringify(x));
const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
const num=n=>Number(n).toLocaleString('nl-BE',{maximumFractionDigits:2});
const when=d=>new Date(d).toLocaleString('nl-BE',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const icon=n=>`<svg class="icon" aria-hidden="true"><use href="#i-${n}"/></svg>`;
function uid(){return crypto.randomUUID?crypto.randomUUID():Date.now()+'_'+Math.random()}
function fresh(){return{appVersion:APP_VERSION,catalog:[],spools:[],refills:[],orders:[],history:[],rollUsage:[],manualOrderList:[],libraries:structuredClone(DEFAULTS)}}
function load(){
  try{
    const own=localStorage.getItem(KEY);
    if(own)return {...fresh(),...JSON.parse(own)};
    // Eerste start van versie 11.0: maak een kopie van de bestaande lokale gegevens.
    // Voor compatibiliteit wordt eerst een eerdere migratiekopie bekeken, daarna de 9.0.1-opslag.
    // De brongegevens zelf worden nooit overschreven.
    for(const sourceKey of SOURCE_KEYS){
      const source=localStorage.getItem(sourceKey);
      if(source){
        const copied={...fresh(),...JSON.parse(source),appVersion:APP_VERSION};
        localStorage.setItem(KEY,JSON.stringify(copied));
        return copied;
      }
    }
  }catch(error){console.warn('Lokale gegevens konden niet worden geladen.',error)}
  return fresh();
}
function persistLocalState(){localStorage.setItem(KEY,JSON.stringify(state))}
function markSyncDirty(){localStorage.setItem(SYNC_DIRTY_KEY,'1')}
function clearSyncDirty(){localStorage.removeItem(SYNC_DIRTY_KEY)}
function isSyncDirty(){return localStorage.getItem(SYNC_DIRTY_KEY)==='1'}
function save(){tidyOrderChoices();persistLocalState();markSyncDirty();renderAll();queueFirebaseWrite()}
// Voert een wijziging uit en biedt "Ongedaan maken" aan. Wat intussen van een ander toestel kwam, blijft behouden.
function withUndo(message,change){
  const before=clone(state);
  change();save();
  const after=clone(state);
  showAppToast(message,()=>{state=merge3(after,before,state);save()});
}
function pushUnique(arr,v){v=String(v||'').trim();if(v&&!arr.some(x=>x.toLowerCase()===v.toLowerCase()))arr.push(v)}
function filament(id){return state.catalog.find(f=>f.id===id)}
function label(f){return f?`${f.category} ${f.type}, ${f.color}`:'Onbekend filament'}
const searchText=f=>f?`${f.category} ${f.type} ${f.color} ${f.brand||''} ${f.supplier||''} ${f.supplierRef||''}`:'';
function matchesSearch(text,query){
  const terms=String(query||'').trim().toLocaleLowerCase('nl')
    .split(/[\s,;+&]+/).filter(term=>term && term!=='en' && term!=='and');
  const hay=String(text??'').toLocaleLowerCase('nl');
  return terms.every(term=>hay.includes(term));
}

function filamentColorCss(name){
  const n=String(name||'').toLowerCase().trim();
  // Tinten waarbij alle woorden moeten voorkomen, in willekeurige volgorde ("Grey Dark" = "Dark Grey").
  const shades=[['jade white','#fbfbf8'],['ivory','#f3eedb'],['pure white','#ffffff'],['charcoal','#2b2b2d'],['black walnut','#4f3f35'],['clay','#a4694a'],['cocoa','#6f5034'],['latte','#d3b7a7'],
    ['blue grey','#5b6579'],['blue gray','#5b6579'],['nardo','#747474'],['nando','#747474'],['ash','#9b9ea0'],['lava','#4d5054'],['titan','#6b6d70'],['dark grey','#545454'],['dark gray','#545454'],['light grey','#d1d3d5'],['light gray','#d1d3d5'],
    ['cobalt','#0056b8'],['kobalt','#39699e'],['marine','#0078bf'],['jeans','#5a7a9c'],['baby','#a9cfec'],['light blue','#7fb8e6'],['dark blue','#1e3a6e'],
    ['pine','#2c5a40'],['mistletoe','#3f8e43'],['bambu green','#00ae42'],['dark green','#4a5a37'],['mint','#9fd9c4'],['pumpkin','#ff8e16'],['mandarin','#f99963'],['sunflower','#fec600'],
    ['dark red','#8e2430'],['scarlet','#de4343'],['clear','#dfe8ec'],['transparent','#dfe8ec'],['nature','#ece5d3'],['natural','#ece5d3']];
  const words=n.split(/[^a-z]+/);
  const shade=shades.find(([k])=>k.split(' ').every(w=>words.includes(w)));
  if(shade)return shade[1];
  const rules=[
    [['jade white','ivory','cream','white','wit'],'#f4f1e8'],
    [['black','zwart'],'#111111'],
    [['gray','grey','grijs'],'#8b9198'],
    [['silver','zilver'],'#b8bec5'],
    [['red dark','dark red','bordeaux','burgundy'],'#7f1d1d'],
    [['scarlet','red','rood'],'#dc2626'],
    [['orange','oranje'],'#f97316'],
    [['yellow','geel'],'#facc15'],
    [['lime'],'#84cc16'],
    [['green','groen'],'#16a34a'],
    [['teal','turquoise'],'#0d9488'],
    [['cyan'],'#06b6d4'],
    [['marine blue','navy'],'#1e3a8a'],
    [['blue','blauw'],'#2563eb'],
    [['purple','paars','violet'],'#7c3aed'],
    [['magenta','fuchsia'],'#d946ef'],
    [['pink','roze'],'#ec4899'],
    [['brown','bruin'],'#92400e'],
    [['beige','tan','khaki'],'#c4a574'],
    [['gold','goud'],'#c99a20']
  ];
  for(const [keys,color] of rules) if(keys.some(k=>n.includes(k))) return color;
  return '#94a3b8';
}
const colorCss=f=>f?.hex||filamentColorCss(f?.color);
function colorDotHtml(f){return `<i class="dot" style="background:${esc(typeof f==='string'?filamentColorCss(f):colorCss(f))}"></i>`}
function filamentLabelHtml(f){return f?`${esc(f.category===f.type?f.type:`${f.category} ${f.type}`)} <span class="nowrap">${colorDotHtml(f)}${esc(f.color)}</span>`:'Onbekend filament'}
const byNumber=(a,b)=>String(a.number||'').localeCompare(String(b.number||''),'nl',{numeric:true});
const byFilament=(a,b)=>['category','type','color'].reduce((r,k)=>r||String(a?.[k]||'').localeCompare(String(b?.[k]||''),'nl'),0);
const CATEGORY_COLORS={PLA:'#2563eb',PETG:'#0b8457',TPU:'#7c3aed',ASA:'#d9570b',ABS:'#dc2626',PA:'#0f766e',NYLON:'#0f766e',PC:'#a21caf'};
const categoryColor=c=>CATEGORY_COLORS[String(c||'').trim().toUpperCase().split(/[\s/-]/)[0]]||'#64748b';
// Een spoel van opzij: de wikkeling wordt dunner naarmate er minder op zit.
function spoolSvg(f,level){
  const l=Math.max(0,Math.min(100,Number(level)||0)),r0=13,r=r0+l/100*22,mid=(r0+r)/2,w=r-r0;
  return `<svg class="spool" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" class="flange"/>${l?`<circle cx="50" cy="50" r="${mid+4}" fill="none" stroke-width="${w+1.6}" class="wind-edge"/><circle cx="50" cy="50" r="${mid+4}" fill="none" stroke="${esc(colorCss(f))}" stroke-width="${w}"/>${[.33,.66].map(k=>`<circle cx="50" cy="50" r="${r0+4+w*k}" class="wind-line"/>`).join('')}`:''}<circle cx="50" cy="50" r="15" class="hub"/><circle cx="50" cy="50" r="7" class="hole"/></svg>`;
}
const levelSelect=s=>`<select class="level-select" data-level-for="${esc(s.id)}" aria-label="Hoeveelheid op ${esc(s.number)}">${(LEVELS.includes(Number(s.level))?LEVELS:[Number(s.level)||0,...LEVELS]).map(v=>`<option value="${v}" ${Number(s.level)===v?'selected':''}>${v}%</option>`).join('')}</select>`;
const empty=(text)=>`<p class="empty">${text}</p>`;
const activeSpools=()=>state.spools.filter(s=>s.status!=='inactive');
function nextNumber(prefix,list){
  const all=list.map(x=>x.number);
  // Gebruikte refillnummers niet opnieuw uitdelen: anders wijst een oude sticker naar een nieuwe refill.
  if(prefix==='R')all.push(...(state.rollUsage||[]).map(u=>u.refillNumber));
  const nums=all.map(n=>Number(String(n||'').replace(/\D/g,''))).filter(Number.isFinite);
  return prefix+String((nums.length?Math.max(...nums):0)+1).padStart(4,'0');
}
function spoolStock(fid){return state.spools.filter(s=>s.status!=='inactive'&&s.filamentId===fid).reduce((a,s)=>a+Number(s.level||0),0)/100}
function refillCount(fid){return state.refills.filter(r=>r.filamentId===fid).length}
function normalizedFilamentIdentity(filamentId){
  const f=filament(filamentId);
  if(!f)return '';
  const norm=v=>String(v||'').trim().toLowerCase().replace(/\s+/g,' ');
  return [
    norm(f.category),
    norm(f.type),
    norm(f.color),
    norm(f.brand),
    norm(f.supplier),
    norm(f.supplierRef)
  ].join('|');
}
function confirmIfFilamentAlreadyOnSpool(filamentId,excludeSpoolId){
  const wanted=normalizedFilamentIdentity(filamentId);
  const others=activeSpools().filter(s=>wanted&&s.id!==excludeSpoolId&&Number(s.level)>0&&normalizedFilamentIdentity(s.filamentId)===wanted);
  if(!others.length)return true;
  return confirm(`${label(filament(filamentId))} zit ook al op ${others.map(s=>`${s.number} (${Number(s.level)}%)`).join(' en ')}.\n\nToch doorgaan?`);
}
function totalStock(fid){return spoolStock(fid)+refillCount(fid)}
function openOrdered(fid){return state.orders.filter(o=>o.status!=='Geleverd').reduce((a,o)=>a+(o.filamentId===fid?Math.max(0,o.quantity-o.received):0),0)}
/* orderHold: je bestelde bewust minder dan voorgesteld; dan niets meer voorstellen zolang die bestelling onderweg is.
   orderQty: je eigen aantal in de bestellijst, tot je bestelt of tot het filament van de lijst verdwijnt. */
// noOrder = eigen keuze: dit filament komt niet vanzelf op de bestellijst (zelf toevoegen kan wel).
function toOrder(f){if(f.unavailable||f.noOrder||f.orderHold&&openOrdered(f.id)>0)return 0;const total=totalStock(f.id);if(total>=Number(f.min))return 0;return Math.max(0,Math.ceil(Number(f.target)-total-openOrdered(f.id)))}
const listQty=f=>{const suggested=toOrder(f);return suggested&&Number(f.orderQty)>0?Number(f.orderQty):suggested};
function tidyOrderChoices(){
  state.catalog.forEach(f=>{
    if(f.orderHold&&!openOrdered(f.id))delete f.orderHold;
    if(!toOrder(f)){delete f.orderQty;delete f.orderForm}
  });
}
function log(message,filamentId=null){state.history.push({id:uid(),date:new Date().toISOString(),message,filamentId})}
function recordRollUsage(spool,source='100% ingesteld',refillNumber=''){
  if(!spool)return;
  if(!Array.isArray(state.rollUsage))state.rollUsage=[];
  const f=filament(spool.filamentId);
  if(!f)return;
  state.rollUsage.push({
    id:uid(),
    date:new Date().toISOString(),
    spoolId:spool.id,
    spoolNumber:spool.number,
    filamentId:f.id,
    category:f.category||'',
    type:f.type||'',
    color:f.color||'',
    brand:f.brand||'',
    source,
    refillNumber:refillNumber||''
  });
}
function usageCountBetween(start,end){
  return (state.rollUsage||[]).filter(x=>{
    const d=new Date(x.date);
    return !Number.isNaN(d.getTime()) && (!start||d>=start) && (!end||d<end);
  }).length;
}

/* ---------- navigatie ---------- */
const TITLES={dashboard:'Dashboard',spoelen:'Spoelen',refills:'Refills',scannen:'Wisselen',bestellijst:'Bestellijst',bestellingen:'Onderweg',voorraad:'Voorraad',statistiek:'Statistiek',logboek:'Logboek',catalogus:'Catalogus',bibliotheken:'Bibliotheek',meer:'Instellingen',detail:'Filament'};
function setView(view){
  if(view!=='scannen')swapReturnView='';
  currentView=view;
  if(view!=='detail')detailId=null;
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id===view));
  document.querySelectorAll('[data-view]').forEach(b=>{const on=b.dataset.view===view;b.classList.toggle('active',on);on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
  document.querySelector('.global-search').hidden=['spoelen','refills','voorraad'].includes(view);
  $('viewTitle').textContent=TITLES[view]||'';
  // Op een telefoon hoort een scherm uit "Meer" bij die knop onderaan.
  const bottom=document.querySelector('.bottom-nav');
  if(!bottom.querySelector('.active'))bottom.querySelector('[data-view="meer"]').classList.add('active');
  closeGlobalSearch();
  scrollTo(0,0);
}
const ACTIONS={
  'open-sync'(){setView('meer');$('firebaseSyncPanel').scrollIntoView({block:'center'})},
  'spool-card':id=>openSpoolCard(id),
  'edit-spool':id=>{$('spoolCardDialog').close();openSpool(id)},
  'edit-refill':id=>openRefill(id),
  'edit-filament':id=>openFilament(id),
  'open-filament':id=>{$('spoolCardDialog').close();openDetail(id)},
  'new-spool-for':id=>{openSpool();fillFilamentSelect($('sFilament'),id)},
  'set-level':(id,el)=>{$('spoolCardDialog').close();setSpoolLevel(id,el.dataset.level)},
  'link-refill':id=>startSwap(id),
  'spool-history':id=>{const s=state.spools.find(x=>x.id===id);$('spoolCardDialog').close();$('historySpool').value=s.number;$('logSearch').value='';setView('logboek');renderLog()},
  'print-one':(id,el)=>{const x=getStockItem(el.dataset.kind,id);if(x)openLabelPrintWindow([printableLabel({...x,kind:el.dataset.kind})])},
  'toggle-group':(id,el)=>toggleGroup(el.dataset.key),
  'clear-selection':(id,el)=>{selectedLabels[el.dataset.kind].clear();renderAll()},
  'print-selection':(id,el)=>printSelection(el.dataset.kind),
  'scan-level':()=>openScanDialog('level'),
  'scan-swap':()=>openScanDialog('swap'),
  'order':(id,el)=>openOrder(id,Number(el.dataset.qty),el.dataset.entry||null,el.dataset.form||null),
  'order-step':(id,el)=>stepOrder(id,Number(el.dataset.step),el.dataset.entry),
  'no-order':id=>withUndo(`${label(filament(id))} komt niet meer vanzelf op de bestellijst.`,()=>{filament(id).noOrder=true}),
  'allow-order':id=>withUndo(`${label(filament(id))} komt weer op de bestellijst als de voorraad te laag is.`,()=>{delete filament(id).noOrder}),
  'remove-manual':id=>withUndo('Van de bestellijst gehaald.',()=>{state.manualOrderList=state.manualOrderList.filter(x=>x.id!==id)}),
  'receive':id=>openReceive(id),
  'cancel-order':id=>cancelOrder(id),
  'delete-usage':id=>deleteRollUsage(id),
  'edit-library':(id,el)=>editLibrary(el.dataset.value,el.dataset.categoryName||undefined),
  'delete-library':(id,el)=>deleteLibrary(el.dataset.value,el.dataset.categoryName||undefined)
};
document.addEventListener('click',e=>{
  const viewBtn=e.target.closest('[data-view]');if(viewBtn)return setView(viewBtn.dataset.view);
  const closeBtn=e.target.closest('[data-close]');if(closeBtn)return $(closeBtn.dataset.close).close();
  const act=e.target.closest('[data-action]');if(act)return ACTIONS[act.dataset.action]?.(act.dataset.id,act);
  if(!e.target.closest('.global-search'))closeGlobalSearch();
});
// Tikken naast een venster sluit het, behalve bij formulieren waar je dan invoer zou verliezen.
$('spoolCardDialog').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close()});
document.addEventListener('change',e=>{
  const l=e.target.closest('[data-level-for]');
  if(l)setSpoolLevel(l.dataset.levelFor,l.value);
  const fs=e.target.closest('[data-form-for]');
  if(fs)return setOrderForm(fs.dataset.formFor,fs.value,fs.dataset.entry);
  const c=e.target.closest('.label-select');
  if(c){
    selectedLabels[c.dataset.kind][c.checked?'add':'delete'](c.dataset.id);renderSelectionBar(c.dataset.kind);
    const block=c.closest('.refill-block'),all=block?.querySelector('.group-select');
    if(all)all.checked=[...block.querySelectorAll('.label-select')].every(x=>x.checked);
  }
  const g=e.target.closest('.group-select');
  if(g){
    g.dataset.ids.split(' ').forEach(id=>selectedLabels.refill[g.checked?'add':'delete'](id));
    g.closest('.refill-block').querySelectorAll('.label-select').forEach(x=>x.checked=g.checked);
    renderSelectionBar('refill');
  }
});

/* ---------- filament ---------- */
function refreshDatalists(){
  categoryOptions.innerHTML=state.libraries.categories.map(v=>`<option value="${esc(v)}">`).join('');
  colorOptions.innerHTML=state.libraries.colors.map(v=>`<option value="${esc(v)}">`).join('');
  brandOptions.innerHTML=state.libraries.brands.map(v=>`<option value="${esc(v)}">`).join('');
  supplierOptions.innerHTML=state.libraries.suppliers.map(v=>`<option value="${esc(v)}">`).join('');
  const types=[];Object.values(state.libraries.types).forEach(a=>a.forEach(v=>pushUnique(types,v)));
  typeOptions.innerHTML=types.map(v=>`<option value="${esc(v)}">`).join('');
}
/* Filament kiezen in stappen: materiaal, type, kleur. De gekozen id staat in een verborgen veld;
   het blok .picker dat erop volgt toont de keuzes. */
const PICKER_STEPS=[['category','materiaal'],['type','type'],['color','kleur']];
const pickerPath=new WeakMap();
let pickerWaitingForNew=null;
const pickerMatches=path=>state.catalog.filter(f=>path.every((v,i)=>f[PICKER_STEPS[i][0]]===v));
function fillFilamentSelect(el,id=''){
  const f=filament(id);
  el.value=f?f.id:'';
  pickerPath.set(el,f?PICKER_STEPS.map(([k])=>f[k]):[]);
  if(!f)advancePicker(el);
  renderPicker(el);
}
// Is er maar één mogelijkheid, dan hoef je die niet zelf aan te tikken.
function advancePicker(el){
  const path=pickerPath.get(el);
  while(path.length<PICKER_STEPS.length){
    const options=new Set(pickerMatches(path).map(f=>f[PICKER_STEPS[path.length][0]]));
    if(options.size!==1)break;
    path.push([...options][0]);
  }
  const found=path.length===PICKER_STEPS.length?pickerMatches(path):[];
  el.value=found.length===1?found[0].id:'';
}
function renderPicker(el){
  const box=el.nextElementSibling,path=pickerPath.get(el),step=path.length,done=!!el.value,chosen=filament(el.value);
  const byName=(a,b)=>String(a).localeCompare(String(b),'nl',{numeric:true});
  const matches=pickerMatches(path);
  const crumbs=path.map((v,i)=>`<button type="button" data-pick-step="${i}" title="Ander${i===1||i===0?'':'e'} ${PICKER_STEPS[i][1]} kiezen">${i===2?colorDotHtml(chosen||matches[0]||v):''}${esc(v)}</button>`).join('');
  let body='';
  if(!done&&step<PICKER_STEPS.length){
    const [key,name]=PICKER_STEPS[step];
    const options=[...new Set(matches.map(f=>f[key]))].sort(byName);
    body=`<p>Kies ${name==='kleur'?'de kleur':`het ${name}`}</p><div class="picker-options">${options.map(v=>`<button type="button" data-pick="${esc(v)}">${key==='color'?colorDotHtml(matches.find(f=>f.color===v)):''}${esc(v)}</button>`).join('')}</div>`;
  }else if(!done){
    body=`<p>Er zijn er meer met deze naam. Welke bedoel je?</p><div class="picker-options">${matches.map(f=>`<button type="button" data-pick-id="${esc(f.id)}">${esc([f.brand,f.supplierRef&&`ref. ${f.supplierRef}`].filter(Boolean).join(', '))||'Zonder referentie'}</button>`).join('')}</div>`;
  }
  box.innerHTML=`<span class="picker-label">Filament</span>${crumbs?`<div class="picker-path">${crumbs}</div>`:''}${body}${done?'':'<button type="button" class="link" data-pick-new>Staat het er niet bij? Nieuw filament aanmaken</button>'}`;
}
document.addEventListener('click',e=>{
  const box=e.target.closest('.picker'),b=box&&e.target.closest('button');
  if(!b)return;
  const el=box.previousElementSibling,path=pickerPath.get(el);
  if('pickNew' in b.dataset){
    openFilament(null,{category:path[0],type:path[1]});
    pickerWaitingForNew=el;
    return;
  }
  if(b.dataset.pickStep!==undefined){path.length=Number(b.dataset.pickStep);el.value=''}
  else if(b.dataset.pickId)el.value=b.dataset.pickId;
  else{path.push(b.dataset.pick);advancePicker(el)}
  renderPicker(el);
  el.onchange?.();
  (box.querySelector('.picker-options button')||box.querySelector('.picker-path button:last-child'))?.focus({preventScroll:true});
});
function pickerIncomplete(el){
  if(el.value)return false;
  alert('Kies eerst het filament: materiaal, type en kleur.');
  return true;
}
function ensureOption(el,value){if(![...el.options].some(o=>o.value===String(value)))el.add(new Option(num(value),value));el.value=String(value)}
function toHex(css){return /^#[0-9a-f]{6}$/i.test(css)?css:'#94a3b8'}
let hexIsAuto=true;
function openFilament(id=null,start={}){
  pickerWaitingForNew=null;
  editFilamentId=id;const f=filament(id);
  filamentTitle.textContent=f?'Filament wijzigen':'Nieuw filament';
  fCategory.value=f?.category||start.category||'PLA';fType.value=f?.type||start.type||'';fColor.value=f?.color||'';fBrand.value=f?.brand||'Bambu Lab';fSupplier.value=f?.supplier||'Bambu Lab';
  ensureOption(fMinimum,f?.min??1);ensureOption(fTarget,f?.target??2);fSupplierRef.value=f?.supplierRef||'';
  hexIsAuto=!f?.hex;fHex.value=toHex(colorCss(f||{color:''}));
  fUnavailable.checked=!!f?.unavailable;fNoOrder.checked=!!f?.noOrder;
  deleteFilamentBtn.hidden=!f;
  filamentDialog.showModal();
}
fHex.oninput=()=>{hexIsAuto=false};
const autoHex=()=>{if(hexIsAuto)fHex.value=toHex(filamentColorCss(fColor.value))};
fColor.oninput=autoHex;
fHexAuto.onclick=()=>{hexIsAuto=true;autoHex()};
newFilamentBtn.onclick=()=>openFilament();
filamentForm.onsubmit=e=>{
  e.preventDefault();
  const o={...filament(editFilamentId),id:editFilamentId||uid(),category:fCategory.value.trim(),type:fType.value.trim(),color:fColor.value.trim(),brand:fBrand.value.trim(),supplier:fSupplier.value.trim(),min:Number(fMinimum.value),target:Number(fTarget.value),supplierRef:fSupplierRef.value.trim()};
  if(hexIsAuto)delete o.hex;else o.hex=fHex.value;
  const wasUnavailable=!!filament(editFilamentId)?.unavailable;
  if(fUnavailable.checked)o.unavailable=true;else delete o.unavailable;
  if(fNoOrder.checked)o.noOrder=true;else delete o.noOrder;
  if(!o.category||!o.type||!o.color||!o.brand)return alert('Vul materiaal, type, kleur en merk in.');
  const twin=state.catalog.find(f=>f.id!==o.id&&['category','type','color','brand','supplier','supplierRef'].every(k=>String(f[k]||'').trim().toLowerCase()===String(o[k]||'').toLowerCase()));
  if(twin&&!confirm(`${label(twin)} staat al in de catalogus.\n\nToch nog een keer opslaan?`))return;
  if(!o.unavailable&&!o.noOrder&&o.target<o.min&&!confirm(`Je vult aan tot ${num(o.target)}, maar bestelt al bij minder dan ${num(o.min)}. Dan blijft dit filament op de bestellijst staan.\n\nToch opslaan?`))return;
  pushUnique(state.libraries.categories,o.category);pushUnique(state.libraries.colors,o.color);pushUnique(state.libraries.brands,o.brand);pushUnique(state.libraries.suppliers,o.supplier);
  pushUnique(state.libraries.types[o.category]??=[],o.type);
  state.catalog=editFilamentId?state.catalog.map(f=>f.id===o.id?o:f):[...state.catalog,o];
  log(`${label(o)} ${editFilamentId?'gewijzigd':'aangemaakt'}`,o.id);
  if(editFilamentId&&!!o.unavailable!==wasUnavailable){
    const what=o.unavailable?'niet meer te koop':'opnieuw te koop';
    log(`${label(o)} staat als ${what}`,o.id);
    // Vaak geldt dit voor een heel type tegelijk.
    const others=state.catalog.filter(f=>f.id!==o.id&&f.category===o.category&&f.type===o.type&&!!f.unavailable===wasUnavailable);
    if(others.length&&confirm(`Geldt dit ook voor ${others.length===1?'het andere filament':`de andere ${others.length} filamenten`} van ${o.category} ${o.type}?\n\n${others.map(f=>f.color).join(', ')}\n\nOK: allemaal ${what}.\nAnnuleer: alleen ${o.color}.`)){
      others.forEach(f=>{if(o.unavailable)f.unavailable=true;else delete f.unavailable;log(`${label(f)} staat als ${what}`,f.id)});
    }
  }
  filamentDialog.close();save();
  if(pickerWaitingForNew){const el=pickerWaitingForNew;pickerWaitingForNew=null;fillFilamentSelect(el,o.id);el.onchange?.()}
};
deleteFilamentBtn.onclick=()=>{
  const f=filament(editFilamentId);if(!f)return;
  const parts=[[state.spools.filter(s=>s.filamentId===f.id).length,'spoel','spoelen'],[state.refills.filter(r=>r.filamentId===f.id).length,'refill','refills'],[state.orders.filter(o=>o.filamentId===f.id&&isOpen(o)).length,'lopende bestelling','lopende bestellingen']].filter(p=>p[0]).map(p=>plural(...p));
  if(parts.length)return alert(`${label(f)} kan niet weg: er ${parts.length>1||!parts[0].startsWith('1 ')?'zijn':'is'} nog ${parts.join(' en ')}.`);
  filamentDialog.close();
  if(detailId===f.id)setView('catalogus');
  withUndo(`${label(f)} verwijderd.`,()=>{state.catalog=state.catalog.filter(x=>x.id!==f.id);state.manualOrderList=(state.manualOrderList||[]).filter(x=>x.filamentId!==f.id);log(`${label(f)} verwijderd`,f.id)});
};

/* ---------- spoelen en refills ---------- */
function openSpool(id=null){
  if(!state.catalog.length)return alert('Maak eerst een filament aan in de catalogus.');
  editSpoolId=id;const s=state.spools.find(x=>x.id===id);
  spoolTitle.textContent=s?`Spoel ${s.number}`:'Nieuwe spoel';
  sNumber.value=s?.number||nextNumber('S',state.spools);fillFilamentSelect(sFilament,s?.filamentId);
  const level=Number(s?.level??100);
  sLevel.replaceChildren(...[...new Set([level,...LEVELS])].sort((a,b)=>b-a).map(v=>new Option(`${v}%`,v)));
  sLevel.value=String(level);sStatus.value=s?.status||'active';
  $('sPrintNewLabelOption').hidden=!!s;$('sPrintNewLabel').checked=!s;deleteSpoolBtn.hidden=!s;
  spoolDialog.showModal();
}
newSpoolBtn.onclick=()=>openSpool();
spoolForm.onsubmit=e=>{
  e.preventDefault();
  const previous=editSpoolId?state.spools.find(s=>s.id===editSpoolId):null;
  const o={...previous,id:editSpoolId||uid(),number:sNumber.value.trim().toUpperCase(),filamentId:sFilament.value,level:Number(sLevel.value),status:sStatus.value};
  if(pickerIncomplete(sFilament))return;
  if(!o.number)return alert('Vul een spoelnummer in.');
  if(state.spools.some(s=>s.id!==o.id&&String(s.number||'').trim().toUpperCase()===o.number)){
    return alert(`Spoelnummer ${o.number} bestaat al. Kies een ander spoelnummer.`);
  }
  const isNew=!previous;
  const filamentChanged=!!previous && previous.filamentId!==o.filamentId;
  // Bescherm tegen per ongeluk vervangen van het geregistreerde filament op een bestaande spoel.
  // Een lege spoel mag een ander filament krijgen zonder het spoelnummer te wijzigen.
  if(filamentChanged){
    const left=Number(previous.level)||0;
    if(!confirm(`Spoel ${previous.number} krijgt een ander filament.\n\nNu: ${label(filament(previous.filamentId))}, ${left}%\nStraks: ${label(filament(o.filamentId))}, ${o.level}%${left>0?'\n\nLet op: de spoel is nog niet leeg.':''}\n\nDoorgaan?`))return;
  }
  const activated=!!previous && previous.status!=='active' && o.status==='active';
  if(o.status==='active' && (isNew || filamentChanged || activated)){
    if(!confirmIfFilamentAlreadyOnSpool(o.filamentId,o.id))return;
  }
  state.spools=editSpoolId?state.spools.map(s=>s.id===editSpoolId?o:s):[...state.spools,o];
  if(Number(o.level)===100){
    if(!previous){
      recordRollUsage(o,'Nieuwe spoel');
    }else if(Number(previous.level)!==100){
      recordRollUsage(o,'Spoel naar 100%');
    }else if(filamentChanged){
      recordRollUsage(o,'Nieuwe rol op bestaande spoel');
    }
  }
  if(filamentChanged){
    log(`Spoel ${o.number}: filament gewijzigd van ${label(filament(previous.filamentId))||'onbekend'} naar ${label(filament(o.filamentId))||'onbekend'}`,o.filamentId);
  }
  if(activated||previous&&previous.status!==o.status)log(`Spoel ${o.number} ${o.status==='inactive'?'buiten gebruik gesteld':'weer in gebruik'}`,o.filamentId);
  if(isNew||Number(previous.level)!==o.level||filamentChanged)log(`Spoel ${o.number} op ${o.level}%`,o.filamentId);
  // Nieuwe spoel: QR-label meteen klaarzetten, zonder een label voor wijzigingen af te drukken.
  const printNewSpoolLabel=isNew && !!$('sPrintNewLabel')?.checked;
  spoolDialog.close();
  save();
  if(printNewSpoolLabel){
    openLabelPrintWindow([printableLabel({...o,kind:'spoel'})]);
  }
}
function openRefill(id=null){
  if(!state.catalog.length)return alert('Maak eerst een filament aan in de catalogus.');
  editRefillId=id;const r=state.refills.find(x=>x.id===id);
  refillTitle.textContent=r?`Refill ${r.number}`:'Nieuwe refill';
  rNumber.value=r?.number||nextNumber('R',state.refills);fillFilamentSelect(rFilament,r?.filamentId);
  $('rPrintNewLabelOption').hidden=!!r;$('rPrintNewLabel').checked=!r;deleteRefillBtn.hidden=!r;
  rQuantity.value='1';rQuantityField.hidden=!!r;renderRefillSeries();
  refillDialog.showModal();
}
newRefillBtn.onclick=()=>openRefill();
// Opeenvolgende nummers vanaf het ingevulde nummer; bestaande en vroeger gebruikte nummers worden overgeslagen.
function refillNumberSeries(first,count){
  const out=[first],m=first.match(/^(.*?)(\d+)$/);
  if(count<2)return out;
  if(!m)return null;
  const taken=new Set([...state.refills.map(r=>r.number),...(state.rollUsage||[]).map(u=>u.refillNumber)].map(n=>String(n||'').trim().toUpperCase()));
  for(let n=Number(m[2])+1;out.length<count;n++){
    const number=m[1]+String(n).padStart(m[2].length,'0');
    if(!taken.has(number))out.push(number);
  }
  return out;
}
function renderRefillSeries(){
  const count=editRefillId?1:Number(rQuantity.value),series=refillNumberSeries(rNumber.value.trim().toUpperCase(),count);
  rNumberLabel.textContent=count>1?'Eerste nummer':'Nummer';
  rSeries.hidden=count<2;
  rSeries.textContent=!series?'Het nummer moet eindigen op een cijfer, zoals R0100.':series.length>4?`Er komen ${count} refills bij: ${series.slice(0,3).join(', ')} … ${series.at(-1)}.`:`Er komen ${count} refills bij: ${series.join(', ')}.`;
  rPrintText.textContent=count>1?`${count} stickers afdrukken na het opslaan`:'Sticker afdrukken na het opslaan';
}
rQuantity.onchange=rNumber.oninput=renderRefillSeries;
refillForm.onsubmit=e=>{
  e.preventDefault();
  const number=rNumber.value.trim().toUpperCase(),filamentId=rFilament.value;
  if(pickerIncomplete(rFilament))return;
  if(!number)return alert('Vul een refillnummer in.');
  if(state.refills.some(r=>r.id!==editRefillId&&String(r.number||'').trim().toUpperCase()===number)){
    return alert(`Refillnummer ${number} bestaat al. Kies een ander refillnummer.`);
  }
  if(editRefillId){
    state.refills=state.refills.map(r=>r.id===editRefillId?{...r,number,filamentId}:r);
    log(`Refill ${number} gewijzigd`,filamentId);
    refillDialog.close();
    return save();
  }
  const series=refillNumberSeries(number,Number(rQuantity.value));
  if(!series)return alert('Bij meer dan één refill moet het nummer eindigen op een cijfer, zoals R0100.');
  const print=$('rPrintNewLabel').checked,added=series.map(n=>({id:uid(),number:n,filamentId}));
  refillDialog.close();
  withUndo(added.length>1?`${added.length} refills toegevoegd: ${series[0]} tot ${series.at(-1)}.`:`Refill ${number} toegevoegd.`,()=>{
    state.refills.push(...added);
    log(added.length>1?`${added.length} refills ${label(filament(filamentId))} aangemaakt: ${series.join(', ')}`:`Refill ${number} aangemaakt`,filamentId);
  });
  if(print)openLabelPrintWindow(added.map(r=>printableLabel({...r,kind:'refill'})));
};
deleteSpoolBtn.onclick=()=>{
  const s=state.spools.find(x=>x.id===editSpoolId);if(!s)return;
  spoolDialog.close();
  withUndo(`Spoel ${s.number} verwijderd.`,()=>{state.spools=state.spools.filter(x=>x.id!==s.id);selectedLabels.spoel.delete(s.id);log(`Spoel ${s.number} verwijderd (${label(filament(s.filamentId))})`,s.filamentId)});
};
deleteRefillBtn.onclick=()=>{
  const r=state.refills.find(x=>x.id===editRefillId);if(!r)return;
  refillDialog.close();
  withUndo(`Refill ${r.number} verwijderd.`,()=>{state.refills=state.refills.filter(x=>x.id!==r.id);selectedLabels.refill.delete(r.id);log(`Refill ${r.number} verwijderd (${label(filament(r.filamentId))})`,r.filamentId)});
};
function setSpoolLevel(id,value){
  const s=state.spools.find(x=>x.id===id),level=Number(value);
  if(!s||!LEVELS.includes(level)||Number(s.level)===level)return;
  if(Number(s.level)===0&&!confirmIfFilamentAlreadyOnSpool(s.filamentId,s.id))return renderAll();
  withUndo(`${s.number} staat nu op ${level}%.${level===100?' Er is een rol bijgeteld.':''}`,()=>{
    s.level=level;
    if(level===100)recordRollUsage(s,'Op 100% gezet');
    log(`Spoel ${s.number} aangepast naar ${level}%`,s.filamentId);
  });
}
// De spoelkaart: verschijnt na scannen en na een tik op een spoel in het rek.
function openSpoolCard(id){
  const s=state.spools.find(x=>x.id===id);if(!s)return;
  const f=filament(s.filamentId),refills=state.refills.filter(r=>r.filamentId===s.filamentId).sort(byNumber);
  $('spoolCard').innerHTML=`<div class="card-head">${spoolSvg(f,s.level)}<div><h2 id="spoolCardTitle">${esc(s.number)}</h2><p>${filamentLabelHtml(f)}</p><p class="note">${s.status==='inactive'?'Buiten gebruik. ':''}${refills.length?`${plural(refills.length,'refill','refills')} op voorraad: ${refills.map(r=>esc(r.number)).join(', ')}`:'Geen refill op voorraad'}</p></div></div>
    <p class="card-q">Hoeveel zit er nog op?${LEVELS.includes(Number(s.level))?'':` Nu staat er ${Number(s.level)}%.`}</p>
    <div class="level-buttons">${LEVELS.map(l=>`<button type="button" data-action="set-level" data-id="${esc(s.id)}" data-level="${l}" ${Number(s.level)===l?'aria-current="true"':''}>${spoolSvg(f,l)}<span>${l}%</span></button>`).join('')}</div>
    ${refills.length&&s.status!=='inactive'?`<button type="button" class="primary wide" data-action="link-refill" data-id="${esc(s.id)}">Refill op deze spoel zetten</button>`:''}
    <div class="button-row"><button type="button" data-action="edit-spool" data-id="${esc(s.id)}">Wijzigen</button><button type="button" data-action="open-filament" data-id="${esc(s.filamentId)}">Filament</button><button type="button" data-action="spool-history" data-id="${esc(s.id)}">Geschiedenis</button><button type="button" data-action="print-one" data-kind="spoel" data-id="${esc(s.id)}">Sticker</button><button type="button" data-close="spoolCardDialog">Sluiten</button></div>`;
  if(!$('spoolCardDialog').open)$('spoolCardDialog').showModal();
}

/* ---------- dashboard ---------- */
function renderDashboard(){
  const active=activeSpools(),onWayTotal=state.catalog.reduce((a,f)=>a+openOrdered(f.id),0);
  $('rackSummary').innerHTML=`<strong>${active.filter(s=>Number(s.level)>0).length}</strong> gevulde spoelen, <strong>${active.filter(s=>!Number(s.level)).length}</strong> leeg, <strong>${state.refills.length}</strong> refills${onWayTotal?`, <strong class="way-key">${onWayTotal}</strong> onderweg`:''}`;
  const groups={};
  state.catalog.slice().sort(byFilament).forEach(f=>{
    const sp=active.filter(s=>s.filamentId===f.id).sort(byNumber),rf=refillCount(f.id),way=openOrdered(f.id);
    if(sp.length||rf||way)((groups[f.category]??={})[f.type]??=[]).push({f,sp,rf,way});
  });
  const peg=(f,s,rf,way)=>`<button type="button" class="peg${s?'':' no-spool'}" data-action="${s?'spool-card':'open-filament'}" data-id="${esc(s?s.id:f.id)}">
    <span class="peg-art">${spoolSvg(f,s?s.level:100)}${rf?`<b title="${plural(rf,'refill','refills')}">+${rf}</b>`:''}${way?`<b class="way" title="${way} onderweg">+${way}<span class="sr-only"> onderweg</span></b>`:''}</span>
    <span class="peg-name">${esc(f.color)}</span><span class="peg-sub">${s?`${esc(s.number)} <strong>${Number(s.level)||0}%</strong>`:rf?'Alleen refill':'Nog geen rol'}</span></button>`;
  $('dashboardList').innerHTML=Object.keys(groups).map(c=>`<section class="rack" style="--cat:${categoryColor(c)}"><h2>${esc(c)}</h2><div class="shelf">${Object.keys(groups[c]).map(t=>`<div class="bay"><h3>${esc(t)}</h3><div class="pegs">${groups[c][t].map(({f,sp,rf,way})=>sp.length?sp.map(s=>peg(f,s,rf,way)).join(''):peg(f,null,rf,way)).join('')}</div></div>`).join('')}</div></section>`).join('')
    ||empty(state.catalog.length?'Er staan nog geen spoelen in het rek. Voeg er een toe bij Spoelen.':'Begin met een filament in de catalogus. Daarna voeg je spoelen en refills toe.');

  const actions=[];
  active.filter(s=>Number(s.level)<=25).sort((a,b)=>a.level-b.level||byNumber(a,b)).forEach(s=>{
    const f=filament(s.filamentId),rf=refillCount(s.filamentId),onWay=openOrdered(s.filamentId);
    const btn=rf?`<button type="button" data-action="link-refill" data-id="${esc(s.id)}">Refill koppelen</button>`:onWay?'':`<button type="button" data-action="order" data-id="${esc(s.filamentId)}" data-qty="${Math.max(1,toOrder(f||{})||1)}">Bestellen</button>`;
    if(rf&&Number(s.level)>0)return; // refill ligt klaar en spoel is nog niet leeg: niets te doen
    if((f?.unavailable||f?.noOrder)&&!rf&&!onWay)return; // wordt niet besteld en geen refill: er is niets te doen
    actions.push(`<div class="attention"><button type="button" class="plain" data-action="spool-card" data-id="${esc(s.id)}">${spoolSvg(f,s.level)}<span><strong>${esc(s.number)} ${Number(s.level)?`${s.level}%`:'leeg'}</strong><small>${filamentLabelHtml(f)}</small><small>${rf?`${plural(rf,'refill ligt','refills liggen')} klaar`:onWay?`${onWay} onderweg`:'Geen refill'}</small></span></button>${btn}</div>`);
  });
  $('attentionList').innerHTML=actions.join('')||empty('Geen lege of bijna lege spoelen die aandacht vragen.');

  const cats=new Map();
  state.catalog.forEach(f=>cats.set(f.category,(cats.get(f.category)||0)+totalStock(f.id)));
  const rows=[...cats].filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]),max=Math.max(1,...rows.map(r=>r[1]));
  $('categoryBars').innerHTML=rows.map(([c,n])=>`<div><span>${esc(c)}</span><i style="--w:${(n/max*100).toFixed(1)}%;--cat:${categoryColor(c)}"></i><strong>${num(n)}</strong></div>`).join('')+(rows.length?'<p class="note">In rollen, refills meegeteld.</p><button type="button" class="link" data-view="voorraad">Overzicht per filament</button>':empty('Nog geen voorraad.'));
}
function renderBadges(){
  const n={order:orderItems().length,transit:state.orders.filter(isOpen).length};
  document.querySelectorAll('[data-badge]').forEach(b=>{b.textContent=n[b.dataset.badge];b.hidden=!n[b.dataset.badge]});
}

/* ---------- lijsten met spoelen en refills ---------- */
const COLLAPSE_KEY='filament_manager_v12_ingeklapt';
let collapsed=new Set();try{collapsed=new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY)||'[]'))}catch{}
function toggleGroup(key){collapsed.has(key)?collapsed.delete(key):collapsed.add(key);try{localStorage.setItem(COLLAPSE_KEY,JSON.stringify([...collapsed]))}catch{}renderSpoolScreen();renderRefillScreen()}
const selectedLabels={spoel:new Set(),refill:new Set()};
const getStockItem=(kind,id)=>(kind==='spoel'?state.spools:state.refills).find(x=>x.id===id);
function stockRow(x,kind,withCategory){
  const f=filament(x.filamentId),spool=kind==='spoel';
  return `<div class="stock-row ${spool?'':'is-refill'}${x.status==='inactive'?' inactive':''}">
    <input class="label-select" type="checkbox" data-kind="${kind}" data-id="${esc(x.id)}" ${selectedLabels[kind].has(x.id)?'checked':''} aria-label="Sticker van ${esc(x.number)} selecteren">
    <button type="button" class="plain stock-main" data-action="${spool?'spool-card':'edit-refill'}" data-id="${esc(x.id)}">${spoolSvg(f,spool?x.level:100)}<span><strong>${esc(f?.color||'Onbekend')}</strong><small>${withCategory?`${esc(f?.category)} ${esc(f?.type)}`:esc(f?.brand)}</small></span></button>
    <span class="stock-number">${esc(x.number)}${x.status==='inactive'?'<small class="tag">Buiten gebruik</small>':''}</span>
    ${spool?levelSelect(x):''}
    <button type="button" class="stock-edit" data-action="${spool?'edit-spool':'edit-refill'}" data-id="${esc(x.id)}" aria-label="${esc(x.number)} wijzigen">Wijzigen</button></div>`;
}
// Refills van hetzelfde filament samen: één blok met het aantal en daaronder de nummers.
function refillBlocks(items){
  const blocks=new Map();
  items.forEach(x=>blocks.has(x.filamentId)?blocks.get(x.filamentId).push(x):blocks.set(x.filamentId,[x]));
  return [...blocks.values()].map(xs=>{
    const f=filament(xs[0].filamentId),ids=xs.map(x=>x.id),all=ids.every(id=>selectedLabels.refill.has(id));
    return `<div class="refill-block"><div class="refill-head"><button type="button" class="plain" data-action="open-filament" data-id="${esc(f?.id||'')}">${spoolSvg(f,100)}<span><strong>${esc(f?.color||'Onbekend')}</strong><small>${plural(xs.length,'refill','refills')}</small></span></button>${xs.length>1?`<label class="refill-all"><input type="checkbox" class="group-select" data-ids="${esc(ids.join(' '))}" ${all?'checked':''}>Alle</label>`:''}</div>
      <div class="refill-numbers">${xs.map(x=>`<span class="refill-chip"><input class="label-select" type="checkbox" data-kind="refill" data-id="${esc(x.id)}" ${selectedLabels.refill.has(x.id)?'checked':''} aria-label="Sticker van ${esc(x.number)} selecteren"><button type="button" class="plain" data-action="edit-refill" data-id="${esc(x.id)}" title="${esc(x.number)} wijzigen">${esc(x.number)}</button></span>`).join('')}</div></div>`;
  }).join('');
}
function stockListHtml(items,kind,query,sort){
  const words=kind==='spoel'?['spoel','spoelen']:['refill','refills'];
  const list=items.filter(x=>matchesSearch(`${x.number} ${searchText(filament(x.filamentId))}`,query));
  if(!list.length)return empty(query?`Geen ${words[1]} gevonden voor “${esc(query)}”.`:`Hier staan nog geen ${words[1]}.`);
  if(sort!=='filament')return `<div class="stock-group flat">${list.sort((a,b)=>byNumber(a,b)*(sort==='number-desc'?-1:1)).map(x=>stockRow(x,kind,true)).join('')}</div>`;
  const groups={};
  list.sort((a,b)=>byFilament(filament(a.filamentId),filament(b.filamentId))||byNumber(a,b)).forEach(x=>{const f=filament(x.filamentId);((groups[f?.category||'Onbekend']??={})[f?.type||'']??=[]).push(x)});
  return Object.entries(groups).map(([c,types])=>{
    const key=`${kind}|${c}`,closed=!query&&collapsed.has(key),n=Object.values(types).flat().length;
    return `<section class="stock-group" style="--cat:${categoryColor(c)}"><h2><button type="button" class="plain" data-action="toggle-group" data-key="${esc(key)}" aria-expanded="${!closed}"><span>${esc(c)}</span><small>${plural(n,...words)}</small></button></h2>${closed?'':Object.entries(types).map(([t,xs])=>`<h3><span>${esc(c===t?t:`${c} ${t}`)}</span><small>${plural(xs.length,...words)}</small></h3>${kind==='refill'?refillBlocks(xs):xs.map(x=>stockRow(x,kind)).join('')}`).join('')}</section>`;
  }).join('');
}
function renderSpoolScreen(){
  const m=$('spoolScreenFilter').value;
  const items=state.spools.filter(s=>m==='all'||(m==='inactive'?s.status==='inactive':s.status!=='inactive'&&(m==='active'||(m==='empty'?!Number(s.level):Number(s.level)<=25))));
  $('spoolScreenList').innerHTML=stockListHtml(items,'spoel',$('spoolScreenSearch').value.trim(),$('spoolScreenSort').value);
  renderSelectionBar('spoel');
}
function renderRefillScreen(){
  $('refillScreenList').innerHTML=stockListHtml(state.refills.slice(),'refill',$('refillScreenSearch').value.trim(),$('refillScreenSort').value);
  renderSelectionBar('refill');
}
function renderSelectionBar(kind){
  const set=selectedLabels[kind];
  [...set].forEach(id=>{if(!getStockItem(kind,id))set.delete(id)});
  const bar=document.querySelector(`[data-selection-bar="${kind}"]`);
  bar.hidden=!set.size;
  bar.querySelector('span').textContent=`${plural(set.size,'sticker','stickers')} geselecteerd${set.size>labelsPerSheet(kind)?`, ${Math.ceil(set.size/labelsPerSheet(kind))} bladen`:''}`;
}
function printSelection(kind){
  const items=[...selectedLabels[kind]].map(id=>getStockItem(kind,id)).filter(Boolean).sort(byNumber).map(x=>printableLabel({...x,kind}));
  if(openLabelPrintWindow(items)){selectedLabels[kind].clear();renderAll()}
}
spoolScreenSearch.oninput=spoolScreenSort.onchange=spoolScreenFilter.onchange=renderSpoolScreen;
refillScreenSearch.oninput=refillScreenSort.onchange=renderRefillScreen;

/* ---------- bestellen ---------- */
const isOpen=o=>o.status!=='Geleverd'&&Number(o.received)<Number(o.quantity);
let pendingManualId=null;
/* ---------- spoel of refill ----------
   Vorm van een bestelling: 'refill' = alleen refills, 'mix' = één spoel en de rest refills, 'spool' = alleen spoelen.
   Een bestelling onthoudt hoeveel van de rollen spoelen zijn (spools, receivedSpools). */
const openSpoolsOf=o=>isOpen(o)?Math.min(o.quantity-o.received,Math.max(0,(Number(o.spools)||0)-(Number(o.receivedSpools)||0))):0;
const spoolsOf=f=>activeSpools().filter(s=>s.filamentId===f.id).sort(byNumber);
const spoolComing=f=>state.orders.some(o=>o.filamentId===f.id&&openSpoolsOf(o)>0);
const suggestedForm=f=>spoolsOf(f).length||spoolComing(f)?'refill':'mix';
const spoolCount=(form,qty)=>form==='spool'?qty:form==='mix'?Math.min(1,qty):0;
function rollsText(spools,refills){return [spools&&plural(spools,'spoel','spoelen'),refills&&plural(refills,'refill','refills')].filter(Boolean).join(' + ')}
// Zonder het totale aantal: dat staat er al naast.
function formText(form,qty){return qty<2?(spoolCount(form,qty)?'Spoel':'Refill'):form==='spool'?'Spoelen':form==='mix'?`1 spoel + ${qty===2?'refill':'refills'}`:'Refills'}
function formOptions(form,qty){
  if(qty<2&&form==='spool')form='mix';
  return (qty<2?['refill','mix']:['refill','mix','spool']).map(v=>`<option value="${v}" ${v===form?'selected':''}>${formText(v,qty)}</option>`).join('');
}
// Controleert de keuze met wat je hebt; level 'warn' = waarschijnlijk een vergissing.
function formAdvice(f,form,spoolInList=false){
  const own=spoolsOf(f).map(s=>s.number),names=own.slice(0,3).join(' en ');
  if(own.length)return form==='refill'?{text:`Refill voor spoel ${names}`}:{warn:true,text:`Je hebt al spoel ${names}. Een refill volstaat.`};
  if(spoolComing(f)||spoolInList)return form==='refill'?{text:spoolInList?'Spoel staat al op deze lijst':'Er is al een spoel onderweg'}:{warn:true,text:spoolInList?'Er staat al een spoel op deze lijst.':'Er is al een spoel onderweg.'};
  return form==='refill'?{warn:true,text:'Nog geen spoel van dit filament. Heb je een lege spoel klaarliggen?'}:{text:'Nog geen spoel van dit filament'};
}
const adviceHtml=a=>`<small class="advice${a.warn?' warn':''}">${esc(a.text)}</small>`;
const orderAnyway=f=>!f?.unavailable||confirm(`${label(f)} staat als niet meer te koop.\n\nToch toevoegen?`);
let orderFormTouched=false;
function renderOrderForm(){
  const f=filament(oFilament.value),qty=Math.max(1,Math.floor(Number(oQuantity.value))||1);
  oFormField.hidden=!f;
  if(!f)return;
  const form=orderFormTouched?oForm.value:suggestedForm(f);
  oForm.innerHTML=formOptions(form,qty);
  const a=formAdvice(f,form);oAdvice.textContent=a.text;oAdvice.classList.toggle('warn',!!a.warn);
}
function openOrder(fid,qty=1,entry=null,form=null){
  if(!state.catalog.length)return alert('Maak eerst een filament aan in de catalogus.');
  pendingManualId=entry;fillFilamentSelect(oFilament,fid||'');
  oQuantity.value=qty||1;oSupplier.value=filament(oFilament.value)?.supplier||'';
  orderFormTouched=!!form;
  if(form)oForm.innerHTML=formOptions(form,qty||1);
  renderOrderForm();
  orderDialog.showModal();
}
oForm.onchange=()=>{orderFormTouched=true;renderOrderForm()};
oQuantity.oninput=renderOrderForm;
newOrderBtn.onclick=()=>openOrder();
oFilament.onchange=()=>{oSupplier.value=filament(oFilament.value)?.supplier||'';orderFormTouched=false;renderOrderForm()};
orderForm.onsubmit=e=>{
  e.preventDefault();
  if(pickerIncomplete(oFilament)||!orderAnyway(filament(oFilament.value)))return;
  const quantity=Math.floor(Number(oQuantity.value));if(quantity<1)return;
  const ordered=filament(oFilament.value);
  if(!pendingManualId&&quantity<toOrder(ordered))ordered.orderHold=true;
  if(!pendingManualId){delete ordered.orderQty;delete ordered.orderForm}
  const spools=spoolCount(oForm.value,quantity);
  state.orders.push({id:uid(),date:new Date().toISOString(),filamentId:oFilament.value,quantity,spools,received:0,receivedSpools:0,supplier:oSupplier.value.trim(),status:'Besteld'});
  if(pendingManualId)state.manualOrderList=(state.manualOrderList||[]).filter(x=>x.id!==pendingManualId);
  log(`${label(ordered)} besteld: ${rollsText(spools,quantity-spools)}`,ordered.id);
  pendingManualId=null;orderDialog.close();save();showAppToast('Bestelling staat bij Onderweg.');
};
manualOrderAddBtn.onclick=()=>{
  if(!state.catalog.length)return alert('Maak eerst een filament aan in de catalogus.');
  fillFilamentSelect(manualOrderFilament);manualOrderQty.value='1';manualOrderDialog.showModal();
};
manualOrderForm.onsubmit=e=>{
  e.preventDefault();
  if(pickerIncomplete(manualOrderFilament)||!orderAnyway(filament(manualOrderFilament.value)))return;
  const filamentId=manualOrderFilament.value,quantity=Number(manualOrderQty.value),list=state.manualOrderList??=[];
  const old=list.find(x=>x.filamentId===filamentId);
  if(old)old.quantity=Number(old.quantity||0)+quantity;else list.push({id:uid(),filamentId,quantity});
  manualOrderDialog.close();save();
};
function orderItems(){
  const items=[...state.catalog.map(f=>({f,qty:listQty(f),suggested:toOrder(f),form:f.orderForm})),...(state.manualOrderList||[]).map(e=>({f:filament(e.filamentId),qty:Number(e.quantity)||0,entry:e.id,form:e.form}))].filter(x=>x.f&&x.qty>0);
  // Staat hetzelfde filament twee keer op de lijst, dan is één spoel genoeg.
  const withSpool=new Set();
  items.forEach(x=>{
    x.spoolInList=withSpool.has(x.f.id);
    x.form=x.form||(x.spoolInList?'refill':suggestedForm(x.f));
    x.spools=spoolCount(x.form,x.qty);
    if(x.spools)withSpool.add(x.f.id);
  });
  return items.sort((a,b)=>byFilament(a.f,b.f));
}
function setOrderForm(id,form,entry){
  if(entry){const e=(state.manualOrderList||[]).find(x=>x.id===entry);if(e)e.form=form}
  else{const f=filament(id);if(f){if(form===suggestedForm(f))delete f.orderForm;else f.orderForm=form}}
  save();
}
const supplierLine=f=>[f.supplier,f.supplierRef&&`ref. ${f.supplierRef}`].filter(Boolean).map(esc).join(', ');
function stepOrder(id,step,entry){
  if(entry){
    const e=(state.manualOrderList||[]).find(x=>x.id===entry);if(!e)return;
    e.quantity=Math.min(99,Math.max(1,(Number(e.quantity)||0)+step));
  }else{
    const f=filament(id),suggested=f?toOrder(f):0;if(!suggested)return;
    const next=Math.min(99,Math.max(1,listQty(f)+step));
    if(next===suggested)delete f.orderQty;else f.orderQty=next;
  }
  save();
  const same=[...document.querySelectorAll('#orderList [data-action="order-step"]')].filter(b=>b.dataset.id===id&&b.dataset.entry===(entry||''));
  (same.find(b=>Number(b.dataset.step)===step&&!b.disabled)||same.find(b=>!b.disabled))?.focus({preventScroll:true});
}
// Filamenten die je zelf van de bestellijst houdt: onderaan tonen, zodat een te lage voorraad toch opvalt.
function renderNoOrderList(q){
  const items=state.catalog.filter(f=>f.noOrder&&!f.unavailable).map(f=>({f,low:toOrder({...f,noOrder:false})>0})).filter(x=>matchesSearch(searchText(x.f),q)).sort((a,b)=>b.low-a.low||byFilament(a.f,b.f));
  noOrderSection.hidden=!items.length;
  noOrderList.innerHTML=items.map(({f,low})=>{
    const incoming=openOrdered(f.id),text=`${low?'Voorraad te laag: nog':'Nog'} ${num(totalStock(f.id))} op voorraad, minimum ${num(f.min)}${incoming?`, ${incoming} onderweg`:''}`;
    return `<div class="row"><button type="button" class="plain row-open" data-action="edit-filament" data-id="${esc(f.id)}" title="Instellingen van dit filament openen">${spoolSvg(f,100)}<span class="row-main"><strong>${filamentLabelHtml(f)}</strong><small>${supplierLine(f)}</small>${adviceHtml({warn:low,text})}</span></button><div class="row-actions"><button type="button" data-action="allow-order" data-id="${esc(f.id)}">Weer opnemen</button></div></div>`}).join('');
}
function renderOrderList(){
  const all=orderItems(),rolls=all.reduce((a,x)=>a+x.qty,0),spools=all.reduce((a,x)=>a+x.spools,0);
  $('orderTotal').innerHTML=all.length?`Totaal: <strong>${plural(rolls,'rol','rollen')}</strong> (${rollsText(spools,rolls-spools)}) van ${plural(new Set(all.map(x=>x.f.id)).size,'filament','filamenten')}`:'';
  const q=orderListSearch.value.trim();
  $('orderList').style.setProperty('--max-chars',Math.max(6,...all.map(x=>formText(x.form,x.qty).length))); // alle keuzelijsten even breed
  $('orderList').innerHTML=all.filter(x=>matchesSearch(searchText(x.f),q)).map(x=>`<div class="row"><button type="button" class="plain row-open" data-action="edit-filament" data-id="${esc(x.f.id)}" title="Instellingen van dit filament openen">${spoolSvg(x.f,100)}<span class="row-main"><strong>${filamentLabelHtml(x.f)}</strong><small>${supplierLine(x.f)}</small><small>${x.entry?'Zelf toegevoegd':`Nog ${num(totalStock(x.f.id))} op voorraad, minimum ${num(x.f.min)}${x.qty!==x.suggested?`. Voorgesteld: ${x.suggested}`:''}`}</small>${adviceHtml(formAdvice(x.f,x.form,x.spoolInList))}</span></button><div class="order-controls"><div class="stepper" role="group" aria-label="Aantal ${esc(label(x.f))}"><strong>${x.qty}</strong><span><button type="button" data-action="order-step" data-id="${esc(x.f.id)}" data-entry="${esc(x.entry||'')}" data-step="1" aria-label="Eén meer" ${x.qty>=99?'disabled':''}>+</button><button type="button" data-action="order-step" data-id="${esc(x.f.id)}" data-entry="${esc(x.entry||'')}" data-step="-1" aria-label="Eén minder" ${x.qty<=1?'disabled':''}>−</button></span></div><select class="form-select" style="--chars:${formText(x.form,x.qty).length}" data-form-for="${esc(x.f.id)}" data-entry="${esc(x.entry||'')}" aria-label="Spoel of refill voor ${esc(label(x.f))}">${formOptions(x.form,x.qty)}</select></div><div class="row-actions"><button type="button" class="remove-x" data-action="${x.entry?'remove-manual':'no-order'}" data-id="${esc(x.entry||x.f.id)}" title="${x.entry?'Van de lijst halen':'Niet meer op de bestellijst zetten'}" aria-label="${esc(label(x.f))}: ${x.entry?'van de lijst halen':'niet meer op de bestellijst zetten'}">×</button><button type="button" data-action="order" data-id="${esc(x.f.id)}" data-qty="${x.qty}" data-form="${x.form}" ${x.entry?`data-entry="${esc(x.entry)}"`:''}>Bestellen</button></div></div>`).join('')||empty(q?'Niets gevonden.':'Je hebt van alles genoeg op voorraad.');
  renderNoOrderList(q);
}
orderListSearch.oninput=renderOrderList;
function renderOrders(){
  const q=ordersSearch.value.trim();
  $('ordersList').innerHTML=state.orders.filter(o=>isOpen(o)&&matchesSearch(`${o.supplier} ${searchText(filament(o.filamentId))}`,q)).map(o=>{const f=filament(o.filamentId);return `<div class="row">${spoolSvg(f,100)}<div class="row-main"><strong>${filamentLabelHtml(f)}</strong><small>${esc(o.supplier)}${o.date?`, besteld op ${new Date(o.date).toLocaleDateString('nl-BE')}`:''}</small><small>${o.received?`${o.received} van ${o.quantity} ontvangen. Nog onderweg: `:''}<strong>${rollsText(openSpoolsOf(o),o.quantity-o.received-openSpoolsOf(o))}</strong></small></div><div class="row-actions"><button type="button" data-action="cancel-order" data-id="${esc(o.id)}">Annuleren</button><button type="button" class="primary" data-action="receive" data-id="${esc(o.id)}">Ontvangen</button></div></div>`}).join('')||empty(q?'Niets gevonden.':'Er is niets onderweg.');
}
ordersSearch.oninput=renderOrders;
let receivingId=null;
function openReceive(id){
  const o=state.orders.find(x=>x.id===id);if(!o)return;
  receivingId=id;
  const open=o.quantity-o.received,spools=openSpoolsOf(o);
  receiveInfo.innerHTML=`${filamentLabelHtml(filament(o.filamentId))}. Nog te ontvangen: ${rollsText(spools,open-spools)}. Kreeg je iets anders dan besteld, pas het dan hier aan.`;
  receiveSpools.max=receiveQty.max=open;receiveSpools.value=spools;receiveQty.value=open-spools;
  receiveDialog.showModal();
}
receiveForm.onsubmit=e=>{
  e.preventDefault();
  const o=state.orders.find(x=>x.id===receivingId);if(!o)return;
  const open=o.quantity-o.received,nSpools=Math.max(0,Math.floor(Number(receiveSpools.value)||0)),nRefills=Math.max(0,Math.floor(Number(receiveQty.value)||0)),n=nSpools+nRefills,f=filament(o.filamentId);
  if(!n)return alert('Vul in hoeveel spoelen of refills je ontvangen hebt.');
  if(n>open)return alert(`Er ${open===1?'is':'zijn'} nog maar ${plural(open,'rol','rollen')} onderweg in deze bestelling.`);
  const spools=[],refills=[];
  for(let i=0;i<nSpools;i++){const s={id:uid(),number:nextNumber('S',state.spools),filamentId:o.filamentId,level:100,status:'active'};state.spools.push(s);spools.push(s);recordRollUsage(s,'Nieuwe spoel')}
  for(let i=0;i<nRefills;i++){const r={id:uid(),number:nextNumber('R',state.refills),filamentId:o.filamentId};state.refills.push(r);refills.push(r)}
  o.received+=n;o.receivedSpools=(Number(o.receivedSpools)||0)+nSpools;if(o.received>=o.quantity)o.status='Geleverd';
  const numbers=[...spools,...refills].map(x=>x.number).join(', ');
  log(`${label(f)} ontvangen: ${numbers}`,o.filamentId);
  receiveDialog.close();save();
  showAppToast(`Toegevoegd: ${numbers}.`);
  if(receivePrint.checked)openLabelPrintWindow([...spools.map(x=>printableLabel({...x,kind:'spoel'})),...refills.map(x=>printableLabel({...x,kind:'refill'}))]);
};
function cancelOrder(id){
  const o=state.orders.find(x=>x.id===id);if(!o)return;
  withUndo('Bestelling geannuleerd.',()=>{
    if(o.received>0){o.quantity=o.received;o.status='Geleverd'}else state.orders=state.orders.filter(x=>x.id!==id);
    log(`Bestelling ${label(filament(o.filamentId))} geannuleerd`,o.filamentId);
  });
}

/* ---------- voorraadoverzicht ---------- */
// Zelfde regels als toOrder(): bestellen zodra de voorraad onder het minimum zakt, aanvullen tot het doel.
function stockInfo(f){
  const stock=totalStock(f.id),min=Number(f.min)||0,target=Number(f.target)||0,incoming=openOrdered(f.id),now=listQty(f);
  const manual=(state.manualOrderList||[]).filter(x=>x.filamentId===f.id).reduce((a,x)=>a+(Number(x.quantity)||0),0);
  return {f,stock,min,target,incoming,now,manual,below:stock<min,never:min<=0||!!f.unavailable||!!f.noOrder,
    left:Math.max(0,Math.round((stock-min)*100)/100),
    // Verwachte bestelling op het moment dat de voorraad net onder het minimum komt.
    next:Math.max(0,Math.ceil(target-Math.max(0,min-.01)-incoming))};
}
function renderStockOverview(){
  const q=stockSearch.value.trim(),sort=stockSort.value,filter=stockFilter.value;
  const all=state.catalog.map(stockInfo);
  const rows=all.filter(x=>matchesSearch(searchText(x.f),q)&&(filter==='all'||(filter==='order'?x.now>0||x.manual>0:!x.never&&x.left<=.25)));
  const byLeft=(a,b)=>a.never-b.never||(a.stock-a.min)-(b.stock-b.min);
  rows.sort((a,b)=>(sort==='left'?byLeft(a,b):sort==='stock'?a.stock-b.stock:0)||byFilament(a.f,b.f));
  const nOrder=all.filter(x=>x.now>0||x.manual>0).length,nLimit=all.filter(x=>!x.never&&!x.below&&x.left===0).length,total=all.reduce((a,x)=>a+x.stock,0);
  stockSummary.innerHTML=`<strong>${num(total)}</strong> rollen op voorraad van ${plural(all.length,'filament','filamenten')}. <strong>${nOrder}</strong> te bestellen, <strong>${nLimit}</strong> precies op de limiet.`;
  const cell=(name,html,cls='')=>`<td class="${cls}" data-label="${name}">${html}</td>`;
  const row=x=>{
    const f=x.f,scale=Math.max(x.target,x.stock,.01);
    const order=[x.now?`<strong class="order-now">Nu ${x.now}</strong>`:f.unavailable?'<span class="muted">Niet te koop</span>':x.never?'<span class="muted">Nooit</span>':x.below?'<span class="muted">0</span>':x.next?`<span>${x.next}</span>`:'<span class="muted">0</span>',
      x.manual?`<small>+ ${x.manual} zelf toegevoegd</small>`:'',x.incoming?`<small>${x.incoming} onderweg</small>`:''].join('');
    return `<tr class="${x.now||x.manual?'is-order':''}"><th scope="row"><button type="button" class="plain" data-action="open-filament" data-id="${esc(f.id)}">${colorDotHtml(f)}<span>${sort==='filament'?'':`<small>${esc(f.category)} ${esc(f.type)}</small>`}${esc(f.color)}</span></button></th>
      ${cell('Voorraad',`<span class="stock-bar${x.never?' no-limit':''}" style="--w:${(x.stock/scale*100).toFixed(1)}%;--m:${(Math.min(1,x.min/scale)*100).toFixed(1)}%"></span><b>${num(x.stock)}</b>`,'stock-now')}
      ${cell('Gewenst',f.unavailable?'<span class="muted">–</span>':num(x.target))}
      ${cell('Nog te verbruiken',x.never?'<span class="muted">–</span>':x.below?'<span class="order-now">Onder limiet</span>':num(x.left))}
      ${cell('Limiet',f.unavailable?'<span class="muted">–</span>':x.never?'<span class="muted">Geen</span>':num(x.min))}
      ${cell('Wordt besteld',order)}</tr>`;
  };
  let body='',group='';
  for(const x of rows){
    const g=x.f.category===x.f.type?x.f.category:`${x.f.category} ${x.f.type}`;
    if(sort==='filament'&&g!==group){group=g;body+=`<tr class="group" style="--cat:${categoryColor(x.f.category)}"><th colspan="6" scope="colgroup">${esc(g)}</th></tr>`}
    body+=row(x);
  }
  stockRows.innerHTML=body||`<tr class="group"><td colspan="6">${empty(q||filter!=='all'?'Geen filamenten gevonden met deze keuze.':'Nog geen filamenten in de catalogus.')}</td></tr>`;
  const what={all:'Alle filamenten',soon:'Bijna aan de limiet',order:'Te bestellen'}[filter];
  stockPrintInfo.textContent=`${what}${q?`, gezocht op “${q}”`:''}. Afgedrukt op ${new Date().toLocaleString('nl-BE',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})}.`;
}
stockSearch.oninput=stockSort.onchange=stockFilter.onchange=renderStockOverview;
stockPrintBtn.onclick=()=>{renderStockOverview();window.print()};

/* ---------- catalogus en filamentscherm ---------- */
function renderCatalog(){
  const q=catalogSearch.value.trim();
  $('catalogList').innerHTML=state.catalog.filter(f=>matchesSearch(searchText(f),q)).sort(byFilament).map(f=>{const sp=activeSpools().filter(s=>s.filamentId===f.id).length;return `<div class="row"><button type="button" class="plain row-open" data-action="open-filament" data-id="${esc(f.id)}">${spoolSvg(f,100)}<span class="row-main"><strong>${filamentLabelHtml(f)}</strong><small>${esc(f.brand)}${f.supplierRef?`, ref. ${esc(f.supplierRef)}`:''}</small><small>${plural(sp,'spoel','spoelen')}, ${plural(refillCount(f.id),'refill','refills')}${f.unavailable?'':`, minimum ${num(f.min)}`}</small>${f.unavailable?'<small class="tag">Niet meer te koop</small>':f.noOrder?'<small class="tag">Niet op de bestellijst</small>':''}</span></button><div class="row-actions"><button type="button" data-action="edit-filament" data-id="${esc(f.id)}">Wijzigen</button></div></div>`}).join('')||empty(q?'Niets gevonden.':'Nog geen filamenten. Voeg je eerste toe.');
}
catalogSearch.oninput=renderCatalog;
function openDetail(id){
  if(!filament(id))return;
  if(currentView!=='detail')previousView=currentView;
  setView('detail');detailId=id;renderDetail();
}
function renderDetail(){
  const f=filament(detailId);if(!f){if(currentView==='detail')setView(previousView);return}
  const spools=state.spools.filter(s=>s.filamentId===f.id).sort(byNumber),refills=state.refills.filter(r=>r.filamentId===f.id).sort(byNumber),used=(state.rollUsage||[]).filter(u=>u.filamentId===f.id).length;
  $('detailContent').innerHTML=`<div class="panel"><div class="card-head">${spoolSvg(f,100)}<div><h2>${filamentLabelHtml(f)}</h2><p class="note">${esc(f.brand)}${supplierLine(f.supplier===f.brand?{...f,supplier:''}:f).replace(/^(?=.)/,', ')}</p>${f.unavailable?'<small class="tag">Niet meer te koop</small>':f.noOrder?'<small class="tag">Niet op de bestellijst</small>':''}</div></div>
    <dl class="facts"><div><dt>Op voorraad</dt><dd>${num(totalStock(f.id))} rollen</dd></div>${f.unavailable?'':`<div><dt>Bestellen onder</dt><dd>${num(f.min)}</dd></div><div><dt>Aanvullen tot</dt><dd>${num(f.target)}</dd></div>`}<div><dt>Onderweg</dt><dd>${openOrdered(f.id)}</dd></div><div><dt>Verbruikt</dt><dd>${plural(used,'rol','rollen')}</dd></div></dl>
    <div class="button-row"><button type="button" data-action="edit-filament" data-id="${esc(f.id)}">Wijzigen</button>${f.unavailable?'':`<button type="button" data-action="order" data-id="${esc(f.id)}" data-qty="1">Bestellen</button>`}</div></div>
    <div class="stock-group flat"><h2>Spoelen</h2>${spools.map(s=>stockRow(s,'spoel')).join('')||empty('Geen spoelen met dit filament.')}</div>
    <div class="stock-group flat"><h2>Refills</h2>${refills.map(r=>stockRow(r,'refill')).join('')||empty('Geen refills met dit filament.')}</div>`;
}
backFromDetail.onclick=()=>setView(previousView);

/* ---------- wisselen: refill op een spoel zetten ---------- */
let qrScanner=null,scanBusy=false,scanContext=null,scanSession=0;
let swapSpoolId='',swapRefillId='',swapReturnView='';
const refillsFor=spool=>state.refills.filter(r=>r.filamentId===spool.filamentId).sort(byNumber);
function renderSwap(){
  const spools=activeSpools().sort(byNumber),spool=spools.find(s=>s.id===swapSpoolId);
  if(!spool)swapSpoolId='';
  const option=s=>`<option value="${esc(s.id)}">${esc(s.number)} ${esc(label(filament(s.filamentId)))}, ${Number(s.level)||0}%</option>`;
  const low=spools.filter(s=>Number(s.level)<=25),rest=spools.filter(s=>Number(s.level)>25);
  quickFillSpoolSelect.innerHTML='<option value="">Kies een spoel</option>'+(low.length?`<optgroup label="Leeg of bijna leeg">${low.map(option).join('')}</optgroup>`:'')+(rest.length?`<optgroup label="Andere spoelen">${rest.map(option).join('')}</optgroup>`:'');
  quickFillSpoolSelect.value=swapSpoolId;
  const refills=spool?refillsFor(spool):[];
  if(!refills.some(r=>r.id===swapRefillId))swapRefillId=refills.length===1?refills[0].id:'';
  smartRefillPanel.hidden=!spool;
  if(spool){
    const f=filament(spool.filamentId);
    smartRefillList.innerHTML=`<div class="swap-spool">${spoolSvg(f,spool.level)}<div><strong>${esc(spool.number)}</strong><p>${filamentLabelHtml(f)}, ${Number(spool.level)||0}%</p></div></div>`+
      (refills.length?`<h3>${refills.length===1?'Neem deze refill':'Welke refill neem je?'}</h3><div class="swap-refills">${refills.map(r=>`<label class="smart-refill-choice"><input type="radio" name="smartRefillOption" value="${esc(r.id)}" ${r.id===swapRefillId?'checked':''}><strong>${esc(r.number)}</strong></label>`).join('')}</div>`
        :`<p class="note">Je hebt geen refill van dit filament.${f?.unavailable?' Het is ook niet meer te koop.':''}</p>${f?.unavailable?'':`<button type="button" data-action="order" data-id="${esc(spool.filamentId)}" data-qty="1">Bestellen</button>`}`);
  }
  quickFillBtn.hidden=!refills.length;
  quickFillBtn.disabled=!swapRefillId;
  swapCancelBtn.hidden=!spool;
}
quickFillSpoolSelect.onchange=()=>{swapSpoolId=quickFillSpoolSelect.value;swapRefillId='';renderSwap()};
smartRefillList.onchange=e=>{if(e.target.name==='smartRefillOption'){swapRefillId=e.target.value;quickFillBtn.disabled=false}};
function startSwap(id){
  if($('spoolCardDialog').open)$('spoolCardDialog').close();
  swapSpoolId=id;swapRefillId='';
  swapReturnView=currentView==='scannen'?'':currentView;
  setView('scannen');renderSwap();
}
// Keuze wissen; kwam je van een ander scherm, dan ga je daar weer naartoe.
swapCancelBtn.onclick=()=>{
  const back=swapReturnView;
  swapSpoolId=swapRefillId=swapReturnView='';
  renderSwap();
  if(back==='detail'&&detailId===null)return setView('dashboard');
  if(back)setView(back);
};
quickFillBtn.onclick=()=>{
  const s=state.spools.find(x=>x.id===swapSpoolId),r=state.refills.find(x=>x.id===swapRefillId);
  if(!s||!r||s.filamentId!==r.filamentId)return renderSwap();
  if(!confirmIfFilamentAlreadyOnSpool(r.filamentId,s.id))return;
  if(Number(s.level)>0&&!confirm(`${s.number} staat nog op ${Number(s.level)}%. Toch ${r.number} erop zetten?`))return;
  swapSpoolId=swapRefillId=swapReturnView='';
  withUndo(`${r.number} zit nu op spoel ${s.number}.`,()=>{
    s.level=100;
    recordRollUsage(s,'Refill gekoppeld',r.number);
    state.refills=state.refills.filter(x=>x.id!==r.id);
    log(`Refill ${r.number} gekoppeld aan ${s.number}`,s.filamentId);
  });
};
function parseQrCode(value){
  const text=String(value||'').trim();
  const upper=text.toUpperCase();
  const numberMatch=upper.match(/(?:^|[^A-Z0-9])([SR]\d{1,})(?=$|[^A-Z0-9])/);
  if(numberMatch) return numberMatch[1];
  const parts=text.split(':').map(part=>part.trim()).filter(Boolean);
  if(parts.length>=3 && parts[0].toLowerCase()==='filament-manager'){
    return String(parts[parts.length-1]).trim().toUpperCase();
  }
  return upper;
}

function findSpoolByQr(value){
  const code=parseQrCode(value);
  return state.spools.find(x=>String(x.number||'').trim().toUpperCase()===code) || null;
}

function findRefillByQr(value){
  const code=parseQrCode(value);
  return state.refills.find(x=>String(x.number||'').trim().toUpperCase()===code) || null;
}
async function openScanDialog(context){
  scanContext=context;scanBusy=false;
  scannerStatus.textContent='Camera openen…';
  scanDialog.showModal();
  const session=++scanSession;
  if(typeof Html5Qrcode==='undefined'){scannerStatus.textContent='De scanner kon niet laden. Herlaad de app.';return}
  const scanner=new Html5Qrcode('qrReader');
  try{
    await scanner.start({facingMode:'environment'},{fps:10,aspectRatio:1,qrbox:(w,h)=>{const s=Math.floor(Math.min(w,h)*.72);return{width:s,height:s}}},handleScan,()=>{});
    if(session!==scanSession||!scanDialog.open){await scanner.stop().catch(()=>{});try{scanner.clear()}catch{}return} // intussen gesloten
    qrScanner=scanner;
    scannerStatus.textContent='Houd de QR-code van de spoel in het kader.';
  }catch(error){
    if(session===scanSession)scannerStatus.textContent='De camera kon niet openen. Geef in de instellingen van je toestel deze website toegang tot de camera.';
  }
}
async function closeScanDialog(){
  scanSession++;
  const s=qrScanner;qrScanner=null;
  if(scanDialog.open)scanDialog.close();
  if(s){try{await s.stop()}catch{}try{s.clear()}catch{}}
}
scanCloseBtn.onclick=closeScanDialog;
scanDialog.addEventListener('cancel',e=>{e.preventDefault();closeScanDialog()});
async function handleScan(text){
  if(scanBusy)return;
  const code=parseQrCode(text),spool=findSpoolByQr(code);
  if(!spool||scanContext==='swap'&&spool.status==='inactive'){
    scannerStatus.textContent=spool?`${code} is buiten gebruik.`:findRefillByQr(code)?`${code} is een refill. Scan de sticker van de spoel.`:`Spoel ${code} is niet bekend.`;
    return;
  }
  scanBusy=true;
  if(navigator.vibrate)navigator.vibrate(40);
  await closeScanDialog();
  scanContext==='swap'?startSwap(spool.id):openSpoolCard(spool.id);
}
dashboardScanSpoolBtn.onclick=()=>openScanDialog('level');
/* ---------- bibliotheek ---------- */
const LIBRARY_FIELD={categories:'category',types:'type',colors:'color',brands:'brand',suppliers:'supplier'};
let editingLibraryCategory=null;
// Types horen bij een materiaal: cat geeft aan bij welk materiaal.
function libraryUsage(kind,v,cat){return state.catalog.filter(f=>f[LIBRARY_FIELD[kind]]===v&&(kind!=='types'||f.category===cat)).length}
function libraryRow(kind,v,cat=''){
  const n=libraryUsage(kind,v,cat),data=`data-value="${esc(v)}" data-category-name="${esc(cat)}"`;
  return `<div class="row"><div class="row-main"><strong>${kind==='colors'?colorDotHtml(v):''}${esc(v)}</strong><small>${n?`Gebruikt bij ${plural(n,'filament','filamenten')}`:'Niet in gebruik'}</small></div><div class="row-actions">${n?'':`<button type="button" data-action="delete-library" ${data}>Verwijderen</button>`}<button type="button" data-action="edit-library" ${data}>Naam wijzigen</button></div></div>`;
}
function renderLibraries(){
  const kind=activeLibraryKind,q=librarySearch.value,byName=(a,b)=>a.localeCompare(b,'nl');
  document.querySelectorAll('[data-library-kind]').forEach(b=>{const on=b.dataset.libraryKind===kind;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)});
  let html;
  if(kind==='types'){
    const types=state.libraries.types;
    html=Object.keys(types).sort(byName).map(c=>{
      const vals=[...types[c]].filter(v=>matchesSearch(`${c} ${v}`,q)).sort(byName);
      return vals.length?`<section class="library-group" style="--cat:${categoryColor(c)}"><h2>${esc(c)}</h2>${vals.map(v=>libraryRow(kind,v,c)).join('')}</section>`:'';
    }).join('');
  }else html=(state.libraries[kind]||[]).filter(v=>matchesSearch(v,q)).sort(byName).map(v=>libraryRow(kind,v)).join('');
  $('libraryManagerList').innerHTML=html||empty('Niets gevonden.');
}
document.querySelectorAll('[data-library-kind]').forEach(b=>b.onclick=()=>{activeLibraryKind=b.dataset.libraryKind;renderLibraries()});
librarySearch.oninput=renderLibraries;
function openLibraryDialog(title,value,cat){
  libraryTitle.textContent=title;libraryValueInput.value=value;
  const choose=activeLibraryKind==='types'&&cat===undefined;
  libraryCategoryField.hidden=!choose;
  if(choose)libraryCategory.innerHTML=[...state.libraries.categories].sort((a,b)=>a.localeCompare(b,'nl')).map(c=>`<option>${esc(c)}</option>`).join('');
  libraryDialog.showModal();libraryValueInput.focus();
}
addLibraryValueBtn.onclick=()=>{editingLibraryValue=editingLibraryCategory=null;openLibraryDialog({categories:'Materiaal toevoegen',types:'Type toevoegen',colors:'Kleur toevoegen',brands:'Merk toevoegen',suppliers:'Leverancier toevoegen'}[activeLibraryKind],'')};
function editLibrary(v,cat){editingLibraryValue=v;editingLibraryCategory=cat;openLibraryDialog(cat?`Naam wijzigen bij ${cat}`:'Naam wijzigen',v,cat)}
libraryForm.onsubmit=e=>{
  e.preventDefault();
  const v=libraryValueInput.value.trim(),old=editingLibraryValue,kind=activeLibraryKind,lib=state.libraries;
  if(!v)return;
  const cat=kind==='types'?(old?editingLibraryCategory:libraryCategory.value):null;
  const list=kind==='types'?(lib.types[cat]??=[]):lib[kind];
  if(old){
    const field=LIBRARY_FIELD[kind];
    state.catalog.forEach(f=>{if(f[field]===old&&(kind!=='types'||f.category===cat))f[field]=v});
    const next=[...new Set(list.map(x=>x===old?v:x))];
    if(kind==='types')lib.types[cat]=next;else lib[kind]=next;
    if(kind==='categories'&&old!==v){lib.types[v]=[...new Set([...(lib.types[v]||[]),...(lib.types[old]||[])])];delete lib.types[old]}
  }else pushUnique(list,v);
  libraryDialog.close();save();
};
function deleteLibrary(v,cat){
  const kind=activeLibraryKind;
  if(libraryUsage(kind,v,cat)>0)return;
  withUndo(`${cat?`${cat} ${v}`:v} verwijderd.`,()=>{
    const lib=state.libraries;
    if(kind==='types')lib.types[cat]=lib.types[cat].filter(x=>x!==v);
    else lib[kind]=lib[kind].filter(x=>x!==v);
    if(kind==='categories')delete lib.types[v];
  });
}

/* ---------- logboek ---------- */
let logLimit=100;
function renderLog(){
  const sel=$('historySpool'),chosen=sel.value;
  const numbers=[...new Set([...state.spools.map(s=>s.number),...state.history.flatMap(h=>String(h.message||'').match(/\bS\d{3,}\b/g)||[]),...(state.rollUsage||[]).map(r=>r.spoolNumber)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nl',{numeric:true}));
  sel.innerHTML='<option value="">Alle gebeurtenissen</option>'+numbers.map(n=>{const s=state.spools.find(x=>x.number===n);return `<option value="${esc(n)}">${esc(n)}${s?` ${esc(label(filament(s.filamentId)))}`:' (verwijderd)'}</option>`}).join('');
  sel.value=numbers.includes(chosen)?chosen:'';
  const re=sel.value?new RegExp(`(^|[^A-Za-z0-9])${sel.value.replace(/[^A-Za-z0-9]/g,'\\$&')}([^A-Za-z0-9]|$)`,'i'):null;
  let entries=state.history.map(h=>({date:h.date,text:h.message||''}));
  if(re)entries=[...entries.filter(h=>re.test(h.text)),...(state.rollUsage||[]).filter(r=>r.spoolNumber===sel.value).map(r=>({date:r.date,text:`Nieuwe rol geteld: ${r.category} ${r.type}, ${r.color}`}))];
  entries=entries.filter(h=>matchesSearch(h.text,logSearch.value)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  $('logList').innerHTML=entries.slice(0,logLimit).map(h=>`<div class="row"><time>${when(h.date)}</time><span>${esc(h.text)}</span></div>`).join('')||empty('Geen gebeurtenissen gevonden.');
  $('logMoreBtn').hidden=entries.length<=logLimit;
}
logSearch.oninput=$('historySpool').onchange=()=>{logLimit=100;renderLog()};
$('logMoreBtn').onclick=()=>{logLimit+=200;renderLog()};

/* ---------- back-up ---------- */
function downloadJson(data,prefix){
  const d=new Date(),pad=n=>String(n).padStart(2,'0');
  const url=URL.createObjectURL(new Blob([JSON.stringify({backupFormat:'filament-manager',backupVersion:1,exportedAt:d.toISOString(),appVersion:APP_VERSION,data},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=`${prefix}_${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}u${pad(d.getMinutes())}.json`;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
const LAST_BACKUP_KEY='filament_manager_v12_laatste_backup';
createBackupBtn.onclick=()=>{downloadJson(state,'Filament_Backup');try{localStorage.setItem(LAST_BACKUP_KEY,new Date().toISOString())}catch{}renderBackupInfo()};
function renderBackupInfo(){
  let last=null,rescue=null;try{last=localStorage.getItem(LAST_BACKUP_KEY);rescue=localStorage.getItem('filament_manager_v12_voor_overgang')}catch{}
  backupStatus.textContent=last?`Laatste back-up op dit toestel: ${when(last)}.`:'Bewaar af en toe een kopie, los van Firebase.';
  rescueBtn.hidden=!rescue;
}
rescueBtn.onclick=()=>downloadJson(JSON.parse(localStorage.getItem('filament_manager_v12_voor_overgang')),'Filament_voor_v12');
function normalizeBackupData(raw){
  const source=raw?.backupFormat==='filament-manager' && raw?.data ? raw.data : raw;

  if(!source || typeof source!=='object' || Array.isArray(source)){
    throw new Error('Het bestand bevat geen Filament Manager-gegevens.');
  }

  const normalized={
    ...fresh(),
    ...source,
    catalog:Array.isArray(source.catalog)?source.catalog:[],
    spools:Array.isArray(source.spools)?source.spools:[],
    refills:Array.isArray(source.refills)?source.refills:[],
    orders:Array.isArray(source.orders)?source.orders:[],
    history:Array.isArray(source.history)?source.history:[],
    rollUsage:Array.isArray(source.rollUsage)?source.rollUsage:[],
    libraries:{
      ...structuredClone(DEFAULTS),
      ...(source.libraries||{}),
      types:{
        ...(source.libraries?.types?{}:structuredClone(DEFAULTS.types)),
        ...((source.libraries||{}).types||{})
      }
    }
  };

  normalized.manualOrderList=Array.isArray(source.manualOrderList)?source.manualOrderList:[];
  for(const k of ['catalog','spools','refills','orders','history','rollUsage','manualOrderList'])normalized[k]=normalized[k].filter(x=>x&&typeof x==='object');

  // Oude enkelvoudige bestellingen en ontbrekende velden veilig aanvullen.
  normalized.spools=normalized.spools.map(s=>({
    ...s,
    status:s.status||'active',
    level:Number(s.level??100)
  }));

  normalized.orders=normalized.orders.map(o=>({
    ...o,
    quantity:Number(o.quantity??1),
    received:Number(o.received??0),
    status:o.status||'Besteld'
  }));

  return normalized;
}

restoreBackupInput.onchange=async event=>{
  const file=event.target.files?.[0];
  event.target.value='';
  if(!file)return;

  const lines=[];
  const add=line=>{
    lines.push(line);
    if(window.backupDiagnosis)backupDiagnosis.textContent=lines.join('\n');
  };

  add(`Bestandsnaam: ${file.name}`);
  add(`Bestandsgrootte: ${file.size} bytes`);
  add(`Bestandstype: ${file.type||'(onbekend)'}`);
  add(`Laatst gewijzigd: ${file.lastModified?new Date(file.lastModified).toLocaleString('nl-BE'):'onbekend'}`);

  let text='';
  try{
    text=await file.text();
    add(`Tekens ingelezen: ${text.length}`);
    add(`Begint met: ${JSON.stringify(text.slice(0,100))}`);
    add(`Eindigt met: ${JSON.stringify(text.slice(-100))}`);
    add(`Begint met "{": ${text.trimStart().startsWith('{')?'ja':'nee'}`);
    add(`Eindigt met "}": ${text.trimEnd().endsWith('}')?'ja':'nee'}`);
  }catch(error){
    add(`Fout bij lezen: ${error.name}: ${error.message}`);
    backupStatus.textContent='Bestand kon niet volledig worden gelezen.';
    alert(`Bestand lezen mislukt:\n${error.message}`);
    return;
  }

  let parsed;
  try{
    parsed=JSON.parse(text);
    add('JSON.parse: geslaagd');
  }catch(error){
    add('JSON.parse: MISLUKT');
    add(`Parserfout: ${error.name}: ${error.message}`);
    if(/EOF|end of JSON|unterminated/i.test(error.message)){
      add('Interpretatie: het ingelezen bestand lijkt afgebroken of onvolledig.');
    }
    backupStatus.textContent='JSON kon niet worden geparseerd.';
    alert(`JSON parse-fout:\n${error.message}\n\nOpen Meer → Back-up → Importdiagnose voor details.`);
    return;
  }

  let restored;
  try{
    restored=normalizeBackupData(parsed);
    add('Back-upstructuur: herkend');
    add(`Filamenten: ${restored.catalog.length}`);
    add(`Spoelen: ${restored.spools.length}`);
    add(`Refills: ${restored.refills.length}`);
    add(`Bestellingen: ${restored.orders.length}`);
    add(`Historiekregels: ${restored.history.length}`);
    add(`Verbruiksregistraties: ${restored.rollUsage.length}`);
  }catch(error){
    add('Structuurcontrole: MISLUKT');
    add(`Fout: ${error.name}: ${error.message}`);
    backupStatus.textContent='Back-upstructuur niet herkend.';
    alert(`Back-up niet herkend:\n${error.message}`);
    return;
  }

  const summary=`${restored.catalog.length} filamenten, ${restored.spools.length} spoelen en ${restored.refills.length} refills`;
  if(!confirm(`Deze back-up bevat ${summary}.\n\nDe huidige gegevens vervangen, ook in de cloud en op je andere toestellen?`)){
    add('Import door gebruiker geannuleerd.');
    backupStatus.textContent='Herstel geannuleerd.';
    return;
  }

  const previousState=state;
  try{
    state=restored;
    state.appVersion=APP_VERSION;
    save();
    add('Opslaan in browser: geslaagd');
    add('Firebase-synchronisatie: ingepland');
    add('Schermen opnieuw opbouwen: geslaagd');
    backupStatus.textContent=`Back-up teruggezet: ${summary}.`;
    alert('Back-up succesvol teruggezet.');
  }catch(error){
    add('Verwerken/opslag: MISLUKT');
    add(`Fout: ${error.name}: ${error.message}`);
    state=previousState;
    persistLocalState();
    try{renderAll()}catch{}
    backupStatus.textContent='Terugzetten mislukt; oude gegevens zijn behouden.';
    alert(`De JSON is geldig, maar verwerken mislukte:\n${error.message}`);
  }
}

/* ---------- algemeen zoeken ---------- */
let expandedSearchFilamentId=null;
function closeGlobalSearch(){globalResults.classList.add('hidden')}
function renderGlobalSearch(){
  const q=globalSearch.value.trim();
  if(!q){globalResults.innerHTML='';return closeGlobalSearch()}
  const spoolsOf=f=>state.spools.filter(s=>s.filamentId===f.id).sort(byNumber),refillsOf=f=>state.refills.filter(r=>r.filamentId===f.id).sort(byNumber);
  const matches=state.catalog.filter(f=>matchesSearch(`${searchText(f)} ${[...spoolsOf(f),...refillsOf(f)].map(x=>x.number).join(' ')}`,q)).sort(byFilament);
  globalResults.innerHTML=matches.slice(0,30).map(f=>`<div class="result"><button type="button" class="plain" data-action="open-filament" data-id="${esc(f.id)}"><strong>${filamentLabelHtml(f)}</strong></button><div class="chips">${spoolsOf(f).map(s=>`<button type="button" data-action="spool-card" data-id="${esc(s.id)}">${esc(s.number)} <small>${Number(s.level)||0}%</small></button>`).join('')}${refillsOf(f).map(r=>`<button type="button" data-action="edit-refill" data-id="${esc(r.id)}">${esc(r.number)}</button>`).join('')||''}</div></div>`).join('')||empty(`Niets gevonden voor “${esc(q)}”.`);
  globalResults.classList.remove('hidden');
}
globalSearch.oninput=globalSearch.onfocus=renderGlobalSearch;

/* ---------- stickers ---------- */
function qrPayload(kind,number){return `filament-manager:${kind}:${number}`}
// QR-codes worden in de app zelf gemaakt en werken dus ook zonder internet.
function qrSvg(kind,number){
  const q=qrcode(0,'M');q.addData(qrPayload(kind,number));q.make();
  const n=q.getModuleCount(),m=3;let d='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+=`M${c+m} ${r+m}h1v1h-1z`;
  return `<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n+2*m} ${n+2*m}" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`;
}
const isRefillLabel=i=>String(i.kind).toLowerCase()==='refill';
function labelHtml(i){
  if(isRefillLabel(i))return `<div class="label refill-label">
    <div class="number">${esc(i.number)}</div>
    <div class="divider"></div>
    <div class="swatch" style="background:${esc(i.css)}"></div>
    <div class="material">${esc(i.category===i.type?i.type:`${i.category} ${i.type}`)}</div>
    <div class="color">${esc(i.color)}</div>
    <div class="ref">${i.reference?`Ref. ${esc(i.reference)}`:''}</div>
  </div>`;
  const inkColor=categoryColor(i.category);
  return `<div class="label spool-label">
    ${qrSvg(i.kind,i.number)}
    <div class="number">${esc(i.number)}</div>
    <div class="divider"></div>
    <div class="main" style="color:${inkColor}">${esc(i.category===i.type?i.type:`${i.category} ${i.type}`)}</div>
    <div class="line" style="color:${inkColor}">${esc(i.color)}</div>
    <div class="small" style="color:${inkColor}">${[i.supplier,i.reference&&`ref. ${i.reference}`].filter(Boolean).map(esc).join(', ')}</div>
  </div>`;
}

// Printers en browsers drukken soms iets te groot of te klein af. De correctie geldt alleen voor dit toestel.
const LABEL_SCALE_KEY='filament_manager_v12_stickerschaal';
function labelScale(){
  let v=1;try{v=Number(localStorage.getItem(LABEL_SCALE_KEY))||1}catch{}
  return v>=.7&&v<=1.3?v:1;
}
function renderLabelScale(){
  const v=labelScale();
  labelScaleStatus.textContent=v===1?'Nu: geen correctie op dit toestel.':`Nu: stickers worden op dit toestel op ${num(Math.round(v*1000)/10)}% afgedrukt.`;
  labelScaleReset.hidden=v===1;
}
labelScaleForm.onsubmit=e=>{
  e.preventDefault();
  const measured=Number(labelMeasured.value.trim().replace(',','.')),next=Math.round(labelScale()*70/measured*10000)/10000;
  if(!(measured>=55&&measured<=90)||next<.7||next>1.3)return alert('Vul de gemeten hoogte in millimeter in, bijvoorbeeld 74,5.');
  try{localStorage.setItem(LABEL_SCALE_KEY,next)}catch{return alert('De correctie kon niet bewaard worden op dit toestel.')}
  labelMeasured.value='';renderLabelScale();showAppToast('Correctie bewaard. Druk een sticker af om te controleren.');
};
labelScaleReset.onclick=()=>{try{localStorage.removeItem(LABEL_SCALE_KEY)}catch{}renderLabelScale();showAppToast('Correctie gewist.')};
renderLabelScale();
// Spoelen: 45 x 70 mm, 4 naast elkaar. Refills: 50 x 70 mm, 3 naast elkaar. Telkens 3 rijen op een A4.
const labelsPerSheet=kind=>kind==='spoel'?12:9;
function openLabelPrintWindow(items){
  if(!items.length)return false;
  const win=window.open('','_blank');
  if(!win){
    alert('Je browser houdt het afdrukvenster tegen. Sta pop-ups toe voor deze website en probeer opnieuw.');
    return false;
  }

  const sheets=[];
  for(const kind of ['spoel','refill']){
    const list=items.filter(x=>isRefillLabel(x)===(kind==='refill')),perSheet=labelsPerSheet(kind);
    for(let i=0;i<list.length;i+=perSheet)sheets.push(`<div class="sheet ${kind==='spoel'?'spools':'refills'}">${list.slice(i,i+perSheet).map(labelHtml).join('')}</div>`);
  }

  win.document.write(`<!doctype html>
  <html lang="nl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Filamentstickers</title>
    <style>
      *{box-sizing:border-box}
      @page{size:A4 portrait;margin:8mm}
      html,body{margin:0;padding:0;background:#fff}
      body{
        font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;
        color:#000;
        -webkit-print-color-adjust:exact;
        print-color-adjust:exact;
      }
      .sheet{
        display:grid;
        grid-auto-rows:70mm;
        gap:0;
        height:auto;
        min-height:0;
        align-items:start;
        align-content:start;
        justify-content:start;
      }
      .sheet{zoom:${labelScale()}}
      .sheet.spools{grid-template-columns:repeat(4,45mm);width:180mm}
      .sheet.refills{grid-template-columns:repeat(3,50mm);width:150mm}
      .sheet+.sheet{break-before:page;page-break-before:always}
      .label{
        width:100%;
        height:70mm;
        min-height:70mm;
        max-height:70mm;
        padding:2mm;
        border:1px dashed #555;
        background:#fff;
        color:#000;
        overflow:hidden;
        break-inside:avoid;
        page-break-inside:avoid;
        text-align:center;
      }
      .label .qr{
        display:block;
        width:30mm;
        height:30mm;
        margin:0 auto 1mm;
      }
      .number{font-size:27pt;font-weight:900;line-height:1;letter-spacing:0}
      .refill-label .number{color:#c00000;font-size:36pt;line-height:1;letter-spacing:-.5pt;margin:3mm 0;white-space:nowrap}
      .swatch{height:11mm;border:.4mm solid #000;border-radius:1mm;margin:3mm 1mm 2.5mm}
      .material{font-size:14pt;font-weight:800;line-height:1.12}
      .color{font-size:14pt;line-height:1.12}
      .ref{font-size:9pt;line-height:1.2;margin-top:2mm}
      .divider{border-top:1px solid #000;margin:.7mm 0}
      .main{font-size:14pt;font-weight:900;line-height:1.1}
      .line{font-size:14pt;font-weight:600;line-height:1.1;margin-top:.4mm}
      .small{font-size:9pt;line-height:1.15;margin-top:1mm}
      @media screen{
        body{padding:8mm;background:#eee}
        .sheet{background:#fff}
      }
      @media print{
        html,body{width:auto!important;height:auto!important;min-height:0!important;overflow:visible!important}
        body{background:#fff!important;padding:0!important;margin:0!important}
        .sheet{height:auto!important;min-height:0!important;margin:0!important;padding:0!important}
      }
    </style>
  </head>
  <body>
    ${sheets.join('')}
    <script>
      window.onload=()=>{
            setTimeout(()=>{
              window.print();
              // iPhone/iPad Safari geeft niet altijd een bruikbaar afterprint-event.
              // Zodra het printvenster opnieuw zichtbaar wordt, sluiten we het.
              const closeWhenBack=()=>{
                setTimeout(()=>{ try{ window.close(); }catch(e){} },150);
              };
              window.addEventListener('afterprint',closeWhenBack,{once:true});
              document.addEventListener('visibilitychange',()=>{
                if(document.visibilityState==='visible')closeWhenBack();
              },{once:true});
              window.addEventListener('focus',closeWhenBack,{once:true});
            },250);
      };
    <\/script>
  </body>
  </html>`);
  win.document.close();
  return true;
}
function printableLabel(item){
  const f=filament(item.filamentId);
  return {
    kind:item.kind,
    number:item.number,
    category:f?.category||'',
    type:f?.type||'',
    color:f?.color||'',
    css:colorCss(f),
    supplier:f?.supplier||f?.brand||'',
    reference:f?.supplierRef||''
  };
}

/* ---------- statistiek ---------- */
let statsMode='month';
let statsCursor=new Date();
statsCursor=new Date(statsCursor.getFullYear(),statsCursor.getMonth(),1);

function capFirst(s){s=String(s||'');return s?s.charAt(0).toUpperCase()+s.slice(1):s}
function statsRange(mode=statsMode,cursor=statsCursor){
  const y=cursor.getFullYear(),m=cursor.getMonth();
  if(mode==='month')return{start:new Date(y,m,1),end:new Date(y,m+1,1)};
  if(mode==='quarter'){
    const qm=Math.floor(m/3)*3;
    return{start:new Date(y,qm,1),end:new Date(y,qm+3,1)};
  }
  if(mode==='year')return{start:new Date(y,0,1),end:new Date(y+1,0,1)};
  return{start:null,end:null};
}
function statsEvents(mode=statsMode,cursor=statsCursor){
  const {start,end}=statsRange(mode,cursor);
  return (state.rollUsage||[]).filter(x=>{
    const d=new Date(x.date);
    return !Number.isNaN(d.getTime()) && (!start||d>=start) && (!end||d<end);
  });
}
function getStatsPeriodLabel(){
  const y=statsCursor.getFullYear(),m=statsCursor.getMonth();
  if(statsMode==='month')return capFirst(new Intl.DateTimeFormat('nl-BE',{month:'long',year:'numeric'}).format(statsCursor));
  if(statsMode==='quarter'){
    const qm=Math.floor(m/3)*3,q=Math.floor(qm/3)+1;
    const a=capFirst(new Intl.DateTimeFormat('nl-BE',{month:'long'}).format(new Date(y,qm,1)));
    const b=new Intl.DateTimeFormat('nl-BE',{month:'long'}).format(new Date(y,qm+2,1));
    return `Q${q} ${y}`+', '+`${a} tot ${b}`;
  }
  if(statsMode==='year')return String(y);
  return 'Totaal';
}
function sameCurrentStatsPeriod(){
  if(statsMode==='total')return true;
  const now=new Date();
  if(statsMode==='month')return statsCursor.getFullYear()===now.getFullYear()&&statsCursor.getMonth()===now.getMonth();
  if(statsMode==='quarter')return statsCursor.getFullYear()===now.getFullYear()&&Math.floor(statsCursor.getMonth()/3)===Math.floor(now.getMonth()/3);
  return statsCursor.getFullYear()===now.getFullYear();
}
function moveStatsPeriod(direction){
  if(statsMode==='month')statsCursor=new Date(statsCursor.getFullYear(),statsCursor.getMonth()+direction,1);
  else if(statsMode==='quarter')statsCursor=new Date(statsCursor.getFullYear(),statsCursor.getMonth()+3*direction,1);
  else if(statsMode==='year')statsCursor=new Date(statsCursor.getFullYear()+direction,0,1);
  renderStatistics();
}
function countCurrentRange(mode){
  const now=new Date();
  const cursor=new Date(now.getFullYear(),now.getMonth(),1);
  const {start,end}=statsRange(mode,cursor);
  return usageCountBetween(start,end);
}
function statsTimelineRows(events){
  const counts=new Map();
  const add=(key,label)=>{if(!counts.has(key))counts.set(key,{label,count:0});counts.get(key).count++};
  if(statsMode==='month'){
    events.forEach(x=>{const d=new Date(x.date);const key=`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;add(key,new Intl.DateTimeFormat('nl-BE',{day:'numeric',month:'short'}).format(d));});
    return [...counts.values()];
  }
  if(statsMode==='quarter'){
    const y=statsCursor.getFullYear(),qm=Math.floor(statsCursor.getMonth()/3)*3;
    const rows=[];
    for(let i=0;i<3;i++)rows.push({key:`${y}-${qm+i}`,label:capFirst(new Intl.DateTimeFormat('nl-BE',{month:'long'}).format(new Date(y,qm+i,1))),count:0});
    events.forEach(x=>{const d=new Date(x.date);const row=rows.find(r=>r.key===`${d.getFullYear()}-${d.getMonth()}`);if(row)row.count++});
    return rows;
  }
  if(statsMode==='year'){
    const y=statsCursor.getFullYear(),rows=[];
    for(let m=0;m<12;m++)rows.push({key:`${y}-${m}`,label:capFirst(new Intl.DateTimeFormat('nl-BE',{month:'long'}).format(new Date(y,m,1))),count:0});
    events.forEach(x=>{const d=new Date(x.date);const row=rows[d.getMonth()];if(row)row.count++});
    return rows;
  }
  events.forEach(x=>{const y=String(new Date(x.date).getFullYear());add(y,y)});
  return [...counts.entries()].sort((a,b)=>Number(a[0])-Number(b[0])).map(([,v])=>v);
}
// v11.0: grafieken zonder externe bibliotheken, gebaseerd op dezelfde verbruiksgegevens als de tabellen.
function statsBarChart(rows){
  if(!rows.length)return '<p class="note stats-empty">Geen gegevens voor deze periode.</p>';
  const top0=Math.max(1,...rows.map(r=>r.count)),steps=Math.min(3,top0),max=Math.ceil(top0/steps)*steps;
  // In de maandweergave worden alleen dagen met werkelijk verbruik getoond.
  const barWidth=rows.length>18?27:rows.length>10?46:60;
  const width=Math.max(560,rows.length*barWidth+40);
  const height=170, top=22, bottom=37, left=27, plotHeight=height-top-bottom;
  let svg=`<svg class="stats-bars-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Staafdiagram met ${rows.length} perioden" xmlns="http://www.w3.org/2000/svg">`;
  for(let i=0;i<=steps;i++){
    const y=top+plotHeight*(1-i/steps);
    svg+=`<line x1="${left}" y1="${y}" x2="${width-8}" y2="${y}" stroke="currentColor" stroke-opacity=".10"/><text x="${left-5}" y="${y+4}" text-anchor="end" font-size="10" fill="currentColor" opacity=".65">${max*i/steps}</text>`;
  }
  rows.forEach((r,i)=>{
    const slot=(width-left-10)/rows.length;
    const w=Math.min(46,slot*.6), x=left+i*slot+(slot-w)/2;
    const bh=r.count/max*plotHeight;
    const y=top+plotHeight-bh;
    const showLabel=rows.length<=12||i%Math.ceil(rows.length/10)===0||i===rows.length-1;
    svg+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(0,bh).toFixed(1)}" rx="3" class="bar"><title>${esc(r.label)}: ${r.count} rollen</title></rect>`;
    if(r.count)svg+=`<text x="${(x+w/2).toFixed(1)}" y="${Math.max(13,y-5).toFixed(1)}" text-anchor="middle" fill="currentColor" font-size="11">${r.count}</text>`;
    if(showLabel)svg+=`<text x="${(x+w/2).toFixed(1)}" y="${height-15}" text-anchor="middle" fill="currentColor" font-size="10">${esc(rows.length>12?r.label.replace(/\D/g,'').slice(0,2)||r.label:r.label.slice(0,8))}</text>`;
  });
  return svg+'</svg>';
}
function statsDonutChart(rows){
  if(!rows.length)return '<p class="note stats-empty">Geen gegevens voor deze periode.</p>';
  const total=rows.reduce((n,r)=>n+r[1],0);
  const circumference=2*Math.PI*41;
  let offset=0;
  const segments=rows.map(([label,value],i)=>{
    const fraction=value/total, dash=fraction*circumference;
    const circle=`<circle cx="55" cy="55" r="41" fill="none" stroke="${categoryColor(label)}" stroke-width="19" stroke-dasharray="${dash.toFixed(3)} ${(circumference-dash).toFixed(3)}" stroke-dashoffset="${(-offset).toFixed(3)}"><title>${esc(label)}: ${value} rollen</title></circle>`;
    offset+=dash;return circle;
  }).join('');
  const legend=rows.map(([label,value],i)=>`<div class="stats-legend-line"><span class="stats-legend-dot" style="background:${categoryColor(label)}"></span><span>${esc(label)}</span><strong>${value}</strong></div>`).join('');
  return `<div class="stats-donut-layout"><svg class="stats-donut" viewBox="0 0 110 110" role="img" aria-label="Verdeling over categorieën"><g transform="rotate(-90 55 55)">${segments}</g><text x="55" y="51" text-anchor="middle" font-weight="700" font-size="18" fill="currentColor">${total}</text><text x="55" y="65" text-anchor="middle" font-size="10" fill="currentColor">rollen</text></svg><div class="stats-legend">${legend}</div></div>`;
}
function renderStatistics(){
  statsMonthTotal.textContent=countCurrentRange('month');statsQuarterTotal.textContent=countCurrentRange('quarter');statsYearTotal.textContent=countCurrentRange('year');statsAllTotal.textContent=(state.rollUsage||[]).length;
  document.querySelectorAll('[data-stats-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.statsMode===statsMode);b.setAttribute('aria-pressed',b.dataset.statsMode===statsMode)});
  statsPeriodLabel.textContent=getStatsPeriodLabel();
  statsPrevBtn.hidden=statsNextBtn.hidden=statsMode==='total';statsNextBtn.disabled=sameCurrentStatsPeriod();
  const events=statsEvents().slice().sort((a,b)=>new Date(a.date)-new Date(b.date));
  statsPeriodTotal.textContent=events.length;statsPeriodSubtitle.textContent=`${events.length===1?'rol':'rollen'} verbruikt`;
  statsTimelineTitle.textContent=statsMode==='month'?'Verbruik per dag':statsMode==='total'?'Verbruik per jaar':'Verbruik per maand';
  $('statsTimelineChart').innerHTML=events.length?statsBarChart(statsTimelineRows(events)):empty('Geen verbruik in deze periode.');
  const count=key=>{const m=new Map();events.forEach(x=>{const k=key(x);m.set(k,(m.get(k)||0)+1)});return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'nl'))};
  $('statsCategoryChart').innerHTML=events.length?statsDonutChart(count(x=>x.category||'Onbekend')):empty('Geen verbruik in deze periode.');
  const detail=count(x=>[x.category||'',x.type||'',x.color||''].join('\u0001')),max=Math.max(1,...detail.map(r=>r[1]));
  $('statsDetailTable').innerHTML=detail.map(([k,n])=>{const [c,t,color]=k.split('\u0001');return `<div class="usage-line"><span>${filamentLabelHtml({category:c,type:t,color,hex:state.catalog.find(f=>f.category===c&&f.type===t&&f.color===color)?.hex})}</span><i style="--w:${n/max*100}%;--cat:${categoryColor(c)}"></i><strong>${n}</strong></div>`}).join('')||empty('Geen verbruik in deze periode.');
  $('statsUsageLog').innerHTML=events.slice().reverse().map(x=>`<div class="row"><div class="row-main"><strong>${esc(x.spoolNumber)} ${filamentLabelHtml({...x,hex:filament(x.filamentId)?.hex})}</strong><small>${when(x.date)}, ${esc(x.source||'op 100% gezet')}${x.refillNumber?` (${esc(x.refillNumber)})`:''}</small></div><div class="row-actions"><button type="button" data-action="delete-usage" data-id="${esc(x.id)}">Verwijderen</button></div></div>`).join('')||empty('Geen registraties in deze periode.');
}
function deleteRollUsage(id){
  const u=(state.rollUsage||[]).find(x=>x.id===id);if(!u)return;
  withUndo('Registratie verwijderd.',()=>{state.rollUsage=state.rollUsage.filter(x=>x.id!==id);log(`Verbruiksregistratie ${u.spoolNumber} verwijderd`,u.filamentId||null)});
}
document.querySelectorAll('[data-stats-mode]').forEach(b=>b.onclick=()=>{
  statsMode=b.dataset.statsMode;
  const now=new Date();
  statsCursor=new Date(now.getFullYear(),now.getMonth(),1);
  renderStatistics();
});
statsPrevBtn.onclick=()=>moveStatsPeriod(-1);
statsNextBtn.onclick=()=>{if(!sameCurrentStatsPeriod())moveStatsPeriod(1)};

/* ---------- alles samen ---------- */
function renderAll(){
  refreshDatalists();renderDashboard();renderBadges();renderSpoolScreen();renderRefillScreen();renderOrderList();renderOrders();renderStockOverview();renderCatalog();renderLibraries();renderLog();renderStatistics();renderSwap();renderBackupInfo();
  if(currentView==='detail')renderDetail();
  if(globalSearch.value.trim()&&!globalResults.classList.contains('hidden'))renderGlobalSearch();
}
function initClearableSearchFields(){
  document.querySelectorAll('.fm-search-field').forEach(field=>{
    const input=field.querySelector('input[data-clearable-search]');
    const clearButton=field.querySelector('.fm-clear-search');
    if(!input||!clearButton)return;
    const refresh=()=>{clearButton.hidden=input.value.length===0};
    input.addEventListener('input',refresh);
    input.addEventListener('change',refresh);
    clearButton.addEventListener('click',()=>{
      if(!input.value)return;
      input.value='';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus();
      refresh();
    });
    refresh();
  });
}
initClearableSearchFields();
copyDiagnosisBtn.onclick=async()=>{
  try{await navigator.clipboard.writeText(backupDiagnosis.textContent);showAppToast('Diagnose gekopieerd.')}catch{alert('Kopiëren lukt niet in deze browser. Selecteer de tekst en kopieer ze zelf.')}
};
let appToastTimer=null;
function showAppToast(message,undo){
  const toast=$('appToast');clearTimeout(appToastTimer);
  toast.replaceChildren(Object.assign(document.createElement('span'),{textContent:message}));
  if(undo){const b=Object.assign(document.createElement('button'),{type:'button',textContent:'Ongedaan maken'});b.onclick=()=>{toast.classList.remove('show');undo()};toast.append(b)}
  toast.classList.add('show');
  appToastTimer=setTimeout(()=>toast.classList.remove('show'),undo?8000:3500);
}
