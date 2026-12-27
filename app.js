'use strict';
const $=id=>document.getElementById(id);
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const colors=['#146653','#3569a9','#b03c45','#90621b','#7b4a9e','#007e92'];
const makeLine=(n=1,layerId='layer-base')=>({id:uid(),name:'Linie '+n,color:colors[(n-1)%colors.length],points:[],road:null,layerId,groupId:null,width:5,opacity:1,dash:'solid',profile:'car',segments:[],arrows:false,numbered:false,endpoints:false,parallelOffset:0});
const fresh=()=>RTPlan.normalize({version:1,id:uid(),title:'Mein Linienplan',center:[52.346,13.617],zoom:14,lines:[makeLine()],mode:'geo',labels:true,legend:true,layers:[RTModel.newLayer('layer-base','Zeichnung')],objects:[],snapGrid:false,snapObjects:false,basemap:RTBasemap.normalize(null)});
// Keep the version 1.0 storage namespace and JSON format compatible.
const STORAGE_PREFIX='linienatlas.project.v1.';
const THEME_KEY='routentool.theme.v1';
let savedProjects=[],inspectorOpen=window.innerWidth>850,currentTab='lines';
let p=fresh(),active=p.lines[0].id,adding=false,busy=false,lastRoute=0;
const map=L.map('map',{minZoom:3,maxZoom:19,preferCanvas:false,zoomAnimation:false}).setView(p.center,p.zoom);
const tile=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>'});
tile.on('tileerror',()=>status('Karte online gerade nicht erreichbar; Zeichnung bleibt erhalten.'));
const layers=L.layerGroup().addTo(map);
const basemap=new RTBasemapController({map,tile,container:$('map'),onState:updateBasemapState});
let paletteKey='';
const paletteInputs={land:'baseLand',water:'baseWater',green:'baseGreen',building:'baseBuilding',road:'baseRoad',label:'baseLabel'};
function updateBasemapState({state,message,kind,configured}){
 $('basemapStatus').textContent=message;
 $('activateBasemap').hidden=!['consent','error'].includes(state);
 $('activateBasemap').textContent=state==='error'?'Karte erneut laden':'Onlinekarte aktivieren';
 $('blankHint').hidden=kind!=='blank'||configured!=='blank';
 $('basemapNotice').hidden=!['loading','consent','error','warning'].includes(state);
 $('basemapNotice').textContent=message;
 $('map').classList.toggle('has-vector',kind==='vector');
}
function drawBasemapUI(){
 const v=p.basemap;
 $('basemapStyle').value=v.style;
 $('baseLabelToggle').hidden=RTBasemap.kind(v)!=='vector'||v.style==='nolabels';
 $('baseLabels').checked=v.labels;
 $('palettePanel').hidden=v.style!=='custom';
 const key=JSON.stringify(v.palette);
 if(paletteKey!==key){for(const [k,id] of Object.entries(paletteInputs))$(id).value=v.palette[k];paletteKey=key}
 const kind=RTBasemap.kind(v);
 $('basemapSource').textContent=kind==='blank'?'Keine Kartenkacheln; zeichnen mit geografischen Koordinaten auf dem Raster.':kind==='raster'?'OpenStreetMap-Standardkacheln. Farben und Beschriftungen sind fest in der Karte enthalten.':'Vektorkarte: OpenFreeMap / OpenMapTiles / OpenStreetMap · WebGL und Internet erforderlich.';
}
function refreshBasemap(){
 basemap.refresh(p.basemap,!$('editor').hidden&&p.mode==='geo');
}
function approveBasemap(v){
 const kind=RTBasemap.kind(v);if(basemap.isAllowed(v))return true;
 const msg=kind==='raster'?'Die Online-Standardkarte sendet Kartenausschnitt und IP-Adresse an OpenStreetMap. Fortfahren?':'Die Vektorkarte lädt MapLibre von UNPKG sowie OpenStreetMap-basierte Kartendaten von OpenFreeMap. IP-Adresse und Kartenausschnitt werden dabei übermittelt. Fortfahren?';
 if(!confirm(msg))return false;
 basemap.authorize(kind);return true;
}
const line=()=>p.lines.find(l=>l.id===active)||p.lines[0];
function status(s){$('status').textContent=s}
function dirty(){p.center=[map.getCenter().lat,map.getCenter().lng];p.zoom=map.getZoom();$('displayTitle').textContent=p.title}
function invalidateRoad(l){RTRoute.sync(l,uid)}
function editPoint(l,idx,key,v){if(!canEdit(l))return;record();l.points[idx][key]=v;if(key==='lat'||key==='lng')invalidateRoad(l);render()}
function btn(txt,fn,cls=''){let b=document.createElement('button');b.textContent=txt;b.className=cls;b.onclick=fn;return b}
function makeSwatch(c){let s=document.createElement('span');s.className='swatch';s.style.background=c;return s}
// Drawing state and history (documents stay on the original project/revision).
let activeLayer=p.layers[0].id,selected=new Set(),multi=false,tool='select',draft=[],past=[],future=[];
const layerOf=id=>p.layers.find(x=>x.id===id);
const currentLayer=()=>layerOf(activeLayer)||p.layers[0];
const canEdit=x=>RTModel.editable(p,x);
const canDraw=()=>currentLayer().visible&&!currentLayer().locked;
const chosen=()=>RTModel.allItems(p).filter(x=>selected.has(x.id)&&canEdit(x));
const getObject=()=>chosen().length===1&&chosen()[0].type?chosen()[0]:null;
const dashValue=x=>x.dash==='dash'?'10 6':x.dash==='dot'?'2 6':null;
function snapshot(){return JSON.stringify(p)}
function record(){
 past.push(snapshot());if(past.length>40)past.shift();
 while(past.length>1&&past.reduce((a,s)=>a+s.length,0)>12_000_000)past.shift();
 future=[];updateHistoryButtons();
}
function updateHistoryButtons(){$('historyUndo').disabled=!past.length;$('historyRedo').disabled=!future.length}
function restoreHistory(stack,to){
 if(!stack.length)return;
 const revision=p._revision,id=p.id,center=p.center,zoom=p.zoom;
 const next=JSON.parse(stack.pop());to.push(snapshot());next._revision=revision;next.id=id;next.center=center;next.zoom=zoom;
 p=validate(next);active=p.lines.some(l=>l.id===active)?active:p.lines[0].id;
 if(!layerOf(activeLayer))activeLayer=p.layers[0].id;
 selected=new Set([...selected].filter(id=>RTModel.allItems(p).some(x=>x.id===id&&canEdit(x))));
 tool='select';adding=false;draft=[];render();status(to===future?'Rückgängig gemacht.':'Wiederholt.');
}
function selectItem(id,add=multi){
 const ids=RTModel.groupSelection(p,selected,id);if(!ids.length)return;
 if(!add)selected.clear();
 if(add&&ids.every(x=>selected.has(x)))ids.forEach(x=>selected.delete(x));else ids.forEach(x=>selected.add(x));
 const item=RTModel.allItems(p).find(x=>x.id===id);
 if(item){activeLayer=item.layerId;if(!item.type)active=item.id}
 render();
}
function switchTool(name){
 if(name!=='select'&&p.mode!=='geo'){status('Zeichnen ist in der geografischen Ansicht möglich.');return}
 if(name!=='select'&&!canDraw()&&name!=='point'){status('Aktive Ebene ist gesperrt oder ausgeblendet.');return}
 if(name==='point'&&!canEdit(line())){status('Diese Linie ist gesperrt oder ausgeblendet.');return}
 if(tool===name&&name!=='select')name='select';
 tool=name;adding=name==='point';draft=[];
 if(name!=='select'){selected.clear();if(window.innerWidth<=850)setInspector(false)}
 render();
 const msgs={select:'Auswahl aktiv. Objekte anklicken oder in der Liste auswählen.',point:'Auf Karte tippen, um Wegpunkte hinzuzufügen.',polygon:'Mindestens drei Eckpunkte setzen, dann „Fertig“.',building:'Zwei gegenüberliegende Ecken setzen.',arrow:'Startpunkt und Pfeilspitze setzen.',text:'Auf die Karte tippen, um Text zu platzieren.',symbol:'Auf die Karte tippen, um das Symbol zu platzieren.'};
 status(msgs[name]);
}
function fillLayerSelect(el,value,allowLocked=false){
 el.replaceChildren();
 for(const l of [...p.layers].reverse()){
  const opt=new Option(l.name+(l.locked?' (gesperrt)':l.visible?'':' (ausgeblendet)'),l.id);
  opt.disabled=!allowLocked&&(!l.visible||l.locked)&&l.id!==value;el.append(opt);
 }
 el.value=value;
}
function drawLayersUI(){
 if(!layerOf(activeLayer))activeLayer=p.layers[0].id;
 $('layerList').replaceChildren();
 for(let i=p.layers.length-1;i>=0;i--){
  const l=p.layers[i],row=document.createElement('div');row.className='layer-entry'+(l.id===activeLayer?' active':'');
  const label=btn(l.name,()=>{activeLayer=l.id;draft=[];if(!canDraw()){tool='select';adding=false}render();status('Aktive Ebene: '+l.name)});row.append(label);
  const visibility=btn(l.visible?'◉':'○',()=>{record();l.visible=!l.visible;if(l.id===activeLayer){draft=[];tool='select';adding=false}render()});visibility.title=l.visible?'Ebene ausblenden':'Ebene einblenden';visibility.setAttribute('aria-label',visibility.title+' '+l.name);row.append(visibility);
  const lock=btn(l.locked?'🔒':'🔓',()=>{record();l.locked=!l.locked;if(l.id===activeLayer){draft=[];tool='select';adding=false}render()});lock.title=l.locked?'Ebene entsperren':'Ebene sperren';lock.setAttribute('aria-label',lock.title+' '+l.name);row.append(lock);
  for(const [text,delta] of [['↑',1],['↓',-1]]){
   const b=btn(text,()=>{record();[p.layers[i],p.layers[i+delta]]=[p.layers[i+delta],p.layers[i]];render()});b.disabled=i+delta<0||i+delta>=p.layers.length;b.title=delta>0?'Nach vorne':'Nach hinten';row.append(b);
  }
  $('layerList').append(row);
 }
 $('layerName').value=currentLayer().name;$('deleteLayer').disabled=p.layers.length===1||currentLayer().locked||RTModel.itemsInLayer(p,activeLayer).length>0;
 $('addLayer').disabled=p.layers.length>=32;
 fillLayerSelect($('lineLayer'),line().layerId);
 fillLayerSelect($('selectionLayer'),activeLayer);
}
function drawObjectsUI(){
 const valid=new Set(chosen().map(x=>x.id));selected=new Set([...selected].filter(x=>valid.has(x)));
 const list=$('objectList');list.replaceChildren();
 for(const item of RTModel.allItems(p)){
  const row=document.createElement('div');row.className='object-entry'+(selected.has(item.id)?' active':'');
  const b=btn(item.name||RTModel.names[item.type],()=>selectItem(item.id));b.disabled=!canEdit(item);
  b.prepend(makeSwatch(item.color));row.append(b);
  const info=document.createElement('small');info.textContent=layerOf(item.layerId).locked?'Gesperrt':!layerOf(item.layerId).visible?'Ausgebl.':item.groupId?'Gruppe':item.type?RTModel.names[item.type]:'Linie';
  row.append(info);list.append(row);
 }
 const count=chosen().length,one=getObject();
 $('selectionInfo').textContent=count?count+' ausgewählt – verschieben, gruppieren oder bearbeiten.':'Keine Objekte ausgewählt.';
 $('multiSelect').setAttribute('aria-pressed',String(multi));
 $('groupObjects').disabled=count<2;$('ungroupObjects').disabled=!chosen().some(x=>x.groupId);
 $('duplicateObjects').disabled=!count;$('deleteObjects').disabled=!count;$('copyObjects').disabled=!count;$('pasteObjects').disabled=!clipboard.length||!canDraw();
 $('moveSelectionLayer').disabled=!count;
 $('objectProperties').hidden=!one;
 if(one){
  $('objectName').value=one.name;$('objectText').value=one.text;$('objectSymbol').value=one.symbol;$('objectColor').value=one.color;$('objectFill').value=one.fill;$('objectWidth').value=one.width;$('objectOpacity').value=Math.round(one.opacity*100);$('objectFillOpacity').value=Math.round(one.fillOpacity*100);$('objectSize').value=one.size;$('objectDash').value=one.dash;$('objectFont').value=one.font||'sans-serif';$('objectAngle').value=one.angle||0;$('objectFontLabel').hidden=one.type!=='text';$('objectAngleLabel').hidden=!['symbol','text'].includes(one.type);
  const area=['polygon','building'].includes(one.type);
  $('objectTextLabel').hidden=one.type!=='text';$('objectSymbolLabel').hidden=one.type!=='symbol';$('objectFillLabel').hidden=!area;$('objectFillOpacityLabel').hidden=!area;$('objectSizeLabel').hidden=!['symbol','text'].includes(one.type);
 }
}
function drawToolsUI(){
 const tools={select:'selectTool',point:'addPoint',polygon:'toolPolygon',building:'toolBuilding',arrow:'toolArrow',text:'toolText',symbol:'toolSymbol'};
 for(const [name,id] of Object.entries(tools)){
  $(id).setAttribute('aria-pressed',String(name===tool));
  $(id).disabled=name!=='select'&&(p.mode!=='geo'||(name==='point'?!canEdit(line()):!canDraw()));
 }
 $('map').classList.toggle('point-mode',tool!=='select');
 $('map').classList.toggle('snap-grid',p.snapGrid);
 $('snapGrid').checked=p.snapGrid;$('snapObjects').checked=p.snapObjects;
 $('drawingActions').hidden=tool==='select'||p.mode!=='geo';
 $('drawingHint').textContent=tool==='routeEdit'?'Manueller Verlauf · Knickpunkte setzen':tool==='polygon'?draft.length+' Eckpunkte · mindestens 3':tool==='building'||tool==='arrow'?draft.length+' / 2 Punkte':tool==='point'?'Wegpunkte setzen':'Position wählen';
 $('cancelShape').textContent=tool==='routeEdit'?'Beenden':'Abbrechen';$('finishShape').hidden=tool!=='polygon';$('finishShape').disabled=draft.length<3;
 updateHistoryButtons();
}
function clampCoord(v){return [Math.max(-85,Math.min(85,v[0])),Math.max(-180,Math.min(180,v[1]))]}
function snapCoord(v,excludeId=null){
 let pt=map.latLngToContainerPoint(v),closest=null,best=12;
 if(p.snapObjects){
  for(const item of RTModel.ordered(p)){if(item.id===excludeId||(excludeId instanceof Set&&excludeId.has(item.id)))continue;for(const pos of RTModel.positions(item)){
   const q=map.latLngToContainerPoint(pos),dist=Math.hypot(q.x-pt.x,q.y-pt.y);
   if(dist<best){best=dist;closest=pos}
  }}
  for(const pos of draft){const q=map.latLngToContainerPoint(pos),dist=Math.hypot(q.x-pt.x,q.y-pt.y);if(dist<best){best=dist;closest=pos}}
 }
 if(closest)return [...closest];
 if(p.snapGrid){let q=map.containerPointToLatLng([Math.round(pt.x/28)*28,Math.round(pt.y/28)*28]);return clampCoord([q.lat,q.lng])}
 return clampCoord([v.lat,v.lng]);
}
function finishObject(){
 if(tool==='polygon'&&draft.length<3)return;
 if(!canDraw()||p.objects.length>=500){status('Ebene nicht verfügbar oder Objektlimit erreicht.');return}
 const points=tool==='building'?RTModel.rectangle(draft[0],draft[1]):draft;
 if(!points.length||points.some(x=>!RTModel.validCoord(x)))return;
 if((tool==='building'||tool==='arrow')&&draft[0][0]===draft[1][0]&&draft[0][1]===draft[1][1]){status('Bitte zwei verschiedene Punkte setzen.');draft.pop();render();return}
 if(tool==='building'&&(draft[0][0]===draft[1][0]||draft[0][1]===draft[1][1])){status('Bitte zwei gegenüberliegende Ecken setzen.');draft.pop();render();return}
 if(tool==='symbol'&&$('newSymbol').value==='custom'&&!newImageData){status('Bitte zuerst ein Bild auswählen.');return}record();const item=RTModel.newObject(uid(),tool,activeLayer,points,{text:$('newText').value.trim(),symbol:$('newSymbol').value});
 if(item.symbol==='custom')item.image=newImageData;item.font='sans-serif';item.angle=0;p.objects.push(item);tool='select';adding=false;draft=[];selected=new Set([item.id]);render();
 if(window.innerWidth>850)openPanel('objects');status(item.name+' hinzugefügt.');
}
function handleMapClick(e){
 if(tool==='routeEdit'){addBend(e);return}if(tool==='select'){if(!multi&&selected.size){selected.clear();render()}return}
 if(tool==='point'){
  let l=line();if(!canEdit(l)||l.points.length>=100){status('Linie gesperrt oder maximal 100 Punkte erreicht.');return}
  const [lat,lng]=snapCoord(e.latlng);record();l.points.push({id:uid(),name:'Punkt '+(l.points.length+1),lat,lng,station:true});invalidateRoad(l);render();status('Punkt hinzugefügt.');return;
 }
 if(!canDraw())return;
 const pos=snapCoord(e.latlng);if(draft.length&&pos.every((v,i)=>v===draft[draft.length-1][i]))return;
 if(draft.length>=100)return;draft.push(pos);
 if(['text','symbol'].includes(tool)||(['building','arrow'].includes(tool)&&draft.length===2)){finishObject();return}
 render();
}
function setObjectValue(key,value){
 let o=getObject();if(!o||!canEdit(o))return;if(key==='name')value=value.trim()||RTModel.names[o.type];if(o[key]===value)return;record();o[key]=value;render();
}
function moveSelected(dy,dx){
 const list=chosen();const ids=new Set(list.map(x=>x.id));if(list.some(x=>!x.type&&x.points.some(v=>RTRoute.linked(p,v).some(y=>!ids.has(y.line.id)))))return false;if(!list.length||!list.every(x=>RTModel.positions(x).every(([y,x])=>RTModel.validCoord([y+dy,x+dx]))))return false;
 if(list.some(x=>!x.type&&x.segments.some(s=>s.mode==='manual'&&s.geometry?.some(([y,x])=>!RTRoute.validCoord([y+dy,x+dx])))))return false;record();list.forEach(item=>RTModel.moveItem(item,dy,dx));return true;
}

