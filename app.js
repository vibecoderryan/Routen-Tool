'use strict';
const $=id=>document.getElementById(id);
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const colors=['#146653','#3569a9','#b03c45','#90621b','#7b4a9e','#007e92'];
const makeLine=(n=1)=>({id:uid(),name:'Linie '+n,color:colors[(n-1)%colors.length],points:[],road:null});
const fresh=()=>({version:1,id:uid(),title:'Mein Linienplan',center:[52.346,13.617],zoom:14,lines:[makeLine()],mode:'geo',labels:true,legend:true});
// Keep the version 1.0 storage namespace and JSON format compatible.
const STORAGE_PREFIX='linienatlas.project.v1.';
const THEME_KEY='routentool.theme.v1';
let savedProjects=[],inspectorOpen=window.innerWidth>850,currentTab='lines';
let p=fresh(),active=p.lines[0].id,adding=false,busy=false,osmOn=false,lastRoute=0;
const map=L.map('map',{minZoom:3,maxZoom:19,preferCanvas:false}).setView(p.center,p.zoom);
const tile=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>'});
tile.on('tileerror',()=>status('Karte online gerade nicht erreichbar; Zeichnung bleibt erhalten.'));
const layers=L.layerGroup().addTo(map);
const line=()=>p.lines.find(l=>l.id===active)||p.lines[0];
function status(s){$('status').textContent=s}
function dirty(){p.center=[map.getCenter().lat,map.getCenter().lng];p.zoom=map.getZoom();$('displayTitle').textContent=p.title}
function invalidateRoad(l){l.road=null}
function editPoint(l,idx,key,v){l.points[idx][key]=v;if(key==='lat'||key==='lng')invalidateRoad(l);render()}
function btn(txt,fn,cls=''){let b=document.createElement('button');b.textContent=txt;b.className=cls;b.onclick=fn;return b}
function makeSwatch(c){let s=document.createElement('span');s.className='swatch';s.style.background=c;return s}
function drawSidebar(){
 $('title').value=p.title;$('displayTitle').textContent=p.title;
 $('mode').value=p.mode;$('mapPrint').disabled=p.mode!=='geo';$('labels').checked=p.labels;$('legend').checked=p.legend;
 $('lines').replaceChildren();p.lines.forEach(l=>{let b=btn(l.name+' · '+l.points.length+' P.',()=>{active=l.id;render()},'line'+(active===l.id?' active':''));b.prepend(makeSwatch(l.color));$('lines').append(b)});
 let l=line();$('lineName').value=l.name;$('lineColor').value=l.color;$('delLine').disabled=p.lines.length===1;
 $('addPoint').setAttribute('aria-pressed',String(adding));
 $('selectTool').setAttribute('aria-pressed',String(!adding));
 $('map').classList.toggle('point-mode',adding);
 $('addPoint').disabled=p.mode!=='geo';$('undo').disabled=!l.points.length;$('toolUndo').disabled=!l.points.length;$('route').disabled=l.points.length<2||busy;$('clearRoute').disabled=!l.road;
 $('routeInfo').textContent=l.road?'Straßenroute · '+(l.road.distance/1000).toFixed(2)+' km · OSRM (PKW)':'Manuell · gerade Verbindungen zwischen den Punkten';
 $('points').replaceChildren();l.points.forEach((v,i)=>{
 let box=document.createElement('div');box.className='point';let input=document.createElement('input');input.type='text';input.value=v.name;input.maxLength=80;input.setAttribute('aria-label','Name von Punkt '+(i+1));input.onchange=()=>editPoint(l,i,'name',input.value);box.append(input);
 let r=document.createElement('div');r.className='row';
 let label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=v.station;check.onchange=()=>editPoint(l,i,'station',check.checked);label.append(check,' Station');r.append(label);
 for(let [t,d] of [['↑',-1],['↓',1]]){let b=btn(t,()=>{[l.points[i],l.points[i+d]]=[l.points[i+d],l.points[i]];invalidateRoad(l);render()});b.disabled=i+d<0||i+d>=l.points.length;b.title=d<0?'Nach oben':'Nach unten';r.append(b)}
 r.append(btn('×',()=>{l.points.splice(i,1);invalidateRoad(l);render()},'danger'));box.append(r);$('points').append(box)
 });
}
function coords(l){return l.road?.coordinates||l.points.map(v=>[v.lat,v.lng])}
function drawMap(){
 layers.clearLayers();for(let l of p.lines){
 if(l.points.length>1)L.polyline(coords(l),{color:l.color,weight:active===l.id?7:5,opacity:.94,lineJoin:'round',interactive:false}).addTo(layers);
 l.points.forEach((v,i)=>{
 const icon=L.divIcon({className:v.station?'custom-station':'custom-waypoint',iconSize:v.station?[17,17]:[11,11],iconAnchor:v.station?[8,8]:[5,5]});
 let m=L.marker([v.lat,v.lng],{icon,draggable:l.id===active,bubblingMouseEvents:false,title:v.name}).addTo(layers);
 const elem=m.getElement();if(elem)elem.style.borderColor=l.color;
 m.on('dragend',()=>{let pos=m.getLatLng();v.lat=pos.lat;v.lng=pos.lng;invalidateRoad(l);render();status('Punkt verschoben – ggf. Straßenroute erneut berechnen.')});
 m.on('click',()=>{if(active!==l.id){active=l.id;render()}});
 if(p.labels&&v.station&&v.name){let text=document.createElement('span');text.textContent=v.name;m.bindTooltip(text,{permanent:true,direction:'right',offset:[12,0],className:'station-label'});}
 })
 }
 $('mapLegend').replaceChildren();if(p.legend)p.lines.forEach(l=>{let s=document.createElement('span');s.append(makeSwatch(l.color),document.createTextNode(l.name));$('mapLegend').append(s)});
 $('mapLegend').hidden=!p.legend||p.mode!=='geo';
}
const NS='http://www.w3.org/2000/svg';
function sv(name,attrs={},str){let el=document.createElementNS(NS,name);for(let [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(str!=null)el.textContent=str;return el}
function makeDiagram(mode=p.mode){
 const width=1100,height=760,pad=110,top=125,bottom=160;
 const w=width-2*pad,h=height-top-bottom;
 const all=p.lines.flatMap(l=>[...l.points.map(v=>[v.lat,v.lng]),...(mode==='geo'?coords(l):[])].map(v=>L.CRS.EPSG3857.project(L.latLng(v[0],v[1]))));
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;for(const v of all){xmin=Math.min(xmin,v.x);xmax=Math.max(xmax,v.x);ymin=Math.min(ymin,v.y);ymax=Math.max(ymax,v.y)}if(!all.length){xmin=ymin=0;xmax=ymax=1}
 const scale=Math.min(w/Math.max(1,xmax-xmin),h/Math.max(1,ymax-ymin));const cx=(xmin+xmax)/2,cy=(ymin+ymax)/2;
 const xy=v=>{let a=L.CRS.EPSG3857.project(L.latLng(v.lat,v.lng));return [width/2+(a.x-cx)*scale,top+h/2-(a.y-cy)*scale]};
 let svg=sv('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':p.title});
 svg.append(sv('rect',{width,height,fill:'#fff'}),sv('rect',{x:0,y:0,width,height:7,fill:'#146653'}),sv('text',{x:44,y:53,'font-size':34,'font-weight':750,'font-family':'Arial, sans-serif',fill:'#142c35'},p.title),sv('text',{x:45,y:86,'font-size':15,'font-family':'Arial, sans-serif',fill:'#43645d'},(mode==='45'?'45°-Schema · nicht maßstabsgetreu':mode==='geo'?'Geografischer Verlauf · ohne Kartenhintergrund':'Minimalistische Darstellung · vereinfacht')));
 if(!all.length)svg.append(sv('text',{x:width/2,y:height/2,'text-anchor':'middle',fill:'#648078', 'font-size':22},'Noch keine Punkte. In der Karte beginnen.'));
 const occupied=[];
 for(let l of p.lines){
 let pts=(mode==='geo'?coords(l).map(c=>({lat:c[0],lng:c[1]})):l.points).map(xy);if(pts.length>1){
 let path=[pts[0]];for(let i=1;i<pts.length;i++){let [ax,ay]=pts[i-1],[bx,by]=pts[i];if(mode==='45'){let dx=bx-ax,dy=by-ay,d=Math.min(Math.abs(dx),Math.abs(dy));if(d>0&&Math.abs(Math.abs(dx)-Math.abs(dy))>.1)path.push(Math.abs(dx)>Math.abs(dy)?[bx-Math.sign(dx)*d,ay]:[ax,by-Math.sign(dy)*d]);}path.push(pts[i])}
 svg.append(sv('polyline',{points:path.map(v=>v.join(',')).join(' '),fill:'none',stroke:'#fff','stroke-width':15,'stroke-linecap':'round','stroke-linejoin':'round'}),sv('polyline',{points:path.map(v=>v.join(',')).join(' '),fill:'none',stroke:l.color,'stroke-width':9,'stroke-linecap':'round','stroke-linejoin':'round'}))
 }}
 for(let l of p.lines)l.points.forEach((v,i)=>{let [x,y]=xy(v);if(!v.station)return;svg.append(sv('circle',{cx:x,cy:y,r:8,fill:'white',stroke:l.color,'stroke-width':4}));if(p.labels&&v.name){let words=v.name.match(/.{1,24}(?:\s|$)|.{1,24}/g)||[v.name];let label=v.name.length>42?v.name.slice(0,39)+'…':v.name;let tw=Math.max(32,label.length*7.5);let candidates=[[x+13,y-12],[x-tw-13,y-12],[x+13,y+23],[x-tw-13,y+23],[x-tw/2,y-26]];let loc=candidates.find(([a,b])=>a>=30&&a+tw<width-30&&b>top-20&&b<height-bottom+20&&!occupied.some(o=>a<o[2]&&a+tw>o[0]&&b-15<o[3]&&b+3>o[1]))||candidates[0];occupied.push([loc[0],loc[1]-16,loc[0]+tw,loc[1]+4]);svg.append(sv('text',{x:loc[0],y:loc[1],'font-family':'Arial,sans-serif','font-size':14,'font-weight':700,fill:'#142c35',stroke:'#fff','stroke-width':4,'paint-order':'stroke'},label))}});
 if(p.legend){let x=44,y=height-105;p.lines.slice(0,18).forEach(l=>{let w=42+Math.min(l.name.length*8,210);if(x+w>width-30){x=44;y+=25}svg.append(sv('line',{x1:x,y1:y-5,x2:x+24,y2:y-5,stroke:l.color,'stroke-width':7,'stroke-linecap':'round'}),sv('text',{x:x+34,y,'font-size':14,'font-family':'Arial,sans-serif',fill:'#193e35'},l.name.length>26?l.name.slice(0,23)+'…':l.name));x+=w+20})}
 svg.append(sv('line',{x1:44,y1:height-45,x2:width-44,y2:height-45,stroke:'#d9e3e1'}),sv('text',{x:44,y:height-23,'font-size':12,'font-family':'Arial,sans-serif',fill:'#41615a'},'Routen Tool · © OpenStreetMap-Mitwirkende · Routing: OSRM · Nur Planungsdarstellung'));return svg
}
function drawDiagram(){$('diagram').replaceChildren(makeDiagram(p.mode))}
function render(){dirty();drawSidebar();$('map').hidden=p.mode!=='geo';$('diagram').hidden=p.mode==='geo';$('modeBadge').textContent=p.mode==='geo'?'GEOGRAFISCH':p.mode==='45'?'45°-SCHEMA':'MINIMALISTISCH';if(p.mode==='geo'){if(!$('editor').hidden)map.invalidateSize();drawMap()}else{drawMap();drawDiagram()}updatePosition()}
map.on('moveend',()=>{dirty();$('lat').value=map.getCenter().lat.toFixed(5);$('lng').value=map.getCenter().lng.toFixed(5);updatePosition()});
map.on('click',e=>{if(!adding)return;let l=line();if(l.points.length>=100){status('Maximal 100 Punkte pro Linie.');return}l.points.push({id:uid(),name:'Punkt '+(l.points.length+1),lat:e.latlng.lat,lng:e.latlng.lng,station:true});invalidateRoad(l);render();status('Punkt hinzugefügt.')});
$('title').onchange=()=>{p.title=$('title').value.trim()||'Mein Linienplan';render()};
$('lineName').onchange=()=>{line().name=$('lineName').value.trim()||'Linie';render()};
$('lineColor').oninput=()=>{line().color=$('lineColor').value;drawMap();drawDiagram();drawSidebar()};
$('addLine').onclick=()=>{if(p.lines.length>=18){status('Maximal 18 Linien.');return}let l=makeLine(p.lines.length+1);p.lines.push(l);active=l.id;render()};
$('delLine').onclick=()=>{if(p.lines.length>1&&confirm('Aktive Linie mit allen Punkten löschen?')){p.lines=p.lines.filter(l=>l.id!==active);active=p.lines[0].id;render()}};
$('addPoint').onclick=()=>{adding=!adding;render();status(adding?'Auf Karte tippen, um Punkte hinzuzufügen.':'Punktmodus beendet.');if(adding&&window.innerWidth<851)setInspector(false)};
$('undo').onclick=()=>{let l=line();l.points.pop();invalidateRoad(l);render()};
$('mode').onchange=()=>{p.mode=$('mode').value;adding=false;render();status(p.mode==='geo'?'Geografische Koordinaten':'Schematisch – Straßenverlauf bewusst vereinfacht.')};
$('osm').onchange=()=>{if($('osm').checked&&!osmOn){if(!confirm('Online-Karte: Dein Browser sendet Kartenausschnitt und IP-Adresse an OpenStreetMap. Fortfahren?')){$('osm').checked=false;return}osmOn=true;tile.addTo(map);$('blankHint').hidden=true}else{osmOn=false;map.removeLayer(tile);$('blankHint').hidden=false}};
$('labels').onchange=()=>{p.labels=$('labels').checked;render()};$('legend').onchange=()=>{p.legend=$('legend').checked;render()};
$('openPlace').onclick=()=>{try{let raw=$('placeLink').value.trim(),lat,lng,zoom=15;let pair=raw.match(/^(-?[0-9]+(?:\.[0-9]+)?)\s*[,; ]\s*(-?[0-9]+(?:\.[0-9]+)?)$/);if(pair){lat=Number(pair[1]);lng=Number(pair[2])}else{let u=new URL(raw);if(!['www.openstreetmap.org','openstreetmap.org'].includes(u.hostname))throw Error('Bitte OpenStreetMap-Kartenlink verwenden.');let m=u.hash.match(/^#map=(\d+)\/(-?[0-9.]+)\/(-?[0-9.]+)/);if(m){zoom=Number(m[1]);lat=Number(m[2]);lng=Number(m[3])}else{let a=u.searchParams.get('mlat'),b=u.searchParams.get('mlon');if(a===null||b===null)throw Error('Link ohne Kartenkoordinaten.');lat=Number(a);lng=Number(b)}}if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180)throw Error('Ungültige Koordinaten.');p.mode='geo';render();map.setView([lat,lng],Math.max(3,Math.min(19,zoom)));status('Ausschnitt übernommen.');if(window.innerWidth<851)setInspector(false)}catch(e){status(e.message)}};
$('go').onclick=()=>{let lat=Number($('lat').value),lng=Number($('lng').value);if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180){status('Ungültige Koordinaten.');return}p.mode='geo';render();map.setView([lat,lng],15);if(window.innerWidth<851)setInspector(false)};
$('fit').onclick=()=>{let a=p.lines.flatMap(l=>[...l.points.map(v=>[v.lat,v.lng]),...coords(l)]);if(a.length){p.mode='geo';render();map.fitBounds(a,{padding:[70,70],maxZoom:17})}};
$('clearRoute').onclick=()=>{invalidateRoad(line());render();status('Gerade Verbindungen aktiv.')};
$('route').onclick=async()=>{let l=line();if(l.points.length<2||busy)return;if(l.points.length>25){status('OSRM-Demo: höchstens 25 Punkte je Berechnung.');return}
 if(!confirm('Die Koordinaten dieser Linie werden zur PKW-Routenberechnung direkt aus deinem Browser an den öffentlichen OSRM-Demoserver gesendet. Keine vertraulichen Einsatzorte verwenden. Fortfahren?'))return;
 if(Date.now()-lastRoute<1200){status('Bitte kurz warten.');return}lastRoute=Date.now();
 let signature=JSON.stringify(l.points.map(v=>[v.lat,v.lng]));busy=true;drawSidebar();status('Straßenroute wird berechnet …');try{
 const controller=new AbortController();let timeout=setTimeout(()=>controller.abort(),15000);
 let response;try{const path=l.points.map(v=>v.lng.toFixed(6)+','+v.lat.toFixed(6)).join(';');response=await fetch('https://router.project-osrm.org/route/v1/driving/'+path+'?overview=full&geometries=geojson&steps=false',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})}finally{clearTimeout(timeout)}
 let a=await response.json();if(!response.ok)throw Error(a.error||'HTTP '+response.status);if(a.code!=='Ok'||!a.routes?.[0]?.geometry?.coordinates?.length)throw Error(a.code||'Keine Route');
 if(!p.lines.includes(l)||signature!==JSON.stringify(l.points.map(v=>[v.lat,v.lng])))throw Error('Punkte wurden während der Berechnung geändert');
 let r=a.routes[0];if(!Number.isFinite(r.distance)||!Array.isArray(r.geometry.coordinates)||!r.geometry.coordinates.every(c=>Array.isArray(c)&&c.length>=2&&c.slice(0,2).every(Number.isFinite)))throw Error('Ungültige Routingantwort'); l.road={coordinates:r.geometry.coordinates.map(c=>[c[1],c[0]]),distance:r.distance};status('Straßenroute berechnet. Stationspunkte bleiben an ihrer gewählten Position.');
 }catch(e){status('Keine neue Straßenroute: '+e.message+'. Manuell weiterarbeiten oder erneut versuchen.')}finally{busy=false;render()}
};
function validate(d){
 if(!d||d.version!==1||!Array.isArray(d.lines)||d.lines.length<1||d.lines.length>18)throw Error('Ungültiges Projektformat');
 if(!Array.isArray(d.center)||d.center.length!==2||!d.center.every(Number.isFinite)||Math.abs(d.center[0])>85||Math.abs(d.center[1])>180)throw Error('Ungültiger Kartenmittelpunkt');
 const ids=new Set();for(let l of d.lines){if(typeof l.name!=='string'||l.name.length>60||typeof l.id!=='string'||ids.has(l.id)||!/^#[0-9a-f]{6}$/i.test(l.color)||!Array.isArray(l.points)||l.points.length>100)throw Error('Ungültige Linie');ids.add(l.id);for(let v of l.points)if(typeof v.name!=='string'||v.name.length>80||typeof v.station!=='boolean'||!Number.isFinite(v.lat)||!Number.isFinite(v.lng)||Math.abs(v.lat)>85||Math.abs(v.lng)>180)throw Error('Ungültiger Punkt');if(l.road&&(!Array.isArray(l.road.coordinates)||l.road.coordinates.length>100000||!l.road.coordinates.every(c=>Array.isArray(c)&&c.length===2&&c.every(Number.isFinite)&&Math.abs(c[0])<=85&&Math.abs(c[1])<=180)||!Number.isFinite(l.road.distance)))throw Error('Ungültige Routenlinie')}
 if(typeof d.title!=='string'||d.title.length>100)throw Error('Ungültiger Titel');d.id=typeof d.id==='string'&&/^[a-zA-Z0-9-]{1,70}$/.test(d.id)?d.id:uid();d.mode=['geo','minimal','45'].includes(d.mode)?d.mode:'geo';d.zoom=Math.max(3,Math.min(19,Number(d.zoom)||14));d._revision=Number.isInteger(d._revision)&&d._revision>=0?d._revision:0;d.labels=d.labels!==false;d.legend=d.legend!==false;return d
}
function activate(d){p=validate(d);active=p.lines[0].id;adding=false;$('map').hidden=p.mode!=='geo';$('diagram').hidden=p.mode==='geo';showEditor();map.setView(p.center,p.zoom);render();status('Projekt geöffnet.');updatePosition()}
function download(blob,ext){let a=document.createElement('a');let url=URL.createObjectURL(blob);a.href=url;a.download=(p.title.replace(/[^\p{L}\p{N} _-]/gu,'_')||'Routen Tool')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('download').onclick=()=>{dirty();download(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),'.json')};
$('file').onchange=async()=>{try{let f=$('file').files[0];if(!f)return;if(f.size>5000000)throw Error('Datei größer als 5 MB');let d=validate(JSON.parse(await f.text()));if(confirm('Aktuellen Plan durch diese Datei ersetzen?'))activate(d)}catch(e){status('Import: '+e.message);$('libraryStatus').textContent='Import: '+e.message}finally{$('file').value=''}};
$('svgExport').onclick=()=>{let s=makeDiagram(p.mode);download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(s)],{type:'image/svg+xml;charset=utf-8'}),'.svg')};
$('print').onclick=()=>{document.body.classList.remove('map-print');drawDiagram();window.print()};
$('mapPrint').onclick=()=>{if(p.mode!=='geo')return;let el=$('map'),rect=el.getBoundingClientRect();document.body.style.setProperty('--map-w',rect.width+'px');document.body.style.setProperty('--map-h',rect.height+'px');document.body.style.setProperty('--map-scale',String(Math.min(1040/rect.width,570/rect.height)));document.body.classList.add('map-print');window.print();};
window.addEventListener('afterprint',()=>document.body.classList.remove('map-print'));
$('new').onclick=()=>{if(confirm('Neuen Plan erstellen? Ungespeicherte Änderungen gehen verloren.'))activate(fresh())};
function refresh(){
 try{
  const select=$('projects'),old=select.value,projects=[];
  for(let i=0;i<localStorage.length;i++){let key=localStorage.key(i);if(!key?.startsWith(STORAGE_PREFIX))continue;try{let d=validate(JSON.parse(localStorage.getItem(key)));if(key===STORAGE_PREFIX+d.id)projects.push(d)}catch{}}
  select.replaceChildren(new Option('Projekt wählen …',''));
  projects.sort((a,b)=>a.title.localeCompare(b.title,'de')).forEach(d=>select.append(new Option(d.title,d.id)));
  select.value=old;savedProjects=projects;drawProjectGrid();$('libraryStatus').textContent='';
 }catch(e){status('Browserspeicher nicht verfügbar. JSON-Export funktioniert weiterhin.');$('libraryStatus').textContent='Browserspeicher nicht verfügbar. JSON-Import und -Export sind weiterhin möglich.';savedProjects=[];drawProjectGrid()}
}
function save(){
 dirty();
 try{
  const key=STORAGE_PREFIX+p.id,prior=localStorage.getItem(key);
  const revision=prior?validate(JSON.parse(prior))._revision:0;
  if(prior&&revision!==(p._revision||0))throw Error('Version geändert. Bitte neu laden oder als Kopie speichern.');
  const next={...p,_revision:revision+1};
  const json=JSON.stringify(next);
  if(new Blob([json]).size>5000000)throw Error('Projekt größer als 5 MB');
  localStorage.setItem(key,json);p._revision=next._revision;
  refresh();$('projects').value=p.id;status('Projekt in diesem Browser gespeichert.');
 }catch(e){status('Speichern fehlgeschlagen: '+(e.name==='QuotaExceededError'?'Browserspeicher voll':e.message)+' · JSON exportieren.')}
}
$('save').onclick=save;
$('copy').onclick=()=>{if(confirm('Plan unter neuer Projekt-ID als Kopie in diesem Browser speichern?')){p.id=uid();p._revision=0;p.title=(p.title.slice(0,90)+' (Kopie)');render();save()}};
$('load').onclick=()=>{let id=$('projects').value;if(!id)return;if(!confirm('Gespeicherten Plan laden? Ungespeicherte Änderungen gehen verloren.'))return;try{let raw=localStorage.getItem(STORAGE_PREFIX+id);if(!raw)throw Error('Projekt nicht gefunden');activate(JSON.parse(raw))}catch(e){status('Laden fehlgeschlagen: '+e.message)}};
window.addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(STORAGE_PREFIX))refresh()});
window.addEventListener('beforeprint',()=>{if(!document.body.classList.contains('map-print'))drawDiagram()});
// The dashboard is separate from the current editor; returning to it does not discard unsaved work.
function updatePosition(){
 const center=map.getCenter();
 $('mapPosition').textContent=p.mode==='geo'?center.lat.toFixed(4)+'°, '+center.lng.toFixed(4)+'° · Zoom '+map.getZoom():'Schematisch · nicht maßstabsgetreu';
}
function showEditor(){
 const wasHidden=$('editor').hidden,center=[...p.center],zoom=p.zoom;
 $('dashboard').hidden=true;$('editor').hidden=false;
 $('navEditor').setAttribute('aria-current','page');$('navProjects').removeAttribute('aria-current');
 setInspector(inspectorOpen);
 if(wasHidden&&p.mode==='geo'){map.invalidateSize({animate:false});map.setView(center,zoom,{animate:false})}
 requestAnimationFrame(()=>{if(!$('editor').hidden&&p.mode==='geo'){map.invalidateSize({animate:false});drawMap()}});
}
function showDashboard(){
 $('editor').hidden=true;$('dashboard').hidden=false;
 $('navProjects').setAttribute('aria-current','page');$('navEditor').removeAttribute('aria-current');
 refresh();
}
function setInspector(open){
 inspectorOpen=!!open;$('editor').classList.toggle('inspector-closed',!inspectorOpen);
 $('toggleInspector').setAttribute('aria-expanded',String(inspectorOpen));
 $('inspector').inert=!inspectorOpen;
 requestAnimationFrame(()=>{if(!$('editor').hidden&&p.mode==='geo')map.invalidateSize({animate:false})});
}
const tabs={lines:['tabLines','linesPanel'],map:['tabMap','mapPanel'],output:['tabExport','outputPanel']};
function openPanel(name,open=true){
 currentTab=name;
 for(const [key,[button,panel]] of Object.entries(tabs)){
  $(button).setAttribute('aria-selected',String(name===key));$(panel).hidden=name!==key;
 }
 if(open)setInspector(true);
}
function applyTheme(mode){
 const dark=mode==='dark';document.documentElement.dataset.theme=dark?'dark':'light';
 $('theme').textContent=dark?'☀ Hell':'☾ Dunkel';
 $('theme').setAttribute('aria-label',dark?'Zum hellen Design wechseln':'Zum dunklen Design wechseln');
 document.querySelector('meta[name=theme-color]').content=dark?'#151c26':'#f6f7fa';
 try{localStorage.setItem(THEME_KEY,dark?'dark':'light')}catch{}
}
function thumbnail(project){
 const c=document.createElement('canvas');c.width=480;c.height=270;c.className='project-preview';c.setAttribute('aria-hidden','true');
 const g=c.getContext('2d');if(!g)return c;
 g.fillStyle='#eef1f4';g.fillRect(0,0,480,270);g.strokeStyle='#e3e7ed';g.lineWidth=1;
 for(let i=0;i<480;i+=24){g.beginPath();g.moveTo(i,0);g.lineTo(i,270);g.stroke()}
 for(let i=0;i<270;i+=24){g.beginPath();g.moveTo(0,i);g.lineTo(480,i);g.stroke()}
 const lines=project.lines.map(l=>({l,points:coords(l).filter(v=>v.every(Number.isFinite))}));
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const latScale=Math.max(.08,Math.cos(project.center[0]*Math.PI/180));
 for(const {points} of lines)for(const [lat,lng] of points){const x=lng*latScale;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,lat);maxY=Math.max(maxY,lat)}
 if(!Number.isFinite(minX)){
  g.fillStyle='#64748b';g.font='17px system-ui';g.textAlign='center';g.fillText('Noch keine Wegpunkte',240,140);return c;
 }
 const scale=Math.min(410/Math.max(1e-8,maxX-minX),200/Math.max(1e-8,maxY-minY)),cx=(maxX+minX)/2,cy=(maxY+minY)/2;
 const xy=([lat,lng])=>[240+(lng*latScale-cx)*scale,135-(lat-cy)*scale];
 for(const {l,points} of lines){
  g.lineCap='round';g.lineJoin='round';
  if(points.length>1){g.beginPath();points.forEach((v,i)=>{const [x,y]=xy(v);i?g.lineTo(x,y):g.moveTo(x,y)});g.strokeStyle='#fff';g.lineWidth=10;g.stroke();g.strokeStyle=l.color;g.lineWidth=5;g.stroke()}
  for(const point of l.points){const [x,y]=xy([point.lat,point.lng]);g.beginPath();g.arc(x,y,point.station?5:3,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.strokeStyle=l.color;g.lineWidth=2;g.stroke()}
 }
 return c;
}
function drawProjectGrid(){
 const grid=$('projectGrid'),query=$('searchProjects').value.trim().toLocaleLowerCase('de');
 const matches=savedProjects.filter(d=>d.title.toLocaleLowerCase('de').includes(query));
 grid.replaceChildren();$('projectCount').textContent=matches.length===1?'1 Projekt':matches.length+' Projekte';
 if(!matches.length){
  const empty=document.createElement('div');empty.className='empty-state';
  const heading=document.createElement('strong');heading.textContent=query?'Keine passenden Projekte':'Noch keine gespeicherten Projekte';
  const msg=document.createElement('span');msg.textContent=query?'Probiere einen anderen Suchbegriff.':'Erstelle einen neuen Plan oder importiere eine JSON-Projektdatei.';
  empty.append(heading,msg);grid.append(empty);return;
 }
 for(const d of matches){
  const card=btn('',()=>openSaved(d.id),'project-card');card.setAttribute('aria-label',d.title+' öffnen');
  const meta=document.createElement('span');meta.className='project-meta';
  const name=document.createElement('strong');name.textContent=d.title;
  const detail=document.createElement('small');const points=d.lines.reduce((a,l)=>a+l.points.length,0);
  detail.textContent=d.lines.length+(d.lines.length===1?' Linie':' Linien')+' · '+points+(points===1?' Punkt':' Punkte');
  meta.append(name,detail);card.append(thumbnail(d),meta);grid.append(card);
 }
}
function openSaved(id){
 if(!confirm('Gespeicherten Plan laden? Ungespeicherte Änderungen gehen verloren.'))return;
 try{const raw=localStorage.getItem(STORAGE_PREFIX+id);if(!raw)throw Error('Projekt nicht gefunden');activate(JSON.parse(raw));$('projects').value=id}
 catch(e){$('libraryStatus').textContent='Laden fehlgeschlagen: '+e.message;status('Laden fehlgeschlagen: '+e.message)}
}
$('home').onclick=showDashboard;$('navProjects').onclick=showDashboard;$('navEditor').onclick=showEditor;
$('dashNew').onclick=()=>$('new').click();
$('dashImport').onclick=$('editorImport').onclick=()=>$('file').click();
$('searchProjects').oninput=drawProjectGrid;
$('theme').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
$('toggleInspector').onclick=()=>setInspector(!inspectorOpen);
$('closeInspector').onclick=()=>setInspector(false);
for(const [name,[button]] of Object.entries(tabs))$(button).onclick=()=>openPanel(name);
$('toolMap').onclick=()=>openPanel('map');$('toolExport').onclick=$('exportPanel').onclick=()=>openPanel('output');
$('toolLine').onclick=()=>{$('addLine').click();if(window.innerWidth>850)openPanel('lines')};
$('toolUndo').onclick=()=>$('undo').click();
$('selectTool').onclick=()=>{adding=false;render();status('Auswahl aktiv – Karte verschieben oder Wegpunkte bearbeiten.')};
window.matchMedia('(max-width: 850px)').addEventListener('change',e=>setInspector(!e.matches));
try{applyTheme(localStorage.getItem(THEME_KEY)==='dark'?'dark':'light')}catch{applyTheme('light')}
openPanel(currentTab,false);setInspector(inspectorOpen);render();updatePosition();showDashboard();
