'use strict';
const $=id=>document.getElementById(id);
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const colors=['#146653','#3569a9','#b03c45','#90621b','#7b4a9e','#007e92'];
const makeLine=(n=1,layerId='layer-base')=>({id:uid(),name:'Linie '+n,color:colors[(n-1)%colors.length],points:[],road:null,layerId,groupId:null,width:5,opacity:1,dash:'solid'});
const fresh=()=>({version:1,id:uid(),title:'Mein Linienplan',center:[52.346,13.617],zoom:14,lines:[makeLine()],mode:'geo',labels:true,legend:true,layers:[RTModel.newLayer('layer-base','Zeichnung')],objects:[],snapGrid:false,snapObjects:false,basemap:RTBasemap.normalize(null)});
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
function invalidateRoad(l){l.road=null}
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
  $('objectName').value=one.name;$('objectText').value=one.text;$('objectSymbol').value=one.symbol;$('objectColor').value=one.color;$('objectFill').value=one.fill;$('objectWidth').value=one.width;$('objectOpacity').value=Math.round(one.opacity*100);$('objectFillOpacity').value=Math.round(one.fillOpacity*100);$('objectSize').value=one.size;$('objectDash').value=one.dash;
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
 $('drawingHint').textContent=tool==='polygon'?draft.length+' Eckpunkte · mindestens 3':tool==='building'||tool==='arrow'?draft.length+' / 2 Punkte':tool==='point'?'Wegpunkte setzen':'Position wählen';
 $('finishShape').hidden=tool!=='polygon';$('finishShape').disabled=draft.length<3;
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
 record();const item=RTModel.newObject(uid(),tool,activeLayer,points,{text:$('newText').value.trim(),symbol:$('newSymbol').value});
 p.objects.push(item);tool='select';adding=false;draft=[];selected=new Set([item.id]);render();
 if(window.innerWidth>850)openPanel('objects');status(item.name+' hinzugefügt.');
}
function handleMapClick(e){
 if(tool==='select'){if(!multi&&selected.size){selected.clear();render()}return}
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
 const list=chosen();if(!list.length||!list.every(x=>RTModel.positions(x).every(([y,x])=>RTModel.validCoord([y+dy,x+dx]))))return false;
 record();list.forEach(item=>RTModel.moveItem(item,dy,dx));return true;
}