let segmentIndex=0,routeLineSeen='',junctionLineId='',junctionSourceId='',junctionTargetId='';
let activeRoutingController=null;
const selectedSegment=()=>line().segments[segmentIndex]||null;
function updateRouteUI(){
 const l=line(),can=canEdit(l);
 if(routeLineSeen!==l.id){routeLineSeen=l.id;segmentIndex=0;junctionSourceId='';junctionTargetId='';junctionLineId='';if(tool==='routeEdit')tool='select'}
 if(segmentIndex>=l.segments.length)segmentIndex=Math.max(0,l.segments.length-1);
 const select=$('routeLine');select.replaceChildren();for(const item of p.lines)select.append(new Option(item.name,item.id));select.value=l.id;
 $('routeProfile').value=l.profile;$('routeProfile').disabled=!can;
 const info=RTRoute.summary(l);$('routeDistance').textContent=RTRoute.format(info.distance)+(info.pending?' (ca.)':'');
 $('routeInfo').textContent=l.segments.length?info.computed+' berechnet · '+info.manual+' manuell · '+info.pending+' offen'+(info.pending?' (offene Abschnitte: direkte Entfernung)':''):'Mindestens zwei Wegpunkte setzen.';
 $('route').disabled=!can||busy||!l.segments.some(s=>s.mode==='auto');
 $('clearRoute').disabled=!can||!l.segments.some(s=>s.mode==='auto'&&s.geometry);
 const sections=$('segmentSelect');sections.replaceChildren();
 l.segments.forEach((s,i)=>sections.append(new Option((i+1)+'. '+(l.points[i].name||'Punkt')+' → '+(l.points[i+1].name||'Punkt'),String(i))));
 sections.value=String(segmentIndex);sections.disabled=!l.segments.length;
 const s=selectedSegment();$('segmentProperties').hidden=!s;
 if(s){
  $('segmentMode').value=s.mode;$('segmentMode').disabled=!can;$('segmentInherit').checked=!s.color;$('segmentInherit').disabled=!can;
  $('segmentColorLabel').hidden=!s.color;$('segmentColor').value=s.color||l.color;$('segmentColor').disabled=!can;
  $('segmentDistance').textContent=RTRoute.format(RTRoute.distanceOf(l,segmentIndex))+' · '+(s.mode==='manual'?'manuell gezeichnet':s.geometry?'berechnet – '+(s.source==='foot'?'Fuß':s.source==='legacy'?'Altprojekt':'Auto'):'noch nicht berechnet');
  $('segmentRoute').disabled=!can||busy||s.mode!=='auto';$('segmentEdit').disabled=!can||p.mode!=='geo'||busy;
  $('segmentEdit').textContent=tool==='routeEdit'?'Verlauf bearbeiten beenden':'Verlauf manuell bearbeiten';
  $('segmentStraight').disabled=!can;$('bendList').replaceChildren();
  if(s.mode==='manual'&&s.geometry?.length>2){
   for(let i=1;i<s.geometry.length-1;i++){const row=document.createElement('div');row.className='route-bend';row.append(document.createTextNode('Knick '+i));const b=btn('×',()=>{if(!canEdit(l))return;record();let path=RTRoute.segmentPath(l,segmentIndex).map(v=>[...v]);path.splice(i,1);RTRoute.manualGeometry(l,segmentIndex,path);render()});b.disabled=!can;b.title='Knick entfernen';row.append(b);$('bendList').append(row)}
  }
 }
 for(const [id,key] of [['routeArrows','arrows'],['routeNumbered','numbered'],['routeEndpoints','endpoints']]){$(id).checked=l[key];$(id).disabled=!can}
 $('routeOffset').value=l.parallelOffset;$('routeOffset').disabled=!can;
 const source=$('junctionSource');source.replaceChildren();
 for(const [i,v] of l.points.entries())source.append(new Option((i+1)+'. '+v.name+(v.nodeId?' · verbunden':''),v.id));
 if(!l.points.some(v=>v.id===junctionSourceId))junctionSourceId=l.points[0]?.id||'';source.value=junctionSourceId;
 const other=p.lines.filter(x=>x.id!==l.id&&x.points.length);if(!other.some(x=>x.id===junctionLineId))junctionLineId=other[0]?.id||'';
 const ls=$('junctionLine');ls.replaceChildren();for(const x of other)ls.append(new Option(x.name,x.id));ls.value=junctionLineId;
 const target=other.find(x=>x.id===junctionLineId),ts=$('junctionTarget');ts.replaceChildren();
 for(const [i,v] of (target?.points||[]).entries())ts.append(new Option((i+1)+'. '+v.name,v.id));
 if(!target?.points.some(v=>v.id===junctionTargetId))junctionTargetId=target?.points[0]?.id||'';ts.value=junctionTargetId;
 const a=l.points.find(v=>v.id===junctionSourceId),b=target?.points.find(v=>v.id===junctionTargetId);
 $('branchRoute').disabled=!can||!a||!canDraw()||p.lines.length>=18;
 $('linkRoutes').disabled=!can||!a||!b||!canEdit(target);$('unlinkRoute').disabled=!can||!a?.nodeId;
}
function routeChange(fn){
 if(!canEdit(line()))return;
 record();fn(line());render();
}
function editCurrentSegment(){
 const l=line();if(!canEdit(l)||!selectedSegment()||p.mode!=='geo'||busy)return;
 if(tool==='routeEdit'){tool='select';render();status('Abschnittsbearbeitung beendet.');return}
 record();RTRoute.manualEdit(l,segmentIndex);tool='routeEdit';adding=false;draft=[];selected.clear();if(window.innerWidth<=850)setInspector(false);render();status('Abschnitt manuell bearbeiten: Knickpunkte setzen oder Griffe verschieben.');
}
function addBend(e){
 const l=line(),s=selectedSegment();if(!s||!canEdit(l)||s.mode!=='manual')return;
 const path=RTRoute.segmentPath(l,segmentIndex).map(v=>[...v]);if(path.length>=62){status('Maximal 60 Knickpunkte je manuellem Abschnitt.');return}
 const pos=snapCoord(e.latlng),screen=v=>{const a=map.latLngToContainerPoint(v);return [a.x,a.y]};
 const index=RTRoute.nearestEdge(path.map(screen),screen(pos));
 if(pos.every((x,j)=>x===path[index][j])||pos.every((x,j)=>x===path[index+1][j]))return;
 record();path.splice(index+1,0,pos);RTRoute.manualGeometry(l,segmentIndex,path);render();
}
function routeSignature(l){return JSON.stringify([l.profile,l.points.map(v=>[v.id,v.lat,v.lng]),l.segments.map(s=>[s.from,s.to,s.mode,s.geometry,s.source,s.distance])])}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function calculateRouting(single=null){
 const l=line();if(!canEdit(l)||busy||l.points.length<2)return;
 const groups=RTRoute.groups(l,single);
 if(!groups.length){status('Keine automatischen Abschnitte ausgewählt.');return}
 if(groups.length>4||groups.some(([a,b])=>b-a+2>25)){
  status('Pro Berechnung maximal 4 zusammenhängende Gruppen mit je 25 Wegpunkten. Einzelabschnitte separat berechnen.');return;
 }
 if(!confirm((l.profile==='foot'?'Fußgänger':'Auto')+'-Routing: '+groups.length+' Anfrage(n) an FOSSGIS (routing.openstreetmap.de). Koordinaten und IP-Adresse werden übermittelt und können protokolliert werden. Keine vertraulichen Orte verwenden. Fortfahren?'))return;
 const signature=routeSignature(l),results=[];busy=true;drawSidebar();
 try{
  for(const [a,b] of groups){
   if(!p.lines.includes(l)||!canEdit(l)||routeSignature(l)!==signature)throw Error('Route wurde während der Berechnung verändert.');
   const wait=Math.max(0,1200-(Date.now()-lastRoute));if(wait)await delay(wait);
   if(!p.lines.includes(l)||!canEdit(l)||routeSignature(l)!==signature)throw Error('Route wurde während der Berechnung verändert.');
   lastRoute=Date.now();status('Route wird berechnet ('+(results.length+1)+'/'+groups.length+') …');
   const points=l.points.slice(a,b+2).map(RTRoute.loc);
   const controller=new AbortController();activeRoutingController=controller;
   const timeout=setTimeout(()=>controller.abort(),20000);
   try{
    const response=await fetch(RTRoute.requestURL(l.profile,points),{signal:controller.signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});
    if(!response.ok)throw Error('Routingservice: HTTP '+response.status);
    const data=await response.json();results.push({a,legs:RTRoute.parseResponse(data,points,l.profile)});
   }finally{clearTimeout(timeout);activeRoutingController=null}
  }
  if(!p.lines.includes(l)||!canEdit(l)||routeSignature(l)!==signature)throw Error('Route wurde während der Berechnung verändert.');
  const replacing=new Set(results.flatMap(r=>r.legs.map((_,i)=>r.a+i)));
  const size=l.segments.reduce((n,s,i)=>n+(replacing.has(i)?0:s.geometry?.length||0),0)+results.reduce((n,r)=>n+r.legs.reduce((a,s)=>a+s.geometry.length,0),0);
  if(size>120000)throw Error('Routenverlauf zu groß.');
  record();for(const r of results)r.legs.forEach((leg,i)=>Object.assign(l.segments[r.a+i],leg));status('Automatische Abschnitte berechnet. Manuelle Abschnitte bleiben unverändert.');
 }catch(e){status('Keine neue Route: '+(e.message||'Verbindung fehlgeschlagen')+'. Vorhandene Verläufe bleiben erhalten.')}
 finally{busy=false;render()}
}
function changeActiveRoute(id){
 const found=p.lines.find(l=>l.id===id);if(!found)return;active=found.id;activeLayer=found.layerId;segmentIndex=0;tool='select';adding=false;draft=[];render();
}
function sourcePoint(){const l=line(),v=l.points.find(x=>x.id===junctionSourceId);return v?{line:l,point:v}:null}
function targetPoint(){const l=p.lines.find(x=>x.id===junctionLineId),v=l?.points.find(x=>x.id===junctionTargetId);return v?{line:l,point:v}:null}

