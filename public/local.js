(()=>{
const el=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
function link(text,href){const a=el('a','',text);a.href=href;a.target='_blank';a.rel='noopener';return a}
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fmt=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-CA',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Toronto'});
const hasAPI=document.documentElement.hasAttribute('data-worker');
async function load(path){
  const res=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(18000)});
  if(!res.ok)throw Error('Could not load data');
  return res.json();
}
async function programs(){
  try{
    const {items,checked}=hasAPI
      ? await load('/api/programs').catch(()=>window.innovasivePrograms)
      : window.innovasivePrograms;
    const active=items.filter(e=>!e.end||e.end>=today()).sort((a,b)=>(a.date||'z').localeCompare(b.date||'z'));
    const agenda=$('#agenda');agenda.replaceChildren();
    if(!active.length)agenda.textContent='No upcoming dates confirmed. Check the local organizations below.';
    for(const item of active){
      const row=el('article','program'),box=el('div','datebox'),desc=el('div');
      if(item.date){
        const [year,month,day]=item.date.split('-');
        box.append(new Date(item.date+'T12:00:00Z').toLocaleString('en-CA',{month:'short'}),el('b','',String(+day)),year);
      }else box.textContent='Ongoing';
      const meta=el('small');
      meta.append(el('span','kind',item.kind),' · '+item.where);
      desc.append(meta,el('h3','',item.title),el('small','',item.org),el('p','',item.detail));
      const source=link('Program details',item.url);source.setAttribute('aria-label',item.title+' — program details');
      row.append(box,desc,source);agenda.append(row);
    }
    $('#lastCheck').textContent='Listings checked '+fmt(checked)+' · Toronto time';
  }catch{$('#agenda').textContent='Program dates are unavailable. Check the local organizations below.'}
}
programs();
const ids=[556361,54811,632667,914922,56061,60467], colours=['#b04c05','#5841b0','#c02074','#1261b7','#087044','#127785'];
const name=t=>species[ids.indexOf(t)].name;
const draft=$('#draft'), plant=$('#plant'), when=$('#when'), where=$('#where');
for(const s of species)plant.add(new Option(s.name,s.name));
let pinMap,pin,map,points,filterTaxon=0,observations=[],listMode=false;
const bounds=[[43.57,-79.64],[43.86,-79.11]];
function makeMap(id){
  const m=L.map(id,{scrollWheelZoom:false,zoomSnap:0.25,maxZoom:19,minZoom:5}).fitBounds(bounds,{padding:[5,5]});
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19}).addTo(m);
  let success=false;tiles.on('tileload',()=>{success=true});
  tiles.on('load',()=>{if(!success&&m.getSize().x>0){
    if(id==='map'){showList(true);$('#stamp').textContent+=' · Map tiles unavailable. Showing the list.'}
    else $('#locMsg').textContent='Map unavailable. Enter a location above.';
  }});
  L.control.scale({imperial:false}).addTo(m);
  return m;
}
function openDraft(s){
  if(dialog.open)dialog.close();
  if(s)plant.value=s.name;
  else if(filterTaxon&&plant.selectedIndex===0)plant.value=name(filterTaxon);
  when.max=today();if(!when.value)when.value=when.max;
  $('#copyMsg').textContent='';draft.showModal();draft.scrollTop=0;
  if(pinMap)pinMap.invalidateSize();
}
document.querySelectorAll('[data-draft]').forEach(b=>b.onclick=()=>openDraft(b.id==='fromNote'?current:null));
$('#cancelDraft').onclick=()=>draft.close();
function position(lat,lng){
  where.value=lat.toFixed(5)+', '+lng.toFixed(5);$('#locMsg').textContent='Check the location before copying.';
  if(pinMap){
    if(pin)pin.remove();
    pin=L.circleMarker([lat,lng],{color:'#173324',weight:3,fillColor:'#d6ed79',fillOpacity:1,radius:9}).addTo(pinMap);
    pinMap.panTo([lat,lng]);
  }
}
$('#choosePin').onclick=()=>{
  if(!window.L){$('#locMsg').textContent='Map unavailable. Enter a location above.';return}
  $('#pick').hidden=false;
  if(!pinMap){pinMap=makeMap('pinMap');pinMap.on('click',e=>position(e.latlng.lat,e.latlng.lng))}
  pinMap.invalidateSize();
  const xy=where.value.split(',').map(Number);
  if(xy.length===2&&Math.abs(xy[0])<=90&&Math.abs(xy[1])<=180){pinMap.setView(xy,15);position(...xy)}
};
where.oninput=()=>{if(pin)pin.remove();$('#locMsg').textContent=''};
$('#locate').onclick=()=>{
  const failed=()=>$('#locMsg').textContent='Location unavailable. Enter a place or choose a point on the map.';
  if(!navigator.geolocation)return failed();
  $('#locMsg').textContent='Finding your position…';
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
    if(!draft.open)return;
    position(c.latitude,c.longitude);
    if(pinMap)pinMap.setZoom(15);
    $('#locMsg').textContent='Estimated accuracy within '+Math.round(c.accuracy)+' m. Check before copying.';
  },failed,{timeout:12000,enableHighAccuracy:true});
};
$('#draftForm').oninput=()=>{$('#copyMsg').textContent='';$('#fallbackCopy').hidden=true};
$('#draftForm').onsubmit=async e=>{
  e.preventDefault();
  if(!where.value.trim()){where.focus();return}
  const value=['Suspected plant: '+plant.value,'Observed: '+when.value,'Location: '+where.value,$('#describe').value.trim()].filter(Boolean).join('\n');
  try{await navigator.clipboard.writeText(value);$('#copyMsg').textContent='Notes copied. Finish your report on one of the sites below.'}
  catch{const box=$('#fallbackCopy');box.value=value;box.hidden=false;box.select();$('#copyMsg').textContent='Select and copy these notes.'}
};
function observation(r){
  const d=el('div'),cc=r.license.toUpperCase().replaceAll('-',' ');
  const lic=r.license==='cc0'?'publicdomain/zero/1.0':'licenses/'+r.license.slice(3)+'/4.0';
  const by=el('small','',r.by+' · ');by.append(link(cc,'https://creativecommons.org/'+lic+'/'));
  d.append(el('strong','',name(r.taxon)),el('div','',fmt(r.date)),by);
  return d;
}
function source(r){return link('View on iNaturalist','https://www.inaturalist.org/observations/'+r.id)}
const status=$('#mapStatus');
function update(){
  const days=+$('#period').value;
  const cutoff=days?new Date(Date.parse(today())-86400000*(days-1)).toISOString().slice(0,10):'';
  const dated=observations.filter(r=>r.date>=cutoff);
  const rows=dated.filter(r=>!filterTaxon||r.taxon===filterTaxon);
  const key=$('#plant-key');
  key.replaceChildren();
  for(const [i,t] of [0,...ids].entries()){
    const b=el('button','plant-row');
    b.setAttribute('aria-pressed',String(t===filterTaxon));
    if(t){
      const img=el('img');img.src=small(species[i-1].photos[0]);img.alt='';
      const dot=el('span','keydot');dot.style.setProperty('--tone',colours[i-1]);b.append(img,dot);
    }
    b.append(t?name(t):'All plants',el('strong','',String(t?dated.filter(r=>r.taxon===t).length:dated.length)));
    b.onclick=()=>{filterTaxon=t;update();if(map&&!listMode)reset();key.children[i].focus({preventScroll:true})};
    key.append(b);
  }
  const list=$('#obsList');list.replaceChildren();list.scrollTop=0;
  points?.clearLayers();
  for(const r of rows){
    const line=el('div','record');line.append(observation(r),source(r));list.append(line);
    if(points){
      L.circleMarker([r.lat,r.lng],{radius:7,weight:1.6,color:'#fff',fillOpacity:.92,fillColor:colours[ids.indexOf(r.taxon)]})
        .bindPopup(()=>{const d=observation(r);d.append(source(r));return d}).addTo(points);
    }
  }
  status.textContent=rows.length?'':'No matching sightings in this sample. Try another plant or date range.';
}
function reset(){map?.fitBounds(bounds,{padding:[5,5]})}
function showList(show){
  listMode=show;$('#mapPane').hidden=show;$('#obsList').hidden=!show;
  $('#listMode').setAttribute('aria-pressed',String(show));$('#mapMode').setAttribute('aria-pressed',String(!show));
  if(!show)map?.invalidateSize();
}
$('#mapMode').onclick=()=>showList(false);$('#listMode').onclick=()=>showList(true);
$('#resetMap').onclick=reset;$('#period').onchange=update;
if(window.L){
  map=makeMap('map');points=L.layerGroup().addTo(map);
  new ResizeObserver(()=>{if(!listMode)map.invalidateSize()}).observe($('#map'));
}else{showList(true);$('#mapMode').disabled=true}
async function directSample(){
  const key='innovasive-public-sample-v1';
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.fetched>Date.now()-3600000 && Array.isArray(saved.records))return saved;
  }catch{}
  const {taxa,fetchTaxon}=window.innovasiveObservations;
  const groups=await Promise.all(taxa.map((id,i)=>new Promise(resolve=>setTimeout(resolve,i*500)).then(()=>fetchTaxon(id))));
  const sample={records:groups.flat(),fetched:Date.now(),fallback:false};
  try{localStorage.setItem(key,JSON.stringify(sample))}catch{}
  return sample;
}
async function refresh(){
  $('#refresh').disabled=true;$('#stamp').textContent='Checking iNaturalist…';
  try{
    let data=window.innovasiveSample;
    if(hasAPI)try{data=await load('/api/sightings')}catch{}
    if(!data||data.fallback){
      if(data&&!observations.length){
        observations=data.records.sort((a,b)=>b.date.localeCompare(a.date));update();
        $('#stamp').textContent='Showing saved observations while checking iNaturalist…';
      }
      try{data=await directSample()}catch{if(!data)throw Error('No sightings available')}
    }
    observations=data.records.sort((a,b)=>b.date.localeCompare(a.date));
    update();if(map&&!listMode){map.invalidateSize();reset()}
    const stamp=new Date(data.fetched).toLocaleString('en-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Toronto'});
    $('#stamp').textContent=(data.fallback?'Saved sample · ':'iNaturalist · ')+observations.length+' observations · Fetched '+stamp+' ET';
  }catch{
    $('#stamp').textContent='Could not refresh iNaturalist. Try again shortly.';
    if(!observations.length){status.textContent='Sightings unavailable';$('#plant-key').textContent='Try refreshing the data.'}
  }finally{$('#refresh').disabled=false}
}
$('#refresh').onclick=refresh;
refresh();
})();