function drawSidebar(){
 $('title').value=p.title;$('displayTitle').textContent=p.title;
 $('mode').value=p.mode;$('mapPrint').disabled=p.mode!=='geo';$('labels').checked=p.labels;$('legend').checked=p.legend;
 $('lines').replaceChildren();p.lines.forEach(l=>{let b=btn(l.name+' · '+l.points.length+' P.',()=>{active=l.id;activeLayer=l.layerId;selectItem(l.id,false);render()},'line'+(active===l.id?' active':''));b.prepend(makeSwatch(l.color));$('lines').append(b)});
 let l=line();$('lineName').value=l.name;$('lineColor').value=l.color;$('delLine').disabled=p.lines.length===1||!canEdit(l);$('lineName').disabled=!canEdit(l);$('lineColor').disabled=!canEdit(l);$('lineLayer').disabled=!canEdit(l);$('lineWidth').disabled=!canEdit(l);$('lineDash').disabled=!canEdit(l);$('lineOpacity').disabled=!canEdit(l);$('lineWidth').value=l.width;$('lineDash').value=l.dash;$('lineOpacity').value=Math.round(l.opacity*100);
 $('undo').disabled=!l.points.length||!canEdit(l);$('route').disabled=l.points.length<2||busy||!canEdit(l);$('clearRoute').disabled=!l.road||!canEdit(l);
 $('routeInfo').textContent=l.road?'Straßenroute · '+(l.road.distance/1000).toFixed(2)+' km · OSRM (PKW)':'Manuell · gerade Verbindungen zwischen den Punkten';
 $('points').replaceChildren();l.points.forEach((v,i)=>{
 let box=document.createElement('div');box.className='point';let input=document.createElement('input');input.type='text';input.value=v.name;input.disabled=!canEdit(l);input.maxLength=80;input.setAttribute('aria-label','Name von Punkt '+(i+1));input.onchange=()=>editPoint(l,i,'name',input.value);box.append(input);
 let r=document.createElement('div');r.className='row';
 let label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=v.station;check.disabled=!canEdit(l);check.onchange=()=>editPoint(l,i,'station',check.checked);label.append(check,' Station');r.append(label);
 for(let [t,d] of [['↑',-1],['↓',1]]){let b=btn(t,()=>{if(!canEdit(l))return;record();[l.points[i],l.points[i+d]]=[l.points[i+d],l.points[i]];invalidateRoad(l);render()});b.disabled=!canEdit(l)||i+d<0||i+d>=l.points.length;b.title=d<0?'Nach oben':'Nach unten';r.append(b)}
 let remove=btn('×',()=>{if(!canEdit(l))return;record();l.points.splice(i,1);invalidateRoad(l);render()},'danger');remove.disabled=!canEdit(l);r.append(remove);box.append(r);$('points').append(box)
 });
 drawLayersUI();drawObjectsUI();drawToolsUI();drawBasemapUI();
}
function coords(l){return l.road?.coordinates||l.points.map(v=>[v.lat,v.lng])}
function paneFor(item){
 const index=p.layers.findIndex(l=>l.id===item.layerId),name='rt-layer-'+index;
 let pane=map.getPane(name);if(!pane)pane=map.createPane(name);
 pane.style.zIndex=String(410+index*5);return name;
}
function arrowShape(color,size,angle){
 const icon=sv('svg',{viewBox:'0 0 32 32',width:size,height:size,style:'transform:rotate('+angle+'deg);overflow:visible'});
 icon.append(sv('path',{d:'M 4 5 L 30 16 L 4 27 L 10 16 Z',fill:color}));return icon;
}
function symbolShape(symbol,color,size,opacity=1){
 const icon=sv('svg',{viewBox:'0 0 32 32',width:size,height:size,opacity});
 const attrs={fill:color,stroke:'#fff','stroke-width':1.5};
 if(symbol==='circle')icon.append(sv('circle',{...attrs,cx:16,cy:16,r:13}));
 else if(symbol==='square')icon.append(sv('rect',{...attrs,x:3,y:3,width:26,height:26,rx:2}));
 else if(symbol==='diamond')icon.append(sv('polygon',{...attrs,points:'16,1 31,16 16,31 1,16'}));
 else if(symbol==='triangle')icon.append(sv('polygon',{...attrs,points:'16,2 30,29 2,29'}));
 else icon.append(sv('path',{...attrs,d:'M12 2H20V12H30V20H20V30H12V20H2V12H12Z'}));
 return icon;
}
function bindSelection(layer,item){if(tool==='select'&&canEdit(item))layer.on('click',e=>selectItem(item.id,multi||!!e.originalEvent?.shiftKey))}
function drawLineItem(l,pane){
 const clickable=tool==='select'&&canEdit(l),isSelected=!printingMap&&selected.has(l.id)&&clickable;
 if(l.points.length>1){
  if(isSelected)L.polyline(coords(l),{pane,color:'#2563eb',weight:l.width+5,opacity:.35,interactive:false}).addTo(layers);
  const path=L.polyline(coords(l),{pane,color:l.color,weight:l.width,opacity:l.opacity,dashArray:dashValue(l),lineJoin:'round',interactive:clickable,bubblingMouseEvents:false}).addTo(layers);bindSelection(path,l);
 }
 for(const v of l.points){
  const icon=L.divIcon({className:v.station?'custom-station':'custom-waypoint',iconSize:v.station?[17,17]:[11,11],iconAnchor:v.station?[8,8]:[5,5]});
  const m=L.marker([v.lat,v.lng],{pane,icon,opacity:l.opacity,draggable:clickable&&l.id===active&&chosen().length<2&&!l.groupId,interactive:clickable,bubblingMouseEvents:false,title:v.name}).addTo(layers);
  const elem=m.getElement();if(elem)elem.style.borderColor=l.color;
  bindSelection(m,l);
  m.on('dragend',()=>{if(!canEdit(l))return;const [lat,lng]=snapCoord(m.getLatLng(),l.id);record();v.lat=lat;v.lng=lng;invalidateRoad(l);render();status('Wegpunkt verschoben – ggf. Straßenroute neu berechnen.')});
  if(p.labels&&v.station&&v.name){let text=document.createElement('span');text.textContent=v.name;m.bindTooltip(text,{permanent:true,direction:'right',offset:[12,0],className:'station-label'});}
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
  const text=document.createElement('span');text.className='rt-text';text.textContent=o.text;text.style.color=o.color;text.style.fontSize=o.size+'px';
  const width=Math.max(16,o.text.length*o.size*.62);
  const marker=L.marker(o.points[0],{pane,icon:L.divIcon({className:'rt-text-icon'+(isSelected?' rt-selection-ring':''),html:text,iconSize:[width,o.size*1.3],iconAnchor:[0,0]}),opacity:o.opacity,interactive:clickable,bubblingMouseEvents:false}).addTo(layers);bindSelection(marker,o);return;
 }
 const g=symbolShape(o.symbol,o.color,o.size,o.opacity),marker=L.marker(o.points[0],{pane,icon:L.divIcon({className:'rt-symbol-icon'+(isSelected?' rt-selection-ring':''),html:g,iconSize:[o.size,o.size],iconAnchor:[o.size/2,o.size/2]}),interactive:clickable,bubblingMouseEvents:false}).addTo(layers);bindSelection(marker,o);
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
 drawHandles();
 $('mapLegend').replaceChildren();if(p.legend)p.lines.filter(l=>RTModel.visible(p,l)).forEach(l=>{let s=document.createElement('span');s.append(makeSwatch(l.color),document.createTextNode(l.name));$('mapLegend').append(s)});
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
 if(o.type==='text'){svg.append(sv('text',{x,y:y+o.size,'font-size':o.size,'font-family':'Arial, sans-serif','font-weight':650,fill:o.color,opacity:o.opacity},o.text));return}
 const icon=symbolShape(o.symbol,o.color,o.size,o.opacity);icon.setAttribute('x',x-o.size/2);icon.setAttribute('y',y-o.size/2);svg.append(icon);
}