function drawSidebar(){
 $('title').value=p.title;$('displayTitle').textContent=p.title;
 $('mode').value=p.mode;$('mapPrint').disabled=p.mode!=='geo';$('labels').checked=p.labels;$('legend').checked=p.legend;
 $('lines').replaceChildren();p.lines.forEach(l=>{let b=btn(l.name+' · '+l.points.length+' P.',()=>{active=l.id;activeLayer=l.layerId;selectItem(l.id,false);render()},'line'+(active===l.id?' active':''));b.prepend(makeSwatch(l.color));$('lines').append(b)});
 let l=line();$('lineName').value=l.name;$('lineColor').value=l.color;$('delLine').disabled=p.lines.length===1||!canEdit(l);$('lineName').disabled=!canEdit(l);$('lineColor').disabled=!canEdit(l);$('lineLayer').disabled=!canEdit(l);$('lineWidth').disabled=!canEdit(l);$('lineDash').disabled=!canEdit(l);$('lineOpacity').disabled=!canEdit(l);$('lineWidth').value=l.width;$('lineRound').checked=l.round!==false;$('lineRound').disabled=!canEdit(l);$('lineDash').value=l.dash;$('lineOpacity').value=Math.round(l.opacity*100);
 $('undo').disabled=!l.points.length||!canEdit(l);
 $('points').replaceChildren();l.points.forEach((v,i)=>{
 let box=document.createElement('div');box.className='point';let input=document.createElement('input');input.type='text';input.value=v.name;input.disabled=!canEdit(l);input.maxLength=80;input.setAttribute('aria-label','Name von Punkt '+(i+1));input.onchange=()=>editPoint(l,i,'name',input.value);box.append(input);
 let r=document.createElement('div');r.className='row';
 let label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=v.station;check.disabled=!canEdit(l);check.onchange=()=>editPoint(l,i,'station',check.checked);label.append(check,' Station');r.append(label);
 for(let [t,d] of [['↑',-1],['↓',1]]){let b=btn(t,()=>{if(!canEdit(l))return;record();[l.points[i],l.points[i+d]]=[l.points[i+d],l.points[i]];invalidateRoad(l);render()});b.disabled=!canEdit(l)||i+d<0||i+d>=l.points.length;b.title=d<0?'Nach oben':'Nach unten';r.append(b)}
 let remove=btn('×',()=>{if(!canEdit(l))return;record();l.points.splice(i,1);invalidateRoad(l);render()},'danger');remove.disabled=!canEdit(l);r.append(remove);box.append(r);$('points').append(box)
 });
 drawLayersUI();drawObjectsUI();updateRouteUI();drawToolsUI();drawBasemapUI();drawPlanUI();
}
function coords(l){return RTRoute.coords(l)}
function paneFor(item){
 const index=p.layers.findIndex(l=>l.id===item.layerId),name='rt-layer-'+index;
 let pane=map.getPane(name);if(!pane)pane=map.createPane(name);
 pane.style.zIndex=String(410+index*5);return name;
}
function arrowShape(color,size,angle){
 const icon=sv('svg',{viewBox:'0 0 32 32',width:size,height:size,style:'transform:rotate('+angle+'deg);overflow:visible'});
 icon.append(sv('path',{d:'M 4 5 L 30 16 L 4 27 L 10 16 Z',fill:color}));return icon;
}
function symbolShape(symbol,color,size,opacity=1,image=null,angle=0){
 const icon=sv('svg',{viewBox:'0 0 32 32',width:size,height:size,opacity});
 const attrs={fill:color,stroke:'#fff','stroke-width':1.5};
 if(symbol==='circle')icon.append(sv('circle',{...attrs,cx:16,cy:16,r:13}));
 else if(symbol==='square')icon.append(sv('rect',{...attrs,x:3,y:3,width:26,height:26,rx:2}));
 else if(symbol==='diamond')icon.append(sv('polygon',{...attrs,points:'16,1 31,16 16,31 1,16'}));
 else if(symbol==='triangle')icon.append(sv('polygon',{...attrs,points:'16,2 30,29 2,29'}));
 else if(symbol==='custom'&&RTPlan.image(image))icon.append(sv('image',{href:image,width:32,height:32,preserveAspectRatio:'xMidYMid meet'}));
 else if(symbol==='cross')icon.append(sv('path',{...attrs,d:'M12 2H20V12H30V20H20V30H12V20H2V12H12Z'}));
 else {
 const marks={stage:'♪',wc:'WC',food:'♨',parking:'P',stop:'H',road:'↔',exit:'↗',aid:'+',assembly:'⇢',house:'⌂',power:'ϟ'};
 icon.append(sv('rect',{...attrs,x:1,y:1,width:30,height:30,rx:5}),sv('text',{x:16,y:22,'text-anchor':'middle','font-size':symbol==='wc'?13:21,'font-weight':700,'font-family':'Arial, sans-serif',fill:'#fff'},marks[symbol]||'?'));
 }if(angle)for(const child of icon.children)child.setAttribute('transform','rotate('+angle+' 16 16)');
 return icon;
}
function bindSelection(layer,item){if(tool==='select'&&canEdit(item))layer.on('click',e=>selectItem(item.id,multi||!!e.originalEvent?.shiftKey))}
function routeScreenPaths(l){
 const paths=l.segments.map((_,i)=>RTRoute.segmentPath(l,i).map(v=>{const q=map.latLngToLayerPoint(v);return [q.x,q.y]}));
 return RTRoute.offsetPaths(paths,l.parallelOffset);
 }
 function lineMapPath(l,i,screen){if(!l.parallelOffset)return RTRoute.segmentPath(l,i);return screen.map(a=>{const q=map.layerPointToLatLng(a);return [q.lat,q.lng]})}
function drawLineItem(l,pane){
 const clickable=tool==='select'&&canEdit(l),isSelected=!printingMap&&selected.has(l.id)&&clickable;
 const screenPaths=l.parallelOffset||l.arrows?routeScreenPaths(l):null;
 for(let i=0;i<l.segments.length;i++){
  const s=l.segments[i],color=s.color||l.color,path=lineMapPath(l,i,screenPaths?.[i]);
  if(isSelected)L.polyline(path,{pane,color:'#2563eb',weight:l.width+5,opacity:.35,interactive:false}).addTo(layers);
  const el=L.polyline(path,{pane,color,weight:l.width,opacity:l.opacity,dashArray:dashValue(l),lineJoin:l.round===false?'miter':'round',lineCap:l.round===false?'butt':'round',interactive:clickable,bubblingMouseEvents:false}).addTo(layers);
  if(clickable)el.on('click',e=>{const shift=multi||!!e.originalEvent?.shiftKey;selectItem(l.id,shift);segmentIndex=i;render();if(window.innerWidth>850)openPanel('routes')});
  if(l.arrows){
   const arrow=RTRoute.midpoint(screenPaths[i]);if(arrow){
    const q=map.layerPointToLatLng([arrow.x,arrow.y]),size=Math.max(15,l.width*3+9);
    L.marker(q,{pane,icon:L.divIcon({className:'rt-arrow-icon',html:arrowShape(color,size,arrow.angle),iconSize:[size,size],iconAnchor:[size/2,size/2]}),opacity:l.opacity,interactive:false}).addTo(layers);
   }
  }
 }
 for(const [i,v] of l.points.entries()){
  const endpoint=l.endpoints&&(i===0||i===l.points.length-1),badge=endpoint?(i===0?'S':'Z'):l.numbered?String(i+1):null;
  const className=badge?'rt-route-badge'+(endpoint?' rt-endpoint':'')+(v.nodeId?' rt-junction':''):(v.station?'custom-station':'custom-waypoint')+(v.nodeId?' rt-junction':'');
  const size=badge?24:v.station?17:11;
  const icon=L.divIcon({className,html:badge||'',iconSize:[size,size],iconAnchor:[size/2,size/2]});
  const m=L.marker([v.lat,v.lng],{pane,icon,opacity:l.opacity,draggable:clickable&&l.id===active&&chosen().length<2&&!l.groupId,interactive:clickable,bubblingMouseEvents:false,title:v.name}).addTo(layers);
  const elem=m.getElement();if(elem)elem.style.borderColor=l.color;
  if(clickable)m.on('click',e=>{selectItem(l.id,multi||!!e.originalEvent?.shiftKey);junctionSourceId=v.id;render()});
  m.on('dragend',()=>{
   if(!canEdit(l))return;const [lat,lng]=snapCoord(m.getLatLng(),l.id);
   if(RTRoute.linked(p,v).some(x=>!canEdit(x.line))){render();status('Verbundener Wegpunkt liegt auf einer gesperrten oder ausgeblendeten Ebene.');return}
   record();RTRoute.movePoint(p,l,v,[lat,lng],canEdit);render();status('Wegpunkt verschoben – betroffene automatische Abschnitte ggf. neu berechnen.');
  });
  if(p.labels&&v.station&&v.name){let text=document.createElement('span');text.textContent=v.name;m.bindTooltip(text,{permanent:true,direction:'right',offset:[14,0],className:'station-label'});}
 }
}
function drawRouteHandles(){
 const l=line(),s=selectedSegment();if(tool!=='routeEdit'||printingMap||!s||!canEdit(l)||s.mode!=='manual')return;
 const path=RTRoute.segmentPath(l,segmentIndex);
 L.polyline(path,{color:'#2563eb',weight:2,dashArray:'4 4',interactive:false}).addTo(layers);
 for(let i=1;i<path.length-1;i++){
  const icon=L.divIcon({className:'rt-route-point',iconSize:[13,13],iconAnchor:[6,6]});
  const marker=L.marker(path[i],{icon,draggable:true,zIndexOffset:1600,title:'Knickpunkt '+i}).addTo(layers);
  marker.on('dragend',()=>{if(!canEdit(l))return;const pos=snapCoord(marker.getLatLng(),l.id),next=path.map(v=>[...v]);next[i]=pos;record();RTRoute.manualGeometry(l,segmentIndex,next);render()});
  marker.on('contextmenu',()=>{if(!canEdit(l))return;const next=path.map(v=>[...v]);next.splice(i,1);record();RTRoute.manualGeometry(l,segmentIndex,next);render()});
 }
}

