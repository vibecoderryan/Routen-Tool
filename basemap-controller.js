/* Routen Tool 1.3 – Leaflet basemap switcher. Vector renderer is sandboxed. */
(function(root){
 'use strict';
 const model=root.RTBasemap;
 const ATTR='<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · © <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-Mitwirkende</a>';
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 function frameDocument(base){
  const origin=new URL(base).origin;
  const script=f=>esc(new URL(f,base).href);
  const csp="default-src 'none'; script-src "+origin+" https://unpkg.com; style-src 'unsafe-inline' https://unpkg.com; connect-src https://tiles.openfreemap.org https://unpkg.com; img-src data: blob: https://tiles.openfreemap.org; font-src data: https://tiles.openfreemap.org; worker-src blob:; child-src blob:; base-uri 'none'; form-action 'none'";
  // Keep the externally loaded renderer in a unique, opaque-origin sandbox.
  return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="'+esc(csp)+'"><link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.css"><style>html,body,#vectorCanvas{margin:0;width:100%;height:100%;overflow:hidden;background:transparent} .maplibregl-canvas{outline:none}</style><script defer src="https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.js"><\/script><script defer src="'+script('basemap-style.js')+'"><\/script><script defer src="'+script('vector-frame.js')+'"><\/script></head><body><div id="vectorCanvas"></div></body></html>';
 }
 class Controller{
  constructor({map,tile,container,onState}){
   this.map=map;this.tile=tile;this.container=container;this.onState=onState;this.allowed=new Set();this.config=model.normalize(null);this.shown=false;
   this.current='blank';this.state='blank';this.message='Leere Zeichenfläche – kein Kartendienst verbunden.';this.signature='';this.seq=0;this.ready=false;this.pending=new Map();this.frame=null;this.timer=null;this.raf=0;this.rasterActive=false;this.printImage=null;
   this.handleMessage=e=>this.messageEvent(e);window.addEventListener('message',this.handleMessage);
   this.map.on('move zoom resize',()=>this.scheduleView());
   this.tile.on('tileload',()=>{if(this.current==='raster')this.setState('ready','OSM-Standardkarte aktiv.')});
   this.tile.on('tileerror',()=>{if(this.current==='raster')this.setState('warning','Einige OSM-Kacheln konnten nicht geladen werden. Die Zeichnung bleibt erhalten.')});
  }
  setState(state,message){this.state=state;this.message=message;this.onState?.({state,message,kind:this.current,configured:model.kind(this.config)})}
  authorize(kind){if(kind==='raster'||kind==='vector')this.allowed.add(kind)}
  isAllowed(config){const kind=model.kind(config);return kind==='blank'||this.allowed.has(kind)}
  refresh(config,shown){
   this.config=model.normalize(config);this.shown=!!shown;
   const kind=model.kind(this.config);
   if(!this.shown||kind==='blank'){this.stop();this.setState('blank',kind==='blank'?'Leere Zeichenfläche – kein Kartendienst verbunden.':'Onlinekarte wird erst im Karteneditor angezeigt.');return}
   if(!this.allowed.has(kind)){this.stop();this.setState('consent','Gespeicherte Onlinekarte. Zum Laden bitte aktivieren.');return}
   if(kind==='raster'){
    if(this.current==='raster')return;
    this.stop();this.current='raster';this.rasterActive=true;this.setState('loading','OSM-Standardkarte wird geladen …');this.tile.addTo(this.map);return;
   }
   const signature=JSON.stringify(this.config);
   if(this.current==='vector'&&signature===this.signature)return;
   if(this.current!=='vector'){
    this.stop();this.current='vector';this.signature=signature;this.seq++;this.ready=false;
    const frame=document.createElement('iframe');frame.className='rt-vector-frame';frame.classList.toggle('is-gray',this.config.style==='gray');frame.title='Vektor-Kartenhintergrund';frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
    frame.srcdoc=frameDocument(document.baseURI);
    this.frame=frame;this.container.prepend(frame);
    this.map.attributionControl?.addAttribution(ATTR);
    this.setState('loading','Vektorkarte wird geladen …');this.arm();return;
   }
   this.signature=signature;this.seq++;this.frame?.classList.toggle('is-gray',this.config.style==='gray');this.setState('loading','Kartenstil wird angewendet …');this.arm();if(this.ready)this.sendConfig();
  }
  arm(){clearTimeout(this.timer);this.timer=setTimeout(()=>{if(this.current==='vector'&&this.state==='loading')this.setState('error','Vektorkarte nicht erreichbar. Erneut versuchen oder OSM Standard wählen.')},25000)}
  stop(){
   clearTimeout(this.timer);this.timer=null;if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;
   if(this.rasterActive){this.map.removeLayer(this.tile);this.rasterActive=false}
   if(this.frame){this.frame.remove();this.frame=null;this.map.attributionControl?.removeAttribution(ATTR)}
   for(const p of this.pending.values()){clearTimeout(p.timer);p.resolve(null)}this.pending.clear();
   this.removePrintImage();this.current='blank';this.ready=false;this.signature='';
  }
  retry(){
   const config=this.config,shown=this.shown;this.stop();this.refresh(config,shown);
  }
  view(){
   const center=this.map.getCenter(),lng=((center.lng+180)%360+360)%360-180;
   return {lng,lat:Math.max(-85,Math.min(85,center.lat)),zoom:Math.max(0,this.map.getZoom()-1)};
  }
  send(payload){this.frame?.contentWindow?.postMessage({channel:'rt-basemap',...payload},'*')}
  sendConfig(){this.send({type:'config',seq:this.seq,config:this.config,view:this.view()})}
  scheduleView(){
   if(!this.ready||this.current!=='vector'||this.raf)return;
   this.raf=requestAnimationFrame(()=>{this.raf=0;if(this.ready&&this.current==='vector')this.send({type:'view',view:this.view()})});
  }
  messageEvent(e){
   if(!this.frame||e.source!==this.frame.contentWindow||e.origin!=='null'||e.data?.channel!=='rt-vector')return;
   const v=e.data;
   if(v.type==='hello'){this.ready=true;this.sendConfig();return}
   if(v.type==='fatal'){clearTimeout(this.timer);this.setState('error','Vektorkarte konnte nicht gestartet werden. Erneut versuchen oder OSM Standard wählen.');return}
   if(v.type==='snapshot'){
    const p=this.pending.get(v.request);if(!p)return;
    clearTimeout(p.timer);this.pending.delete(v.request);
    p.resolve(typeof v.image==='string'&&v.image.length<24_000_000&&v.image.startsWith('data:image/png;base64,')?v.image:null);return;
   }
   if(v.seq!==this.seq)return;
   if(v.type==='loaded'){clearTimeout(this.timer);this.setState('ready',model.names[this.config.style]+' aktiv.')}
   if(v.type==='error'){clearTimeout(this.timer);this.setState('error','Vektorkarte nicht verfügbar. Erneut versuchen oder OSM Standard wählen.')}
   if(v.type==='warning'&&this.state==='ready')this.setState('warning','Einige Kartendaten fehlen. Die Zeichnung bleibt erhalten.');
  }
  capture(){
   if(this.current!=='vector'||!this.ready||!['ready','warning'].includes(this.state))return Promise.resolve(null);
   const request=String(Date.now())+'-'+Math.random().toString(36).slice(2);
   return new Promise(resolve=>{
    const timer=setTimeout(()=>{this.pending.delete(request);resolve(null)},5000);
    this.pending.set(request,{resolve,timer});this.send({type:'capture',request,view:this.view()});
   });
  }
  async preparePrint(){
   if(this.current!=='vector')return true;
   const image=await this.capture();if(!image)return false;
   this.removePrintImage();const img=document.createElement('img');img.className='rt-vector-print';img.classList.toggle('is-gray',this.config.style==='gray');img.alt='Kartengrundlage';img.src=image;
   this.container.prepend(img);this.printImage=img;
   try{if(img.decode)await img.decode()}catch{this.removePrintImage();return false}
   return true;
  }
  removePrintImage(){if(this.printImage){this.printImage.remove();this.printImage=null}}
 }
 root.RTBasemapController=Controller;
 if(typeof module!=='undefined'&&module.exports)module.exports={Controller,frameDocument};
})(globalThis);