function makeDiagram(mode=p.mode){
 const width=1100,height=760,pad=110,top=125,bottom=160;
 const w=width-2*pad,h=height-top-bottom;
 const visibleItems=RTModel.ordered(p),visibleLines=visibleItems.filter(l=>!l.type);
 const all=visibleItems.flatMap(l=>(l.type?l.points:[...l.points.map(v=>[v.lat,v.lng]),...(mode==='geo'?coords(l):[])]).map(v=>L.CRS.EPSG3857.project(L.latLng(v[0],v[1]))));
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;for(const v of all){xmin=Math.min(xmin,v.x);xmax=Math.max(xmax,v.x);ymin=Math.min(ymin,v.y);ymax=Math.max(ymax,v.y)}if(!all.length){xmin=ymin=0;xmax=ymax=1}
 const scale=Math.min(w/Math.max(1,xmax-xmin),h/Math.max(1,ymax-ymin));const cx=(xmin+xmax)/2,cy=(ymin+ymax)/2;
 const xy=v=>{let a=L.CRS.EPSG3857.project(L.latLng(v.lat,v.lng));return [width/2+(a.x-cx)*scale,top+h/2-(a.y-cy)*scale]};
 let svg=sv('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':p.title});
 svg.append(sv('rect',{width,height,fill:'#fff'}),sv('rect',{x:0,y:0,width,height:7,fill:'#146653'}),sv('text',{x:44,y:53,'font-size':34,'font-weight':750,'font-family':'Arial, sans-serif',fill:'#142c35'},p.title),sv('text',{x:45,y:86,'font-size':15,'font-family':'Arial, sans-serif',fill:'#43645d'},(mode==='45'?'45°-Schema · nicht maßstabsgetreu':mode==='geo'?'Geografischer Verlauf · ohne Kartenhintergrund':'Minimalistische Darstellung · vereinfacht')));
 if(!all.length)svg.append(sv('text',{x:width/2,y:height/2,'text-anchor':'middle',fill:'#648078', 'font-size':22},'Noch keine Punkte. In der Karte beginnen.'));
 const occupied=[];
 for(let l of visibleItems){
 if(l.type){drawSvgObject(svg,l,xy);continue}
 let pts=(mode==='geo'?coords(l).map(c=>({lat:c[0],lng:c[1]})):l.points).map(xy);if(pts.length>1){
 let path=[pts[0]];for(let i=1;i<pts.length;i++){let [ax,ay]=pts[i-1],[bx,by]=pts[i];if(mode==='45'){let dx=bx-ax,dy=by-ay,d=Math.min(Math.abs(dx),Math.abs(dy));if(d>0&&Math.abs(Math.abs(dx)-Math.abs(dy))>.1)path.push(Math.abs(dx)>Math.abs(dy)?[bx-Math.sign(dx)*d,ay]:[ax,by-Math.sign(dy)*d]);}path.push(pts[i])}
 svg.append(sv('polyline',{points:path.map(v=>v.join(',')).join(' '),fill:'none',stroke:'#fff','stroke-width':l.width+6,'stroke-linecap':'round','stroke-linejoin':'round'}),sv('polyline',{points:path.map(v=>v.join(',')).join(' '),fill:'none',stroke:l.color,'stroke-width':l.width,'stroke-opacity':l.opacity,'stroke-dasharray':dashValue(l)||'none','stroke-linecap':'round','stroke-linejoin':'round'}))
 }stations(l)}
 function stations(l){l.points.forEach((v,i)=>{let [x,y]=xy(v);if(!v.station)return;svg.append(sv('circle',{cx:x,cy:y,r:8,fill:'white',stroke:l.color,'stroke-width':4}));if(p.labels&&v.name){let words=v.name.match(/.{1,24}(?:\s|$)|.{1,24}/g)||[v.name];let label=v.name.length>42?v.name.slice(0,39)+'…':v.name;let tw=Math.max(32,label.length*7.5);let candidates=[[x+13,y-12],[x-tw-13,y-12],[x+13,y+23],[x-tw-13,y+23],[x-tw/2,y-26]];let loc=candidates.find(([a,b])=>a>=30&&a+tw<width-30&&b>top-20&&b<height-bottom+20&&!occupied.some(o=>a<o[2]&&a+tw>o[0]&&b-15<o[3]&&b+3>o[1]))||candidates[0];occupied.push([loc[0],loc[1]-16,loc[0]+tw,loc[1]+4]);svg.append(sv('text',{x:loc[0],y:loc[1],'font-family':'Arial,sans-serif','font-size':14,'font-weight':700,fill:'#142c35',stroke:'#fff','stroke-width':4,'paint-order':'stroke'},label))}});}
 if(p.legend){let x=44,y=height-105;visibleLines.slice(0,18).forEach(l=>{let w=42+Math.min(l.name.length*8,210);if(x+w>width-30){x=44;y+=25}svg.append(sv('line',{x1:x,y1:y-5,x2:x+24,y2:y-5,stroke:l.color,'stroke-width':7,'stroke-linecap':'round'}),sv('text',{x:x+34,y,'font-size':14,'font-family':'Arial,sans-serif',fill:'#193e35'},l.name.length>26?l.name.slice(0,23)+'…':l.name));x+=w+20})}
 svg.append(sv('line',{x1:44,y1:height-45,x2:width-44,y2:height-45,stroke:'#d9e3e1'}),sv('text',{x:44,y:height-23,'font-size':12,'font-family':'Arial,sans-serif',fill:'#41615a'},'Routen Tool · © OpenStreetMap-Mitwirkende · Routing: OSRM · Nur Planungsdarstellung'));return svg
}
function drawDiagram(){$('diagram').replaceChildren(makeDiagram(p.mode))}
function render(){dirty();drawSidebar();$('map').hidden=p.mode!=='geo';$('diagram').hidden=p.mode==='geo';$('modeBadge').textContent=p.mode==='geo'?'GEOGRAFISCH':p.mode==='45'?'45°-SCHEMA':'MINIMALISTISCH';if(p.mode==='geo'){if(!$('editor').hidden)map.invalidateSize();drawMap()}else{drawMap();drawDiagram()}updatePosition();refreshBasemap()}
map.on('moveend',()=>{dirty();$('lat').value=map.getCenter().lat.toFixed(5);$('lng').value=map.getCenter().lng.toFixed(5);updatePosition()});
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
$('clearRoute').onclick=()=>{if(!canEdit(line()))return;record();invalidateRoad(line());render();status('Gerade Verbindungen aktiv.')};
$('route').onclick=async()=>{let l=line();if(l.points.length<2||busy||!canEdit(l))return;if(l.points.length>25){status('OSRM-Demo: höchstens 25 Punkte je Berechnung.');return}
 if(!confirm('Die Koordinaten dieser Linie werden zur PKW-Routenberechnung direkt aus deinem Browser an den öffentlichen OSRM-Demoserver gesendet. Keine vertraulichen Einsatzorte verwenden. Fortfahren?'))return;
 if(Date.now()-lastRoute<1200){status('Bitte kurz warten.');return}lastRoute=Date.now();
 let signature=JSON.stringify(l.points.map(v=>[v.lat,v.lng]));busy=true;drawSidebar();status('Straßenroute wird berechnet …');try{
 const controller=new AbortController();let timeout=setTimeout(()=>controller.abort(),15000);
 let response;try{const path=l.points.map(v=>v.lng.toFixed(6)+','+v.lat.toFixed(6)).join(';');response=await fetch('https://router.project-osrm.org/route/v1/driving/'+path+'?overview=full&geometries=geojson&steps=false',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})}finally{clearTimeout(timeout)}
 let a=await response.json();if(!response.ok)throw Error(a.error||'HTTP '+response.status);if(a.code!=='Ok'||!a.routes?.[0]?.geometry?.coordinates?.length)throw Error(a.code||'Keine Route');
 if(!p.lines.includes(l)||!canEdit(l)||signature!==JSON.stringify(l.points.map(v=>[v.lat,v.lng])))throw Error('Punkte wurden während der Berechnung geändert');
 let r=a.routes[0];if(!Number.isFinite(r.distance)||!Array.isArray(r.geometry.coordinates)||r.geometry.coordinates.length>100000||!r.geometry.coordinates.every(c=>Array.isArray(c)&&c.length>=2&&RTModel.validCoord([c[1],c[0]])))throw Error('Ungültige Routingantwort'); record();l.road={coordinates:r.geometry.coordinates.map(c=>[c[1],c[0]]),distance:r.distance};status('Straßenroute berechnet. Stationspunkte bleiben an ihrer gewählten Position.');
 }catch(e){status('Keine neue Straßenroute: '+e.message+'. Manuell weiterarbeiten oder erneut versuchen.')}finally{busy=false;render()}
};
function validate(d){
 if(!d||d.version!==1||!Array.isArray(d.lines)||d.lines.length<1||d.lines.length>18)throw Error('Ungültiges Projektformat');
 if(!Array.isArray(d.center)||d.center.length!==2||!d.center.every(Number.isFinite)||Math.abs(d.center[0])>85||Math.abs(d.center[1])>180)throw Error('Ungültiger Kartenmittelpunkt');
 const ids=new Set();for(let l of d.lines){if(typeof l.name!=='string'||l.name.length>60||typeof l.id!=='string'||ids.has(l.id)||!/^#[0-9a-f]{6}$/i.test(l.color)||!Array.isArray(l.points)||l.points.length>100)throw Error('Ungültige Linie');ids.add(l.id);for(let v of l.points)if(typeof v.name!=='string'||v.name.length>80||typeof v.station!=='boolean'||!Number.isFinite(v.lat)||!Number.isFinite(v.lng)||Math.abs(v.lat)>85||Math.abs(v.lng)>180)throw Error('Ungültiger Punkt');if(l.road&&(!Array.isArray(l.road.coordinates)||l.road.coordinates.length>100000||!l.road.coordinates.every(c=>Array.isArray(c)&&c.length===2&&c.every(Number.isFinite)&&Math.abs(c[0])<=85&&Math.abs(c[1])<=180)||!Number.isFinite(l.road.distance)))throw Error('Ungültige Routenlinie')}
 if(typeof d.title!=='string'||d.title.length>100)throw Error('Ungültiger Titel');d.id=typeof d.id==='string'&&/^[a-zA-Z0-9-]{1,70}$/.test(d.id)?d.id:uid();d.mode=['geo','minimal','45'].includes(d.mode)?d.mode:'geo';d.zoom=Math.max(3,Math.min(19,Number(d.zoom)||14));d._revision=Number.isInteger(d._revision)&&d._revision>=0?d._revision:0;d.labels=d.labels!==false;d.legend=d.legend!==false;d.basemap=RTBasemap.normalize(d.basemap);return RTModel.normalize(d,uid)
}
function activate(d){const next=validate(d);basemap.stop();p=next;paletteKey='';active=p.lines[0].id;activeLayer=p.lines[0].layerId;selected.clear();past=[];future=[];draft=[];tool='select';adding=false;$('map').hidden=p.mode!=='geo';$('diagram').hidden=p.mode==='geo';showEditor();map.setView(p.center,p.zoom);render();status('Projekt geöffnet.');updatePosition()}
function download(blob,ext){let a=document.createElement('a');let url=URL.createObjectURL(blob);a.href=url;a.download=(p.title.replace(/[^\p{L}\p{N} _-]/gu,'_')||'Routen Tool')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('download').onclick=()=>{dirty();download(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),'.json')};
$('file').onchange=async()=>{try{let f=$('file').files[0];if(!f)return;if(f.size>5000000)throw Error('Datei größer als 5 MB');let d=validate(JSON.parse(await f.text()));if(confirm('Aktuellen Plan durch diese Datei ersetzen?'))activate(d)}catch(e){status('Import: '+e.message);$('libraryStatus').textContent='Import: '+e.message}finally{$('file').value=''}};
$('svgExport').onclick=()=>{let s=makeDiagram(p.mode);download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(s)],{type:'image/svg+xml;charset=utf-8'}),'.svg')};
$('print').onclick=()=>{document.body.classList.remove('map-print');drawDiagram();window.print()};
$('mapPrint').onclick=async()=>{
 if(p.mode!=='geo')return;
 if(RTBasemap.kind(p.basemap)!=='blank'&&(basemap.current==='blank'||basemap.state==='loading'||basemap.state==='error')){status('Bitte Onlinekarte zuerst vollständig laden.');return}
 if(basemap.current==='vector'){
  $('mapPrint').disabled=true;status('Vektorkarte für Druck vorbereiten …');
  const ok=await basemap.preparePrint();$('mapPrint').disabled=false;
  if(!ok){status('Kartenhintergrund konnte nicht für den Druck erfasst werden. Erneut versuchen oder Diagramm-PDF verwenden.');return}
 }
 let el=$('map'),rect=el.getBoundingClientRect();document.body.style.setProperty('--map-w',rect.width+'px');document.body.style.setProperty('--map-h',rect.height+'px');document.body.style.setProperty('--map-scale',String(Math.min(1040/rect.width,570/rect.height)));printingMap=true;drawMap();document.body.classList.add('map-print');window.print();
};
window.addEventListener('afterprint',()=>{document.body.classList.remove('map-print');basemap.removePrintImage();if(printingMap){printingMap=false;drawMap()}});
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
$('copy').onclick=()=>{if(confirm('Plan unter neuer Projekt-ID als Kopie in diesem Browser speichern?')){p.id=uid();p._revision=0;past=[];future=[];p.title=(p.title.slice(0,90)+' (Kopie)');render();save()}};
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
 requestAnimationFrame(()=>{if(!$('editor').hidden&&p.mode==='geo'){map.invalidateSize({animate:false});drawMap();refreshBasemap()}});
}
function showDashboard(){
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
const tabs={lines:['tabLines','linesPanel'],objects:['tabObjects','objectsPanel'],layers:['tabLayers','layersPanel'],map:['tabMap','mapPanel'],output:['tabExport','outputPanel']};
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
  detail.textContent=d.lines.length+(d.lines.length===1?' Linie':' Linien')+' · '+points+(points===1?' Punkt':' Punkte')+(d.objects.length?' · '+d.objects.length+' Obj.':'');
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

$('selectTool').onclick=()=>switchTool('select');
window.matchMedia('(max-width: 850px)').addEventListener('change',e=>setInspector(!e.matches));
let clipboard=[],printingMap=false;
function numberValue(el,min,max){const n=Number(el.value);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):min}
function updateLine(key,val){const l=line();if(!canEdit(l)||l[key]===val)return;record();l[key]=val;render()}
$('lineLayer').onchange=()=>{const l=layerOf($('lineLayer').value);if(l&&l.visible&&!l.locked){updateLine('layerId',l.id);activeLayer=l.id;render()}};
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
 const grp=new Map(),items=RTModel.copy(clipboard);
 for(const item of items){
  item.id=uid();item.name=item.name.slice(0,(item.type?100:60)-8)+' (Kopie)';
  if(item.groupId){if(!grp.has(item.groupId))grp.set(item.groupId,uid());item.groupId=grp.get(item.groupId)}
  if(!item.type)for(const pt of item.points)pt.id=uid();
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

try{applyTheme(localStorage.getItem(THEME_KEY)==='dark'?'dark':'light')}catch{applyTheme('light')}
openPanel(currentTab,false);setInspector(inspectorOpen);render();updatePosition();showDashboard();