function drawObjectItem(o,pane){
 const clickable=tool==='select'&&canEdit(o),isSelected=!printingMap&&selected.has(o.id)&&clickable;
 const opts={pane,color:o.color,opacity:o.opacity,weight:o.width,dashArray:dashValue(o),interactive:clickable,bubblingMouseEvents:false};
 if(o.type==='polygon'||o.type==='building'){
  const shape=L.polygon(o.points,{...opts,fillColor:o.fill,fillOpacity:o.fillOpacity*o.opacity}).addTo(layers);
  if(isSelected)L.polyline([...o.points,o.points[0]],{pane,color:'#2563eb',weight:o.width+3,opacity:.65,dashArray:'4 4',interactive:false}).addTo(layers);
  bindSelection(shape,o);return;
 }
 if(o.type==='arrow'){
  const path=L.polyline(o.points,opts).addTo(layers);bindSelection(path,o);
  const a=map.latLngToLayerPoint(o.points[0]),b=map.latLngToLayerPoint(o.points[1]),angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  const size=Math.max(15,o.width*4+10),head=arrowShape(o.color,size,angle);
  const marker=L.marker(o.points[1],{pane,icon:L.divIcon({className:'rt-arrow-icon'+(isSelected?' rt-selection-ring':''),html:head,iconSize:[size,size],iconAnchor:[size/2,size/2]}),opacity:o.opacity,interactive:clickable,bubblingMouseEvents:false}).addTo(layers);bindSelection(marker,o);return;
 }
 if(o.type==='text'){
  const text=document.createElement('span');text.className='rt-text';text.textContent=o.text;text.style.color=o.color;text.style.fontSize=o.size+'px';text.style.fontFamily=o.font||'sans-serif';text.style.display='inline-block';text.style.transform='rotate('+(o.angle||0)+'deg)';text.style.transformOrigin='0 0';
  const width=Math.max(16,o.text.length*o.size*.62);
  const marker=L.marker(o.points[0],{pane,icon:L.divIcon({className:'rt-text-icon'+(isSelected?' rt-selection-ring':''),html:text,iconSize:[width,o.size*1.3],iconAnchor:[0,0]}),opacity:o.opacity,interactive:clickable,bubblingMouseEvents:false}).addTo(layers);bindSelection(marker,o);return;
 }
 const g=symbolShape(o.symbol,o.color,o.size,o.opacity,o.image,o.angle),marker=L.marker(o.points[0],{pane,icon:L.divIcon({className:'rt-symbol-icon'+(isSelected?' rt-selection-ring':''),html:g,iconSize:[o.size,o.size],iconAnchor:[o.size/2,o.size/2]}),interactive:clickable,bubblingMouseEvents:false}).addTo(layers);bindSelection(marker,o);
}
function drawHandles(){
 if(tool!=='select'||printingMap)return;const items=chosen();if(!items.length)return;
 const pos=items.flatMap(RTModel.positions);
 if(pos.length){const center=[pos.reduce((a,v)=>a+v[0],0)/pos.length,pos.reduce((a,v)=>a+v[1],0)/pos.length];
  const icon=L.divIcon({className:'rt-move-handle',html:'✥',iconSize:[24,24],iconAnchor:[12,-12]});
  const m=L.marker(center,{icon,draggable:true,zIndexOffset:1000,title:'Gesamte Auswahl verschieben'}).addTo(layers);
  m.on('dragend',()=>{const q=snapCoord(m.getLatLng(),new Set(items.map(x=>x.id)));if(moveSelected(q[0]-center[0],q[1]-center[1]))status('Auswahl verschoben.');else status('Verschiebung nicht möglich.');render()});
 }
 const o=items.length===1&&items[0].type&&!items[0].groupId?items[0]:null;
 if(!o)return;
 o.points.forEach((v,i)=>{
  const icon=L.divIcon({className:'rt-handle',iconSize:[12,12],iconAnchor:[6,6]});
  const m=L.marker(v,{icon,draggable:true,zIndexOffset:1400,title:'Eckpunkt verschieben'}).addTo(layers);
  m.on('dragend',()=>{const pos=snapCoord(m.getLatLng(),o.id);record();if(o.type==='building'){
   const opposite=o.points[(i+2)%4];if(pos[0]!==opposite[0]&&pos[1]!==opposite[1])o.points=RTModel.rectangle(pos,opposite)
  }else o.points[i]=pos;render()});
 });
}
function drawMap(){
 layers.clearLayers();
 for(const item of RTModel.ordered(p)){const pane=paneFor(item);if(item.type)drawObjectItem(item,pane);else drawLineItem(item,pane)}
 if(draft.length&&!printingMap){
  if(draft.length>1)L.polyline(draft,{color:'#2563eb',weight:3,dashArray:'5 5',interactive:false}).addTo(layers);
  for(const a of draft)L.circleMarker(a,{radius:5,color:'#2563eb',weight:2,fillColor:'#fff',fillOpacity:1,interactive:false}).addTo(layers);
 }
 drawHandles();drawRouteHandles();drawMapPlanExtras();
 $('mapLegend').replaceChildren();if(p.legend&&p.plan.autoLegend)p.lines.filter(l=>RTModel.visible(p,l)).forEach(l=>{let s=document.createElement('span');s.append(makeSwatch(l.color),document.createTextNode(l.name));$('mapLegend').append(s)});
 if(p.legend&&p.plan.autoLegend){for(const [symbol,color] of new Map(p.objects.filter(o=>o.type==='symbol'&&RTModel.visible(p,o)).map(o=>[o.symbol,o.color]))){const span=document.createElement('span');span.append(makeSwatch(color),document.createTextNode(RTPlan.symbolLabels[symbol]||symbol));$('mapLegend').append(span)}}if(p.legend)for(const text of p.plan.legend.split(/\n/).filter(Boolean)){const span=document.createElement('span');span.textContent=text;$('mapLegend').append(span)}
 $('mapLegend').hidden=!p.legend||p.mode!=='geo';
}

