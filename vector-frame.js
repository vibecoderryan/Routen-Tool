/* Runs only inside the opaque-origin, noninteractive vector-map iframe. */
(function(){
 'use strict';
 const model=globalThis.RTBasemap;
 let map=null,seq=0,appliedSeq=-1,currentView=null,abort=null,styleReady=false,loadedSent=false,styleChanging=false,tileErrors=false;
 function send(type,extra={}){parent.postMessage({channel:'rt-vector',type,...extra},'*')}
 function validView(v){return v&&[v.lng,v.lat,v.zoom].every(Number.isFinite)&&Math.abs(v.lng)<=180&&Math.abs(v.lat)<=85&&v.zoom>=0&&v.zoom<=22}
 function jump(v){
  if(!validView(v))return;
  currentView=v;
  if(map){map.resize();map.jumpTo({center:[v.lng,v.lat],zoom:v.zoom,bearing:0,pitch:0})}
 }
 function reportLoaded(){
  if(appliedSeq!==seq||!styleReady||styleChanging||loadedSent)return;
  loadedSent=true;send('loaded',{seq});if(tileErrors)send('warning',{seq});
 }
 function construct(style,view){
  if(!globalThis.maplibregl)throw Error('MapLibre nicht geladen');
  const v=validView(view)?view:{lng:0,lat:0,zoom:2};
  map=new maplibregl.Map({container:'vectorCanvas',style,center:[v.lng,v.lat],zoom:v.zoom,interactive:false,attributionControl:false,bearing:0,pitch:0,renderWorldCopies:true,canvasContextAttributes:{preserveDrawingBuffer:true}});
  map.on('error',()=>{tileErrors=true;if(styleReady&&loadedSent)send('warning',{seq})});
  map.on('idle',()=>{if(appliedSeq===seq&&map.isStyleLoaded?.()){styleReady=true;styleChanging=false}reportLoaded()});
  map.on('style.load',()=>{if(appliedSeq===seq){styleReady=true;styleChanging=false}});
  map.on('load',()=>{if(appliedSeq===seq){styleReady=true;styleChanging=false;reportLoaded()}});
  map.on('webglcontextlost',()=>send('error',{seq}));
 }
 async function config(msg){
  if(!Number.isInteger(msg.seq)||msg.seq<seq||!validView(msg.view)||!model)return;
  const selected=model.normalize(msg.config);
  if(model.kind(selected)!=='vector')return;
  seq=msg.seq;const mine=seq;styleReady=false;loadedSent=false;styleChanging=true;tileErrors=false;
  jump(msg.view);if(abort)abort.abort();abort=new AbortController();
  const base=model.baseURL(selected);
  try{
   const response=await fetch(base,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const raw=await response.json();if(mine!==seq)return;
   const style=model.prepare(raw,selected,base);
   appliedSeq=mine;if(map){map.setStyle(style,{diff:false});jump(currentView)}else construct(style,currentView);
  }catch(e){if(mine===seq&&e.name!=='AbortError'){styleChanging=false;send('error',{seq:mine})}}
 }
 function capture(msg){
  if(typeof msg.request!=='string'||!map||!styleReady){send('snapshot',{request:msg.request,image:null});return}
  jump(msg.view);
  const token=seq;let done=false,timer;
  const finish=()=>{
   if(done)return;done=true;clearTimeout(timer);map.off('idle',finish);
   try{send('snapshot',{request:msg.request,image:token===seq?map.getCanvas().toDataURL('image/png'):null})}catch{send('snapshot',{request:msg.request,image:null})}
  };
  if(map.loaded()){map.once('render',finish);map.triggerRepaint()}else map.once('idle',finish);
  timer=setTimeout(()=>{if(!done){done=true;map.off('idle',finish);map.off('render',finish);send('snapshot',{request:msg.request,image:null})}},3000);
 }
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.data?.channel!=='rt-basemap')return;
  const m=e.data;if(m.type==='config')config(m);else if(m.type==='view')jump(m.view);else if(m.type==='capture')capture(m);
 });
 window.addEventListener('resize',()=>{if(map)map.resize()});
 if(!globalThis.maplibregl||!model)send('fatal');else send('hello');
})();