const NS='http://www.w3.org/2000/svg';
function sv(name,attrs={},str){let el=document.createElementNS(NS,name);for(let [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(str!=null)el.textContent=str;return el}
function drawSvgObject(svg,o,xy){
 const pts=o.points.map(([lat,lng])=>xy({lat,lng})),stroke={'stroke':o.color,'stroke-width':o.width,'stroke-opacity':o.opacity,'stroke-linecap':'round','stroke-linejoin':'round'};
 if(dashValue(o))stroke['stroke-dasharray']=dashValue(o);
 if(o.type==='polygon'||o.type==='building'){svg.append(sv('polygon',{points:pts.map(x=>x.join(',')).join(' '),fill:o.fill,'fill-opacity':o.fillOpacity*o.opacity,...stroke}));return}
 if(o.type==='arrow'){
  const [a,b]=pts,angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI,size=Math.max(15,o.width*4+10);
  svg.append(sv('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],...stroke}));
  const icon=arrowShape(o.color,size,0);icon.removeAttribute('style');icon.setAttribute('x',b[0]-size/2);icon.setAttribute('y',b[1]-size/2);icon.setAttribute('transform','rotate('+angle+' '+b.join(' ')+')');icon.setAttribute('opacity',o.opacity);svg.append(icon);return;
 }
 const [x,y]=pts[0];
 if(o.type==='text'){svg.append(sv('text',{x,y:y+o.size,'font-size':o.size,'font-family':o.font||'sans-serif','font-weight':650,fill:o.color,opacity:o.opacity,transform:'rotate('+(o.angle||0)+' '+x+' '+y+')'},o.text));return}
 const icon=symbolShape(o.symbol,o.color,o.size,o.opacity,o.image,o.angle);icon.setAttribute('x',x-o.size/2);icon.setAttribute('y',y-o.size/2);svg.append(icon);
}

function svgSegmentPath(l,i,mode,xy){
 const a=l.points[i],b=l.points[i+1];
 if(mode==='geo')return RTRoute.segmentPath(l,i).map(([lat,lng])=>xy({lat,lng}));
 if(mode==='minimal'){
  const path=RTRoute.segmentPath(l,i).map(([lat,lng])=>xy({lat,lng}));
  path[0]=xy(a);path[path.length-1]=xy(b);return RTPlan.simplify(path,16)
 }
 return RTPlan.schema([xy(a),xy(b)],mode)
}
function drawSvgRoute(svg,l,mode,xy){
 const original=l.segments.map((_,i)=>svgSegmentPath(l,i,mode,xy)),paths=['45','90'].includes(mode)?RTPlan.offsetSchema(original,l.parallelOffset):RTRoute.offsetPaths(original,l.parallelOffset);
 for(let i=0;i<l.segments.length;i++){
  const s=l.segments[i],color=s.color||l.color,pts=paths[i],path=pts.map(v=>v.join(',')).join(' ');
  svg.append(sv('polyline',{points:path,fill:'none',stroke:'#fff','stroke-width':l.width+4,'stroke-linecap':'round','stroke-linejoin':l.round===false?'miter':'round'}),sv('polyline',{points:path,fill:'none',stroke:color,'stroke-width':l.width,'stroke-opacity':l.opacity,'stroke-dasharray':dashValue(l)||'none','stroke-linecap':l.round===false?'butt':'round','stroke-linejoin':l.round===false?'miter':'round'}));
  if(l.arrows){const a=RTRoute.midpoint(pts);if(a){
   const size=Math.max(7,l.width*1.6),theta=a.angle*Math.PI/180,shape=[[size,0],[-size*.65,-size*.65],[-size*.3,0],[-size*.65,size*.65]];
   const polygon=shape.map(([x,y])=>[a.x+x*Math.cos(theta)-y*Math.sin(theta),a.y+x*Math.sin(theta)+y*Math.cos(theta)].join(',')).join(' ');
   svg.append(sv('polygon',{points:polygon,fill:color,opacity:l.opacity}));
  }}
 }
}

function makeDiagram(mode=p.mode,options={}){
 const q=p.plan,dim=RTPlan.dimensions(p.output),width=1100,height=Math.round(1100*dim.innerH/dim.innerW),pad=100,top=145,bottom=Math.min(340,Math.round(height*.42));
 const w=width-2*pad,h=height-top-bottom;
 const visibleItems=RTModel.ordered(p),visibleLines=visibleItems.filter(l=>!l.type);
 const all=visibleItems.flatMap(l=>(l.type?l.points:[...l.points.map(v=>[v.lat,v.lng]),...(['geo','minimal'].includes(mode)?coords(l):[])]).map(v=>L.CRS.EPSG3857.project(L.latLng(v[0],v[1]))));
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;for(const v of all){xmin=Math.min(xmin,v.x);xmax=Math.max(xmax,v.x);ymin=Math.min(ymin,v.y);ymax=Math.max(ymax,v.y)}if(!all.length){xmin=ymin=0;xmax=ymax=1}
 const scale=Math.min(w/Math.max(1,xmax-xmin),h/Math.max(1,ymax-ymin));const cx=(xmin+xmax)/2,cy=(ymin+ymax)/2;
 const xy=v=>{let a=L.CRS.EPSG3857.project(L.latLng(v.lat,v.lng)),off=mode==='geo'||!Object.hasOwn(p.layout,v.nodeId||v.id)?null:p.layout[v.nodeId||v.id];return [width/2+(a.x-cx)*scale+(off?.[0]||0),top+h/2-(a.y-cy)*scale+(off?.[1]||0)]};
 const svg=sv('svg',{viewBox:'0 0 '+width+' '+height,xmlns:NS,role:'img','aria-label':p.title});
 svg.dataset.height=height;
 if(!options.transparent)svg.append(sv('rect',{width,height,fill:'#fff'}));
 svg.append(sv('rect',{x:0,y:0,width,height:7,fill:'#146653'}),sv('text',{x:44,y:53,'font-size':Math.max(15,Math.min(34,Math.floor((q.logo?880:1010)/(Math.max(1,p.title.length)*.60)))),'font-weight':750,'font-family':'Arial, sans-serif',fill:'#142c35'},p.title));
 if(q.subtitle)svg.append(sv('text',{x:45,y:83,'font-size':Math.max(13,Math.min(19,Math.floor((q.logo?880:1010)/(Math.max(1,q.subtitle.length)*.6)))),'font-family':'Arial, sans-serif',fill:'#142c35'},q.subtitle));
 const desc=mode==='45'?'45°-Schema · nicht maßstabsgetreu':mode==='90'?'90°-Raster · nicht maßstabsgetreu':mode==='free'?'Individuelles Schema · nicht maßstabsgetreu':mode==='geo'?'Geografischer Verlauf · ohne Kartenhintergrund':'Minimalistische Darstellung · vereinfacht';
 svg.append(sv('text',{x:45,y:112,'font-size':15,'font-family':'Arial, sans-serif',fill:'#43645d'},desc));
 if(q.logo)svg.append(sv('image',{href:q.logo,x:width-155,y:20,width:115,height:94,preserveAspectRatio:'xMidYMid meet'}));
 if(!all.length)svg.append(sv('text',{x:width/2,y:height/2,'text-anchor':'middle',fill:'#648078','font-size':22},'Noch keine Punkte. In der Karte beginnen.'));
 const occupied=[];
 for(const l of visibleItems){if(l.type){drawSvgObject(svg,l,xy);continue}drawSvgRoute(svg,l,mode,xy);stations(l)}
 function stations(l){l.points.forEach((v,i)=>{
 let [x,y]=xy(v);const endpoint=l.endpoints&&(i===0||i===l.points.length-1),badge=endpoint?(i===0?'S':'Z'):l.numbered?String(i+1):'';
 if(!v.station&&!badge&&!v.nodeId&&!options.interactive)return;
 const g=sv('g');g.dataset.point=v.id;g.dataset.line=l.id;
 if(endpoint)g.append(sv('rect',{x:x-10,y:y-10,width:20,height:20,rx:4,fill:'white',stroke:l.color,'stroke-width':3}));else g.append(sv('circle',{cx:x,cy:y,r:badge?10:v.station?8:4,fill:'white',stroke:l.color,'stroke-width':3}));
 if(v.nodeId)g.append(sv('circle',{cx:x,cy:y,r:13,fill:'none',stroke:'#64748b','stroke-width':1.5}));
 if(badge)g.append(sv('text',{x,y:y+3.5,'font-size':10,'font-family':'Arial, sans-serif','font-weight':700,'text-anchor':'middle',fill:'#142c35'},badge));
 if(p.labels&&v.station&&v.name){let label=v.name.length>42?v.name.slice(0,39)+'…':v.name,tw=Math.max(32,label.length*7.5);let candidates=[[x+13,y-12],[x-tw-13,y-12],[x+13,y+23],[x-tw-13,y+23],[x-tw/2,y-26],[x+12,y-38],[x-tw-12,y+39]];let loc=(q.labelAvoid?candidates.find(([a,b])=>a>=30&&a+tw<width-30&&b>top-20&&b<height-bottom+20&&!occupied.some(o=>a<o[2]&&a+tw>o[0]&&b-15<o[3]&&b+3>o[1])):null)||candidates[0];occupied.push([loc[0],loc[1]-16,loc[0]+tw,loc[1]+4]);g.append(sv('text',{x:loc[0],y:loc[1],'font-family':'Arial,sans-serif','font-size':14,'font-weight':700,fill:'#142c35',stroke:'#fff','stroke-width':4,'paint-order':'stroke'},label))}
 if(options.interactive&&mode!=='geo'&&canEdit(l)&&RTRoute.linked(p,v).every(x=>canEdit(x.line))){g.classList.add('schema-draggable');g.append(sv('circle',{cx:x,cy:y,r:18,fill:'transparent','pointer-events':'all'}));g.addEventListener('pointerdown',e=>startSchemaDrag(e,svg,g,v,l))}
 svg.append(g)
 })}
 let y=height-bottom+25;
 if(mode==='geo'&&all.length&&q.north){svg.append(sv('path',{d:'M 1015 '+(top+50)+' L 1030 '+top+' L 1045 '+(top+50)+' L 1030 '+(top+40)+' Z',fill:'#142c35'}),sv('text',{x:1030,y:top-8,'text-anchor':'middle','font-size':16,'font-weight':700,fill:'#142c35'},'N'))}
 if(mode==='geo'&&all.length&&q.scale){const lat=p.center[0]*Math.PI/180,meters=150/scale*Math.cos(lat);if(Number.isFinite(meters)&&meters>0){const unit=Math.pow(10,Math.floor(Math.log10(meters))),nice=[1,2,5,10].map(v=>v*unit).filter(v=>v<=meters).pop()||unit;const px=nice*scale/Math.cos(lat);svg.append(sv('line',{x1:44,y1:y-15,x2:44+px,y2:y-15,stroke:'#142c35','stroke-width':3}),sv('text',{x:44,y:y-20,'font-size':12,fill:'#142c35'},(nice>=1000?nice/1000+' km':nice+' m')+' · ungefähr'));}}
 if(p.legend&&q.autoLegend){let x=44;const list=[...visibleLines.map(l=>[l.name,l.color]),...Array.from(new Map(visibleItems.filter(o=>o.type==='symbol').map(o=>[RTPlan.symbolLabels[o.symbol]||o.name,o.color])))];for(const [name,color] of list.slice(0,32)){let sw=40+Math.min(name.length*7,180);if(x+sw>width-30){x=44;y+=21}if(y>height-95)break;svg.append(sv('line',{x1:x,y1:y-5,x2:x+23,y2:y-5,stroke:color,'stroke-width':6,'stroke-linecap':'round'}),sv('text',{x:x+30,y,'font-size':13,'font-family':'Arial,sans-serif',fill:'#193e35'},name.slice(0,25)));x+=sw+16}y+=22}
 const wrap=v=>v.replace(/\s+/g,' ').match(/.{1,125}(?:\s|$)|.{1,125}/g)||[];const noteLines=[...wrap(p.legend?q.legend.split(/\n/).filter(Boolean).join(' · '):''),...wrap(q.notes)];
 for(const row of noteLines){if(y>height-55)break;svg.append(sv('text',{x:44,y,'font-size':13,'font-family':'Arial,sans-serif',fill:'#142c35'},row));y+=17}
 svg.append(sv('line',{x1:44,y1:height-45,x2:width-44,y2:height-45,stroke:'#d9e3e1'}),sv('text',{x:44,y:height-27,'font-size':11,'font-family':'Arial,sans-serif',fill:'#41615a'},[q.author,q.date].filter(Boolean).join(' · ')||'Routen Tool'),sv('text',{x:44,y:height-12,'font-size':11,'font-family':'Arial,sans-serif',fill:'#41615a'},'© OpenStreetMap-Mitwirkende · Routing: FOSSGIS / OSRM · Nur Planungsdarstellung'));return svg
}
function startSchemaDrag(e,svg,g,v,l){
 e.preventDefault();e.stopPropagation();const key=v.nodeId||v.id,old=Object.hasOwn(p.layout,key)?p.layout[key]:[0,0],matrix=svg.getScreenCTM();if(!matrix)return;
 const start=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());g.setPointerCapture(e.pointerId);
 let delta=[0,0];
 const move=ev=>{const a=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(matrix.inverse());delta=[a.x-start.x,a.y-start.y];g.setAttribute('transform','translate('+delta.join(' ')+')')};
 const end=ev=>{g.removeEventListener('pointermove',move);g.removeEventListener('pointerup',end);g.removeEventListener('pointercancel',cancel);if(Math.hypot(...delta)>1){record();Object.defineProperty(p.layout,key,{value:old.map((a,i)=>Math.max(-700,Math.min(700,a+delta[i]))),enumerable:true,writable:true,configurable:true});render();status('Schema verschoben – geografische Daten unverändert.')}else g.removeAttribute('transform')};
 const cancel=()=>{delta=[0,0];end()};g.addEventListener('pointermove',move);g.addEventListener('pointerup',end);g.addEventListener('pointercancel',cancel);
}
function drawDiagram(){$('diagram').replaceChildren(makeDiagram(p.mode,{interactive:true}))}
function render(){dirty();drawSidebar();$('map').hidden=p.mode!=='geo';$('diagram').hidden=p.mode==='geo';$('modeBadge').textContent=p.mode==='geo'?'GEOGRAFISCH':p.mode==='45'?'45°-SCHEMA':p.mode==='90'?'90°-RASTER':p.mode==='free'?'INDIVIDUELLES SCHEMA':'MINIMALISTISCH';if(p.mode==='geo'){if(!$('editor').hidden)map.invalidateSize();drawMap()}else{drawMap();drawDiagram()}updatePosition();refreshBasemap();scheduleAutosave()}
map.on('moveend',()=>{dirty();$('lat').value=map.getCenter().lat.toFixed(5);$('lng').value=map.getCenter().lng.toFixed(5);updatePosition();scheduleAutosave()});
map.on('click',handleMapClick);
map.on('zoomend',()=>{if(p.mode==='geo')drawMap()});
$('title').onchange=()=>{record();p.title=$('title').value.trim()||'Mein Linienplan';render()};
$('lineName').onchange=()=>{if(!canEdit(line()))return;record();line().name=$('lineName').value.trim()||'Linie';render()};
$('lineColor').onchange=()=>{if(!canEdit(line()))return;record();line().color=$('lineColor').value;render()};
$('addLine').onclick=()=>{if(p.lines.length>=18||!canDraw()){status('Maximal 18 Linien oder Ebene nicht bearbeitbar.');return}record();let l=makeLine(p.lines.length+1,activeLayer);p.lines.push(l);active=l.id;selected=new Set([l.id]);render()};
$('delLine').onclick=()=>{if(p.lines.length>1&&canEdit(line())&&confirm('Aktive Linie mit allen Punkten löschen?')){record();p.lines=p.lines.filter(l=>l.id!==active);selected.delete(active);active=p.lines[0].id;render()}};
$('addPoint').onclick=()=>switchTool('point');
$('undo').onclick=()=>{let l=line();if(!canEdit(l)||!l.points.length)return;record();l.points.pop();invalidateRoad(l);render()};
$('mode').onchange=()=>{record();p.mode=$('mode').value;tool='select';adding=false;draft=[];render();status(p.mode==='geo'?'Geografische Koordinaten':'Schematisch – Straßenverlauf bewusst vereinfacht.')};
$('basemapStyle').onchange=()=>{
 const next=RTBasemap.normalize({...p.basemap,style:$('basemapStyle').value});
 if(!approveBasemap(next)){drawBasemapUI();return}
 record();p.basemap=next;render();status(RTBasemap.names[next.style]+' ausgewählt.');
};
$('activateBasemap').onclick=()=>{if(!approveBasemap(p.basemap))return;basemap.retry()};
$('baseLabels').onchange=()=>{record();p.basemap.labels=$('baseLabels').checked;render()};
$('applyPalette').onclick=()=>{
 if(!approveBasemap(p.basemap))return;
 const palette={};for(const [key,id] of Object.entries(paletteInputs))palette[key]=$(id).value;
 record();p.basemap=RTBasemap.normalize({...p.basemap,palette});render();status('Individuelle Kartenfarben gespeichert.');
};
$('resetPalette').onclick=()=>{record();p.basemap.palette={...RTBasemap.palette};paletteKey='';render();status('Kartenfarben zurückgesetzt.')};
$('labels').onchange=()=>{record();p.labels=$('labels').checked;render()};$('legend').onchange=()=>{record();p.legend=$('legend').checked;render()};
$('openPlace').onclick=()=>{try{let raw=$('placeLink').value.trim(),lat,lng,zoom=15;let pair=raw.match(/^(-?[0-9]+(?:\.[0-9]+)?)\s*[,; ]\s*(-?[0-9]+(?:\.[0-9]+)?)$/);if(pair){lat=Number(pair[1]);lng=Number(pair[2])}else{let u=new URL(raw);if(!['www.openstreetmap.org','openstreetmap.org'].includes(u.hostname))throw Error('Bitte OpenStreetMap-Kartenlink verwenden.');let m=u.hash.match(/^#map=(\d+)\/(-?[0-9.]+)\/(-?[0-9.]+)/);if(m){zoom=Number(m[1]);lat=Number(m[2]);lng=Number(m[3])}else{let a=u.searchParams.get('mlat'),b=u.searchParams.get('mlon');if(a===null||b===null)throw Error('Link ohne Kartenkoordinaten.');lat=Number(a);lng=Number(b)}}if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180)throw Error('Ungültige Koordinaten.');p.mode='geo';render();map.setView([lat,lng],Math.max(3,Math.min(19,zoom)));status('Ausschnitt übernommen.');if(window.innerWidth<851)setInspector(false)}catch(e){status(e.message)}};
$('go').onclick=()=>{let lat=Number($('lat').value),lng=Number($('lng').value);if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180){status('Ungültige Koordinaten.');return}p.mode='geo';render();map.setView([lat,lng],15);if(window.innerWidth<851)setInspector(false)};
$('fit').onclick=()=>{let a=RTModel.ordered(p).flatMap(l=>l.type?l.points:[...l.points.map(v=>[v.lat,v.lng]),...coords(l)]);if(a.length){p.mode='geo';tool='select';adding=false;draft=[];render();map.fitBounds(a,{padding:[70,70],maxZoom:17})}};
$('clearRoute').onclick=()=>{if(!canEdit(line()))return;record();RTRoute.invalidateAuto(line());render();status('Automatische Verläufe zurückgesetzt; manuelle Abschnitte bleiben erhalten.')};
$('route').onclick=()=>calculateRouting();
function validate(d){
 if(!d||d.version!==1||!Array.isArray(d.lines)||d.lines.length<1||d.lines.length>18)throw Error('Ungültiges Projektformat');
 if(!Array.isArray(d.center)||d.center.length!==2||!d.center.every(Number.isFinite)||Math.abs(d.center[0])>85||Math.abs(d.center[1])>180)throw Error('Ungültiger Kartenmittelpunkt');
 const ids=new Set();for(let l of d.lines){if(typeof l.name!=='string'||l.name.length>60||typeof l.id!=='string'||ids.has(l.id)||!/^#[0-9a-f]{6}$/i.test(l.color)||!Array.isArray(l.points)||l.points.length>100)throw Error('Ungültige Linie');ids.add(l.id);for(let v of l.points)if(typeof v.name!=='string'||v.name.length>80||typeof v.station!=='boolean'||!Number.isFinite(v.lat)||!Number.isFinite(v.lng)||Math.abs(v.lat)>85||Math.abs(v.lng)>180)throw Error('Ungültiger Punkt');if(l.road&&(!Array.isArray(l.road.coordinates)||l.road.coordinates.length>100000||!l.road.coordinates.every(c=>Array.isArray(c)&&c.length===2&&c.every(Number.isFinite)&&Math.abs(c[0])<=85&&Math.abs(c[1])<=180)||!Number.isFinite(l.road.distance)))throw Error('Ungültige Routenlinie')}
 if(typeof d.title!=='string'||d.title.length>100)throw Error('Ungültiger Titel');d.id=typeof d.id==='string'&&/^[a-zA-Z0-9-]{1,70}$/.test(d.id)?d.id:uid();d.mode=['geo','minimal','45','90','free'].includes(d.mode)?d.mode:'geo';d.zoom=Math.max(3,Math.min(19,Number(d.zoom)||14));d._revision=Number.isInteger(d._revision)&&d._revision>=0?d._revision:0;d.labels=d.labels!==false;d.legend=d.legend!==false;d.basemap=RTBasemap.normalize(d.basemap);d=RTModel.normalize(d,uid);for(const l of d.lines)RTRoute.normalizeLine(l,uid);const nodes=new Map();for(const l of d.lines)for(const v of l.points)if(v.nodeId){const a=nodes.get(v.nodeId);if(a&&(a.lat!==v.lat||a.lng!==v.lng))throw Error('Verbundene Wegpunkte haben unterschiedliche Koordinaten');nodes.set(v.nodeId,v)}return RTPlan.normalize(d)
}
function activate(d){clearTimeout(autoTimer);const next=validate(d);activeRoutingController?.abort();basemap.stop();p=next;lastSavedSignature=signatureProject();paletteKey='';active=p.lines[0].id;activeLayer=p.lines[0].layerId;routeLineSeen='';segmentIndex=0;selected.clear();past=[];future=[];draft=[];tool='select';adding=false;$('map').hidden=p.mode!=='geo';$('diagram').hidden=p.mode==='geo';showEditor();map.setView(p.center,p.zoom);render();status('Projekt geöffnet.');updatePosition()}
function download(blob,ext){let a=document.createElement('a');let url=URL.createObjectURL(blob);a.href=url;a.download=(p.title.replace(/[^\p{L}\p{N} _-]/gu,'_')||'Routen Tool')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('download').onclick=()=>{dirty();download(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),'.json')};
$('file').onchange=async()=>{try{let f=$('file').files[0];if(!f)return;if(f.size>5000000)throw Error('Datei größer als 5 MB');let d=validate(JSON.parse(await f.text()));if(confirm('Aktuellen Plan durch diese Datei ersetzen?'))activate(d)}catch(e){status('Import: '+e.message);$('libraryStatus').textContent='Import: '+e.message}finally{$('file').value=''}};
$('svgExport').onclick=()=>{let s=makeDiagram(p.mode);download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(s)],{type:'image/svg+xml;charset=utf-8'}),'.svg')};
$('print').onclick=()=>{document.body.classList.remove('map-print');configurePrint();$('diagram').replaceChildren(makeDiagram(p.mode));window.print()};
$('mapPrint').onclick=async()=>{
 if(p.mode!=='geo')return;
 if(RTBasemap.kind(p.basemap)!=='blank'&&(basemap.current==='blank'||basemap.state==='loading'||basemap.state==='error')){status('Bitte Onlinekarte zuerst vollständig laden.');return}
 if(basemap.current==='vector'){
  $('mapPrint').disabled=true;status('Vektorkarte für Druck vorbereiten …');
  const ok=await basemap.preparePrint();$('mapPrint').disabled=false;
  if(!ok){status('Kartenhintergrund konnte nicht für den Druck erfasst werden. Erneut versuchen oder Diagramm-PDF verwenden.');return}
 }
 configurePrint();let el=$('map'),rect=el.getBoundingClientRect(),dim=RTPlan.dimensions(p.output);document.body.style.setProperty('--map-w',rect.width+'px');document.body.style.setProperty('--map-h',rect.height+'px');const factor=Math.min(dim.innerW*3.7795/rect.width,Math.max(100,dim.innerH*3.7795-190)/rect.height);document.body.style.setProperty('--map-scale',String(factor));document.body.style.setProperty('--map-print-width',rect.width*factor+'px');document.body.style.setProperty('--map-print-height',rect.height*factor+'px');const frame=document.createElement('div');frame.id='mapPrintFrame';el.before(frame);frame.append(el);printingMap=true;drawMap();document.body.classList.add('map-print');window.print();
};
window.addEventListener('afterprint',()=>{document.body.classList.remove('map-print');if(p.mode!=='geo')drawDiagram();basemap.removePrintImage();if(printingMap){const frame=$('mapPrintFrame');if(frame){frame.before($('map'));frame.remove()}printingMap=false;map.invalidateSize();drawMap()}});
$('new').onclick=()=>{if(confirm('Neuen Plan erstellen? Ungespeicherte Änderungen gehen verloren.'))activate(fresh())};
function refresh(){
 try{
  const select=$('projects'),old=select.value,projects=[];
  for(let i=0;i<localStorage.length;i++){let key=localStorage.key(i);if(!key?.startsWith(STORAGE_PREFIX))continue;try{let d=validate(JSON.parse(localStorage.getItem(key)));if(key===STORAGE_PREFIX+d.id)projects.push(d)}catch{}}
  select.replaceChildren(new Option('Projekt wählen …',''));
  projects.filter(d=>!d.trashed).sort((a,b)=>a.title.localeCompare(b.title,'de')).forEach(d=>select.append(new Option(d.title,d.id)));
  select.value=old;savedProjects=projects;refreshProjectFilters();drawProjectGrid();$('libraryStatus').textContent='';
 }catch(e){status('Browserspeicher nicht verfügbar. JSON-Export funktioniert weiterhin.');$('libraryStatus').textContent='Browserspeicher nicht verfügbar. JSON-Import und -Export sind weiterhin möglich.';savedProjects=[];drawProjectGrid()}
}
function signatureProject(){let {savedAt,_revision,...data}=p;return JSON.stringify(data)}
function scheduleAutosave(){
 if(!autoReady||p.trashed)return;if(signatureProject()===lastSavedSignature)return;
 clearTimeout(autoTimer);autoTimer=setTimeout(()=>save(true),1500);
}
function save(automatic=false){
 clearTimeout(autoTimer);dirty();
 try{
  if(p.trashed)throw Error('Papierkorb-Projekt zuerst wiederherstellen.');
  const key=STORAGE_PREFIX+p.id,prior=localStorage.getItem(key),sig=signatureProject();
  if(automatic===true&&sig===lastSavedSignature)return true;
  const revision=prior?validate(JSON.parse(prior))._revision:0;
  if(prior&&revision!==(p._revision||0))throw Error('Version geändert. Bitte neu laden oder als Kopie speichern.');
  const next={...p,_revision:revision+1,savedAt:Date.now()};
  const json=JSON.stringify(next);
  if(new Blob([json]).size>5000000)throw Error('Projekt größer als 5 MB');
  localStorage.setItem(key,json);p._revision=next._revision;p.savedAt=next.savedAt;lastSavedSignature=signatureProject();
  if(prior)rememberVersion(p.id,prior,automatic===true);
  refresh();$('projects').value=p.id;updateVersionList();status(automatic===true?'Automatisch gespeichert.':'Projekt in diesem Browser gespeichert.');return true;
 }catch(e){status('Speichern fehlgeschlagen: '+(e.name==='QuotaExceededError'?'Browserspeicher voll':e.message)+' · JSON exportieren.');return false}
}
$('save').onclick=()=>save();
$('copy').onclick=()=>{if(confirm('Plan unter neuer Projekt-ID als Kopie in diesem Browser speichern?')){p.id=uid();p._revision=0;past=[];future=[];p.title=(p.title.slice(0,90)+' (Kopie)');render();save()}};
$('load').onclick=()=>{let id=$('projects').value;if(!id)return;if(!confirm('Gespeicherten Plan laden? Ungespeicherte Änderungen gehen verloren.'))return;try{let raw=localStorage.getItem(STORAGE_PREFIX+id);if(!raw)throw Error('Projekt nicht gefunden');activate(JSON.parse(raw))}catch(e){status('Laden fehlgeschlagen: '+e.message)}};
window.addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(STORAGE_PREFIX))refresh()});
window.addEventListener('beforeprint',()=>{if(!document.body.classList.contains('map-print'))$('diagram').replaceChildren(makeDiagram(p.mode))});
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
 requestAnimationFrame(()=>{if(!$('editor').hidden&&p.mode==='geo'){map.invalidateSize({animate:false});drawMap();refreshBasemap()}});
}
function showDashboard(){if(autoReady&&signatureProject()!==lastSavedSignature)save(true);
 $('editor').hidden=true;$('dashboard').hidden=false;refreshBasemap();
 $('navProjects').setAttribute('aria-current','page');$('navEditor').removeAttribute('aria-current');
 refresh();
}
function setInspector(open){
 inspectorOpen=!!open;$('editor').classList.toggle('inspector-closed',!inspectorOpen);
 $('toggleInspector').setAttribute('aria-expanded',String(inspectorOpen));
 $('inspector').inert=!inspectorOpen;
 requestAnimationFrame(()=>{if(!$('editor').hidden&&p.mode==='geo')map.invalidateSize({animate:false})});
}
const tabs={plan:['tabPlan','planPanel'],lines:['tabLines','linesPanel'],routes:['tabRoutes','routesPanel'],objects:['tabObjects','objectsPanel'],layers:['tabLayers','layersPanel'],map:['tabMap','mapPanel'],output:['tabExport','outputPanel']};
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
 const lines=RTModel.ordered(project).map(l=>({l,points:(l.type?l.points:coords(l)).filter(v=>v.every(Number.isFinite))}));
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
  if(points.length>1){g.beginPath();points.forEach((v,i)=>{const [x,y]=xy(v);i?g.lineTo(x,y):g.moveTo(x,y)});if(['polygon','building'].includes(l.type)){g.closePath();g.fillStyle=l.fill;g.fill()}g.strokeStyle='#fff';g.lineWidth=10;g.stroke();g.strokeStyle=l.color;g.lineWidth=5;g.stroke()}
  for(const point of l.points){const [x,y]=xy(l.type?point:[point.lat,point.lng]);g.beginPath();g.arc(x,y,point.station||l.type==='symbol'?5:3,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.strokeStyle=l.color;g.lineWidth=2;g.stroke()}
 }
 return c;
}
function drawProjectGrid(){
 const grid=$('projectGrid'),query=$('searchProjects').value.trim().toLocaleLowerCase('de');
 const matches=savedProjects.filter(d=>d.trashed===$('showTrash').checked&&(! $('folderFilter').value||d.plan.folder===$('folderFilter').value)&&(!$('categoryFilter').value||d.plan.category===$('categoryFilter').value)&&[d.title,d.plan.folder,d.plan.category].join(' ').toLocaleLowerCase('de').includes(query));
 grid.replaceChildren();$('projectCount').textContent=matches.length===1?'1 Projekt':matches.length+' Projekte';
 if(!matches.length){
  const empty=document.createElement('div');empty.className='empty-state';
  const heading=document.createElement('strong');heading.textContent=query?'Keine passenden Projekte':'Noch keine gespeicherten Projekte';
  const msg=document.createElement('span');msg.textContent=query?'Probiere einen anderen Suchbegriff.':'Erstelle einen neuen Plan oder importiere eine JSON-Projektdatei.';
  empty.append(heading,msg);grid.append(empty);return;
 }
 for(const d of matches){
  const wrapper=document.createElement('article');wrapper.className='project-wrap';const card=btn('',()=>d.trashed?status('Papierkorb: Wiederherstellen wählen.'):openSaved(d.id),'project-card');card.setAttribute('aria-label',d.title+' öffnen');
  const meta=document.createElement('span');meta.className='project-meta';
  const name=document.createElement('strong');name.textContent=d.title;
  const detail=document.createElement('small');const points=d.lines.reduce((a,l)=>a+l.points.length,0);
  detail.textContent=d.lines.length+(d.lines.length===1?' Linie':' Linien')+' · '+points+(points===1?' Punkt':' Punkte')+(d.objects.length?' · '+d.objects.length+' Obj.':'');
  meta.append(name,detail);if(d.plan.folder||d.plan.category){const tags=document.createElement('small');tags.textContent=[d.plan.folder,d.plan.category].filter(Boolean).join(' · ');meta.append(tags)}card.append(thumbnail(d),meta);wrapper.append(card);const actions=document.createElement('div');actions.className='project-actions';if(d.trashed)actions.append(btn('Wiederherstellen',()=>trashProject(d,false)),btn('Endgültig löschen',()=>purgeProject(d),'danger'));else actions.append(btn('Duplizieren',()=>duplicateProject(d)),btn('Papierkorb',()=>trashProject(d,true),'danger'));wrapper.append(actions);grid.append(wrapper);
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

$('selectTool').onclick=()=>switchTool('select');
window.matchMedia('(max-width: 850px)').addEventListener('change',e=>setInspector(!e.matches));
let clipboard=[],printingMap=false;
function numberValue(el,min,max){const n=Number(el.value);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):min}
function updateLine(key,val){const l=line();if(!canEdit(l)||l[key]===val)return;record();l[key]=val;render()}
$('lineLayer').onchange=()=>{const l=layerOf($('lineLayer').value);if(l&&l.visible&&!l.locked){updateLine('layerId',l.id);activeLayer=l.id;render()}};
$('lineRound').onchange=()=>updateLine('round',$('lineRound').checked);
$('lineWidth').onchange=()=>updateLine('width',numberValue($('lineWidth'),1,18));
$('lineOpacity').onchange=()=>updateLine('opacity',numberValue($('lineOpacity'),10,100)/100);
$('lineDash').onchange=()=>updateLine('dash',$('lineDash').value);
$('historyUndo').onclick=()=>restoreHistory(past,future);
$('historyRedo').onclick=()=>restoreHistory(future,past);
for(const [id,name] of Object.entries({toolPolygon:'polygon',toolBuilding:'building',toolArrow:'arrow',toolText:'text',toolSymbol:'symbol'}))$(id).onclick=()=>switchTool(name);
$('finishShape').onclick=finishObject;$('cancelShape').onclick=()=>switchTool('select');
$('snapGrid').onchange=()=>{record();p.snapGrid=$('snapGrid').checked;render()};
$('snapObjects').onchange=()=>{record();p.snapObjects=$('snapObjects').checked;render()};
$('addLayer').onclick=()=>{if(p.layers.length>=32)return;record();const l=RTModel.newLayer(uid(),'Ebene '+(p.layers.length+1));p.layers.push(l);activeLayer=l.id;tool='select';adding=false;draft=[];render()};
$('layerName').onchange=()=>{const l=currentLayer();const name=$('layerName').value.trim();if(name&&name!==l.name){record();l.name=name;render()}};
$('deleteLayer').onclick=()=>{if(p.layers.length<=1||currentLayer().locked||RTModel.itemsInLayer(p,activeLayer).length)return;record();p.layers=p.layers.filter(l=>l.id!==activeLayer);activeLayer=p.layers[0].id;render()};
$('multiSelect').onclick=()=>{multi=!multi;render()};
$('groupObjects').onclick=()=>{
 const items=chosen();if(items.length<2)return;record();const group=uid();items.forEach(x=>x.groupId=group);render();status(items.length+' Objekte gruppiert.');
};
$('ungroupObjects').onclick=()=>{const items=chosen();if(!items.some(x=>x.groupId))return;record();items.forEach(x=>x.groupId=null);render();status('Gruppe gelöst.')};
function copySelection(){const items=chosen();if(!items.length)return;clipboard=RTModel.copy(items);drawObjectsUI();status(items.length+' Objekte kopiert.')}
function appendCopies(items,destination=null){
 if(!items.length)return;
 const count=items.filter(x=>!x.type).length;if(p.lines.length+count>18||p.objects.length+items.length-count>500){status('Objektlimit erreicht.');return}
 record();for(const item of items){if(destination)item.layerId=destination;(item.type?p.objects:p.lines).push(item)}
 selected=new Set(items.map(x=>x.id));if(items.some(x=>!x.type))active=items.find(x=>!x.type).id;
 tool='select';adding=false;draft=[];render();status(items.length+' Objekte eingefügt – Auswahl verschieben, um die Kopien zu platzieren.');
}
function pasteSelection(){
 if(!clipboard.length||!canDraw()){status('Zwischenablage leer oder Ebene nicht bearbeitbar.');return}
 const grp=new Map(),nodes=new Map(),items=RTModel.copy(clipboard);
 for(const item of items){
  item.id=uid();item.name=item.name.slice(0,(item.type?100:60)-8)+' (Kopie)';
  if(item.groupId){if(!grp.has(item.groupId))grp.set(item.groupId,uid());item.groupId=grp.get(item.groupId)}
  if(!item.type)RTRoute.cloneReferences(item,uid,nodes);
 }
 appendCopies(items,activeLayer);
}
function duplicateSelection(){
 try{appendCopies(RTModel.cloneItems(p,selected,uid))}catch(e){status(e.message)}
}
function deleteSelection(){
 const items=chosen();if(!items.length)return;
 const ids=new Set(items.map(x=>x.id));
 if(p.lines.every(x=>ids.has(x.id))){status('Mindestens eine Linie muss im Projekt verbleiben. Deselektiere eine Linie.');return}
 if(!confirm(items.length+' ausgewählte Objekte löschen?'))return;
 record();p.lines=p.lines.filter(x=>!ids.has(x.id));p.objects=p.objects.filter(x=>!ids.has(x.id));
 if(!p.lines.some(x=>x.id===active))active=p.lines[0].id;
 selected.clear();render();status('Auswahl gelöscht.');
}
$('copyObjects').onclick=copySelection;$('pasteObjects').onclick=pasteSelection;
$('duplicateObjects').onclick=duplicateSelection;$('deleteObjects').onclick=deleteSelection;
$('moveSelectionLayer').onclick=()=>{
 const dest=layerOf($('selectionLayer').value),items=chosen();if(!dest||!dest.visible||dest.locked||!items.length)return;
 record();items.forEach(x=>x.layerId=dest.id);activeLayer=dest.id;render();
};
for(const [id,key] of Object.entries({objectName:'name',objectText:'text',objectSymbol:'symbol',objectColor:'color',objectFill:'fill',objectDash:'dash'}))$(id).onchange=()=>setObjectValue(key,$(id).value);
for(const [id,key,min,max,scale] of [['objectWidth','width',1,18,1],['objectOpacity','opacity',10,100,100],['objectFillOpacity','fillOpacity',0,100,100],['objectSize','size',10,64,1]])$(id).onchange=()=>setObjectValue(key,numberValue($(id),min,max)/scale);
window.addEventListener('keydown',e=>{
 if($('editor').hidden||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)||e.target?.isContentEditable)return;
 const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 if(mod&&k==='z'){e.preventDefault();e.shiftKey?restoreHistory(future,past):restoreHistory(past,future)}
 else if(mod&&k==='y'){e.preventDefault();restoreHistory(future,past)}
 else if(mod&&k==='s'){e.preventDefault();save()}
 else if(mod&&k==='d'){e.preventDefault();duplicateSelection()}
 else if(mod&&k==='c'){if(chosen().length){e.preventDefault();copySelection()}}
 else if(mod&&k==='v'){if(clipboard.length){e.preventDefault();pasteSelection()}}
 else if(k==='escape'){e.preventDefault();if(tool!=='select')switchTool('select');else{selected.clear();render()}}
 else if(k==='enter'&&tool==='polygon'){e.preventDefault();finishObject()}
 else if(k==='delete'&&chosen().length){e.preventDefault();deleteSelection()}
});

$('openRoutes').onclick=$('toolRoutes').onclick=()=>openPanel('routes');
$('routeLine').onchange=()=>changeActiveRoute($('routeLine').value);
$('routeProfile').onchange=()=>routeChange(l=>RTRoute.setProfile(l,$('routeProfile').value));
$('segmentSelect').onchange=()=>{segmentIndex=Number($('segmentSelect').value)||0;if(tool==='routeEdit')tool='select';render()};
$('segmentMode').onchange=()=>{tool='select';routeChange(l=>RTRoute.setMode(l,segmentIndex,$('segmentMode').value))};
$('segmentInherit').onchange=()=>routeChange(l=>{if(selectedSegment())selectedSegment().color=$('segmentInherit').checked?null:l.color});
$('segmentColor').onchange=()=>routeChange(()=>{if(selectedSegment())selectedSegment().color=$('segmentColor').value});
$('segmentRoute').onclick=()=>calculateRouting(segmentIndex);
$('segmentEdit').onclick=editCurrentSegment;
$('segmentStraight').onclick=()=>routeChange(l=>{if(selectedSegment()){selectedSegment().mode='manual';selectedSegment().geometry=null;selectedSegment().distance=null;selectedSegment().source=null}});
for(const [id,key] of [['routeArrows','arrows'],['routeNumbered','numbered'],['routeEndpoints','endpoints']])$(id).onchange=()=>routeChange(l=>l[key]=$(id).checked);
$('routeOffset').onchange=()=>routeChange(l=>l.parallelOffset=numberValue($('routeOffset'),-24,24));
$('junctionSource').onchange=()=>{junctionSourceId=$('junctionSource').value;updateRouteUI()};
$('junctionLine').onchange=()=>{junctionLineId=$('junctionLine').value;junctionTargetId='';updateRouteUI()};
$('junctionTarget').onchange=()=>{junctionTargetId=$('junctionTarget').value;updateRouteUI()};
$('linkRoutes').onclick=()=>{
 const a=sourcePoint(),b=targetPoint();if(!a||!b||!canEdit(a.line)||!canEdit(b.line))return;
 const members=[...RTRoute.linked(p,a.point),...RTRoute.linked(p,b.point)];if(members.some(x=>!canEdit(x.line))){status('Ein verbundener Wegpunkt ist gesperrt oder ausgeblendet.');return}
 if(!confirm('Diese Wegpunkte an der Zielposition verbinden? Betroffene automatische Abschnitte müssen neu berechnet werden.'))return;
 record();try{RTRoute.link(p,a,b,uid,canEdit);render();status('Gemeinsamer Wegpunkt erstellt.')}catch(e){status(e.message)}
};
$('unlinkRoute').onclick=()=>{const a=sourcePoint();if(!a||!canEdit(a.line)||!a.point.nodeId)return;record();a.point.nodeId=null;render();status('Verbindung dieses Wegpunktes gelöst.')};
$('branchRoute').onclick=()=>{
 const a=sourcePoint();if(!a||!canEdit(a.line)||!canDraw()||p.lines.length>=18)return;
 record();a.point.nodeId=a.point.nodeId||uid();const l=makeLine(p.lines.length+1,activeLayer);l.name='Abzweig '+(p.lines.length+1);l.profile=a.line.profile;
 l.points.push({id:uid(),name:a.point.name,lat:a.point.lat,lng:a.point.lng,station:a.point.station,nodeId:a.point.nodeId});RTRoute.sync(l,uid);p.lines.push(l);active=l.id;selected.clear();tool='select';adding=false;draft=[];render();if(p.mode==='geo')switchTool('point');status('Abzweig angelegt. Weitere Wegpunkte setzen.');
};

let newImageData=null,autoTimer=null,autoReady=false,lastSavedSignature='',lastVersionTime=0;
const HISTORY_PREFIX='routentool.history.v1.';
function readHistory(id){try{return JSON.parse(localStorage.getItem(HISTORY_PREFIX+id)||'[]')}catch{return []}}
function rememberVersion(id,raw,automatic){
 const h=readHistory(id),now=Date.now();
 if(automatic&&h.length&&now-h[0].at<60000)return;
 if(raw.length>900000)return; // avoid consuming the last available browser storage
 try{localStorage.setItem(HISTORY_PREFIX+id,JSON.stringify([{at:now,project:JSON.parse(raw)},...h].slice(0,5)))}catch{}
}
function updateVersionList(){
 const el=$('projectHistory');if(!el)return;
 const h=readHistory(p.id);el.replaceChildren(new Option(h.length?'Version wählen …':'Keine frühere Version gespeichert',''));
 h.forEach((v,i)=>el.append(new Option(new Date(v.at).toLocaleString('de-DE')+' · Revision '+(v.project._revision||0),String(i))));
}
function refreshProjectFilters(){
 for(const [id,key,label] of [['folderFilter','folder','Alle Ordner'],['categoryFilter','category','Alle Kategorien']]){
 const el=$(id),old=el.value;el.replaceChildren(new Option(label,''));[...new Set(savedProjects.map(d=>d.plan[key]).filter(Boolean))].sort().forEach(x=>el.append(new Option(x,x)));el.value=old;
 }
}
function trashProject(d,trash){
 if(!confirm(trash?'Projekt in den Papierkorb verschieben?':'Projekt wiederherstellen?'))return;
 try{const key=STORAGE_PREFIX+d.id,latest=validate(JSON.parse(localStorage.getItem(key)));if(latest._revision!==d._revision)throw Error('Projekt wurde geändert. Bitte erneut versuchen.');
 latest.trashed=trash;latest._revision++;localStorage.setItem(key,JSON.stringify(latest));
 if(p.id===d.id){clearTimeout(autoTimer);p.trashed=trash;p._revision=latest._revision;lastSavedSignature=signatureProject()}refresh();$('libraryStatus').textContent=trash?'Projekt im Papierkorb.':'Projekt wiederhergestellt.'
 }catch(e){$('libraryStatus').textContent=e.message;refresh()}
}
function purgeProject(d){
 if(!confirm('Dieses Papierkorb-Projekt und den Versionsverlauf endgültig löschen?'))return;
 try{const key=STORAGE_PREFIX+d.id,latest=validate(JSON.parse(localStorage.getItem(key)));if(!latest.trashed||latest._revision!==d._revision)throw Error('Projektstatus geändert.');localStorage.removeItem(key);localStorage.removeItem(HISTORY_PREFIX+d.id);if(p.id===d.id){p=fresh();active=p.lines[0].id;activeLayer=p.layers[0].id;lastSavedSignature=signatureProject();clearTimeout(autoTimer);render()}refresh()}catch(e){$('libraryStatus').textContent=e.message}
}
function duplicateProject(d){try{let next=validate(RTModel.copy(d));next.id=uid();next._revision=0;next.trashed=false;next.title=next.title.slice(0,90)+' (Kopie)';activate(next);save()}catch(e){$('libraryStatus').textContent=e.message}}
function drawPlanUI(){
 for(const [id,key] of Object.entries({planFolder:'folder',planCategory:'category',planSubtitle:'subtitle',planAuthor:'author',planDate:'date',planNotes:'notes',planLegend:'legend'}))$(id).value=p.plan[key]??'';
 for(const [id,key] of Object.entries({planNorth:'north',planScale:'scale',planAutoLegend:'autoLegend',planLabelAvoid:'labelAvoid'}))$(id).checked=p.plan[key];
 for(const [id,key] of Object.entries({paperSize:'paper',paperOrientation:'orientation',paperMargin:'margin',imageDpi:'dpi'}))$(id).value=p.output[key];
 $('imageTransparent').checked=p.output.transparent;updateVersionList();
}
for(const [id,key] of Object.entries({planFolder:'folder',planCategory:'category',planSubtitle:'subtitle',planAuthor:'author',planDate:'date',planNotes:'notes',planLegend:'legend'}))$(id).onchange=()=>{record();p.plan[key]=$(id).value;render()};
for(const [id,key] of Object.entries({planNorth:'north',planScale:'scale',planAutoLegend:'autoLegend',planLabelAvoid:'labelAvoid'}))$(id).onchange=()=>{record();p.plan[key]=$(id).checked;render()};
for(const [id,key] of Object.entries({paperSize:'paper',paperOrientation:'orientation',paperMargin:'margin',imageDpi:'dpi'}))$(id).onchange=()=>{record();p.output[key]=['margin','dpi'].includes(key)?Number($(id).value):$(id).value;RTPlan.normalize(p);render()};
$('imageTransparent').onchange=()=>{record();p.output.transparent=$('imageTransparent').checked;render()};
$('showTrash').onchange=$('folderFilter').onchange=$('categoryFilter').onchange=drawProjectGrid;
$('restoreVersion').onclick=()=>{let index=$('projectHistory').value;if(index==='')return;let v=readHistory(p.id)[Number(index)];if(v&&confirm('Frühere Version als unabhängige Kopie öffnen?'))duplicateProject(v.project)};
$('resetSchema').onclick=()=>{if(confirm('Nur die schematischen Positionen zurücksetzen?')){record();p.layout={};render()}};
async function readPicture(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8000000)throw Error('Bitte PNG, JPEG oder WebP bis 8 MB wählen.');
 const url=URL.createObjectURL(file);
 try{const im=new Image();im.src=url;await im.decode();const ratio=Math.min(1,768/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*ratio));c.height=Math.max(1,Math.round(im.height*ratio));c.getContext('2d').drawImage(im,0,0,c.width,c.height);let data=c.toDataURL('image/webp',.83);if(!RTPlan.image(data))throw Error('Bild zu groß; bitte verkleinern.');return data}finally{URL.revokeObjectURL(url)}
}
$('newImage').onchange=async()=>{try{newImageData=await readPicture($('newImage').files[0]);$('newSymbol').value='custom';$('imageHint').textContent='Bild bereit – Symbolwerkzeug auswählen und platzieren.'}catch(e){$('imageHint').textContent=e.message}};
$('planLogo').onchange=async()=>{const id=p.id;try{const data=await readPicture($('planLogo').files[0]);if(p.id!==id)return;record();p.plan.logo=data;render()}catch(e){status(e.message)}};
$('removeLogo').onclick=()=>{record();p.plan.logo=null;$('planLogo').value='';render()};
$('objectFont').onchange=()=>setObjectValue('font',$('objectFont').value);
$('objectAngle').onchange=()=>setObjectValue('angle',numberValue($('objectAngle'),-180,180));
$('objectSymbol').onchange=()=>{if($('objectSymbol').value==='custom'){if(!newImageData){status('Bitte zuerst ein eigenes Bild wählen.');drawObjectsUI();return}let o=getObject();if(o){record();o.symbol='custom';o.image=newImageData;render()}}else setObjectValue('symbol',$('objectSymbol').value)};
let scaleControl=null;
function drawMapPlanExtras(){
 if(p.plan.scale&&!scaleControl)scaleControl=L.control.scale({position:'bottomleft',imperial:false,maxWidth:120}).addTo(map);
 else if(!p.plan.scale&&scaleControl){scaleControl.remove();scaleControl=null}
 const mapEl=$('map');let compass=$('mapNorth');if(!compass){compass=document.createElement('div');compass.id='mapNorth';compass.textContent='N ↑';mapEl.append(compass)}
 compass.hidden=!p.plan.north;
 let details=$('mapMeta');if(!details){details=document.createElement('div');details.id='mapMeta';mapEl.append(details)}
 details.replaceChildren();if(p.plan.subtitle){const title=document.createElement('strong');title.textContent=p.plan.subtitle;details.append(title)}
 if(p.plan.author||p.plan.date){let span=document.createElement('small');span.textContent=[p.plan.author,p.plan.date].filter(Boolean).join(' · ');details.append(span)}
 if(p.plan.notes){let span=document.createElement('small');span.textContent=p.plan.notes;details.append(span)}
 if(p.plan.logo){const im=document.createElement('img');im.src=p.plan.logo;im.alt='Logo';details.append(im)}
 details.hidden=!details.childElementCount;
}
function configurePrint(){
 let d=RTPlan.dimensions(p.output);let style=$('pageStyle');if(!style){style=document.createElement('style');style.id='pageStyle';document.head.append(style)}
 style.textContent='@page{size:'+d.w+'mm '+d.h+'mm;margin:'+p.output.margin+'mm}@media print{body:not(.map-print) #diagram,body:not(.map-print) #diagram svg{height:'+(d.innerH-1)+'mm!important;width:'+d.innerW+'mm!important;max-width:100%!important} }';
}
function exportSvg(transparent=false){const svg=makeDiagram(p.mode,{transparent});return '<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(svg)}
$('svgExport').onclick=()=>download(new Blob([exportSvg(p.output.transparent)],{type:'image/svg+xml;charset=utf-8'}),'.svg');
async function rasterExport(type){
 let url=null;
 try{const d=RTPlan.dimensions(p.output),dpi=p.output.dpi,w=Math.round(d.innerW/25.4*dpi),h=Math.round(d.innerH/25.4*dpi);
 if(w*h>32000000||Math.max(w,h)>8192)throw Error('Bild zu groß für den Browser (max. 32 MP / 8192 px). Bitte Auflösung reduzieren.');
 const svg=makeDiagram(p.mode,{transparent:type==='image/png'&&p.output.transparent});svg.setAttribute('width',w);svg.setAttribute('height',h);
 url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));const im=new Image();im.src=url;await im.decode();
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(type==='image/jpeg'){c.fillStyle='#fff';c.fillRect(0,0,w,h)}c.drawImage(im,0,0,w,h);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,.94));if(!blob)throw Error('Bild konnte nicht exportiert werden.');download(blob,type==='image/png'?'.png':'.jpg');status(w+' × '+h+' Pixel exportiert.')
 }catch(e){status(e.message)}finally{if(url)URL.revokeObjectURL(url)}
}
$('pngExport').onclick=()=>rasterExport('image/png');$('jpegExport').onclick=()=>rasterExport('image/jpeg');
$('geojsonExport').onclick=()=>download(new Blob([JSON.stringify(RTPlan.geojson(p,RTModel.ordered(p),coords),null,2)],{type:'application/geo+json'}),'.geojson');
$('gpxExport').onclick=()=>download(new Blob([RTPlan.gpx(p,RTModel.ordered(p),coords)],{type:'application/gpx+xml'}),'.gpx');
$('previewPlan').onclick=()=>{const d=RTPlan.dimensions(p.output);$('previewSheet').replaceChildren(makeDiagram(p.mode));$('previewSheet').style.aspectRatio=d.w+'/'+d.h;$('previewSheet').style.padding=(p.output.margin/d.w*100)+'%';$('printPreview').showModal()};
$('closePreview').onclick=()=>$('printPreview').close();$('previewPrint').onclick=()=>{$('printPreview').close();$('print').click()};
window.addEventListener('pagehide',()=>{if(autoReady&&signatureProject()!==lastSavedSignature)save(true)});
if('serviceWorker' in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
lastSavedSignature=signatureProject();autoReady=true;
try{applyTheme(localStorage.getItem(THEME_KEY)==='dark'?'dark':'light')}catch{applyTheme('light')}
openPanel(currentTab,false);setInspector(inspectorOpen);render();updatePosition();showDashboard();
