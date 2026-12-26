/* Routen Tool 1.3 – styles shared by editor and isolated vector renderer. */
(function(root){
 'use strict';
 const styles=['blank','standard','light','dark','gray','roads','nolabels','custom'];
 const names={blank:'Leere Zeichenfläche',standard:'OSM Standard',light:'Hell & minimalistisch',dark:'Dunkel',gray:'Schwarz-Weiß',roads:'Nur Straßen',nolabels:'Ohne Beschriftungen',custom:'Individuelle Kartenfarben'};
 const palette={land:'#f4f3ef',water:'#a9c8dc',green:'#c6d9ba',building:'#d9d4cd',road:'#ffffff',label:'#354254'};
 const gray={land:'#f4f4f4',water:'#d0d0d0',green:'#e4e4e4',building:'#c9c9c9',road:'#ffffff',label:'#434343'};
 const roads={land:'#f5f5f5',water:'#d0d0d0',green:'#e4e4e4',building:'#d9d9d9',road:'#d2d6db',label:'#454b53'};
 const validColor=x=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 function normalize(value){
  const v=value&&typeof value==='object'?value:{};
  const out={style:styles.includes(v.style)?v.style:'blank',labels:v.labels!==false,palette:{...palette}};
  for(const key of Object.keys(palette))if(validColor(v.palette?.[key]))out.palette[key]=v.palette[key];
  return out;
 }
 const kind=v=>v.style==='blank'?'blank':v.style==='standard'?'raster':'vector';
 const baseURL=v=>'https://tiles.openfreemap.org/styles/'+(v.style==='dark'?'dark':'positron');
 function url(value,base){if(typeof value!=='string')return value;return new URL(value,base).href.replace(/%7B/gi,'{').replace(/%7D/gi,'}')}
 function shade(c,amount){return '#'+[1,3,5].map(i=>Math.max(0,Math.min(255,parseInt(c.slice(i,i+2),16)+amount)).toString(16).padStart(2,'0')).join('')}
 function classify(layer){
  const source=(layer['source-layer']||'').toLowerCase(),id=(layer.id||'').toLowerCase();
  if(layer.type==='background')return 'land';
  if(layer.type==='symbol')return 'label';
  if(source==='water'||source==='waterway'||/water|river|ocean|lake/.test(id))return 'water';
  if(source==='building'||/building/.test(id))return 'building';
  if(source==='transportation'||source==='transportation_name'||/road|street|bridge|tunnel|highway|path|rail|motorway|track/.test(id))return 'road';
  if(source==='park'||source==='landcover'||/park|wood|forest|grass|garden|green|vegetation|cemetery/.test(id))return 'green';
  if(source==='landuse'&&/park|wood|forest|grass|garden|green|recreation|cemetery/.test(id))return 'green';
  return 'land';
 }
 function isRoadLayer(l){
  if(l.type==='background')return true;
  const source=l['source-layer'],id=(l.id||'').toLowerCase();
  if(!['transportation','transportation_name'].includes(source))return false;
  return !/rail|tram|train|subway|transit|ferry|aerial|runway|aeroway|airport|ship|pier/.test(id);
 }
 function roadFilter(l){
  // OpenMapTiles transportation classes; preserve existing style restrictions.
  const allowed=['motorway','trunk','primary','secondary','tertiary','minor','service','track','path','raceway','busway','bus_guideway','construction','residential','living_street','unclassified','road','pedestrian','footway','cycleway','steps','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link'];
  // Legacy filter syntax is widely used by OpenMapTiles styles; combine using 'all' only with legacy filters.
  const old=l.filter;
  function legacy(f){return Array.isArray(f)&&(['all','any','none'].includes(f[0])?f.slice(1).every(legacy):['==','!=','<','<=','>','>=','in','!in','has','!has'].includes(f[0])&&typeof f[1]==='string')}
  const clause=['in','class',...allowed];
  if(!old)l.filter=clause;
  else if(legacy(old))l.filter=['all',old,clause];
  // For expression-style filters use an expression condition, not legacy syntax.
  else l.filter=['all',old,['in',['get','class'],['literal',allowed]]];
 }
 function recolor(l,colors){
  const cat=classify(l),base=colors[cat];l.paint=l.paint||{};
  for(const key of Object.keys(l.paint)){
   if(!key.endsWith('-color'))continue;
   if(key==='text-halo-color'||key==='icon-halo-color')l.paint[key]=colors.land;
   else if(cat==='road'&&/casing|outline|border/.test(l.id))l.paint[key]=shade(base,-35);
   else if(key==='fill-outline-color')l.paint[key]=shade(base,-22);
   else if(cat==='land'&&l.type==='line')l.paint[key]=shade(base,-28);
   else l.paint[key]=base;
  }
  if(l.type==='background')l.paint['background-color']=colors.land;
  if(l.type==='fill')l.paint['fill-color']=base;
  if(l.type==='fill'&&cat==='building')l.paint['fill-outline-color']=shade(base,-22);
  if(l.type==='line')l.paint['line-color']=cat==='road'&&/casing|outline|border/.test(l.id)?shade(base,-35):cat==='land'?shade(base,-28):base;
  if(l.type==='symbol'){l.paint['text-color']=colors.label;l.paint['text-halo-color']=colors.land;}
  if(l.type==='circle')l.paint['circle-color']=base;
  if(l.type==='fill-extrusion')l.paint['fill-extrusion-color']=base;
 }
 function prepare(raw,config,base){
  const c=normalize(config);
  if(!raw||raw.version!==8||!Array.isArray(raw.layers)||!raw.sources||typeof raw.sources!=='object')throw Error('Ungültiger Vektorkartenstil');
  const out=copy(raw);
  if(typeof out.sprite==='string')out.sprite=url(out.sprite,base);
  else if(Array.isArray(out.sprite))out.sprite=out.sprite.map(s=>({...s,url:url(s.url,base)}));
  if(out.glyphs)out.glyphs=url(out.glyphs,base);
  for(const source of Object.values(out.sources)){
   if(source.url)source.url=url(source.url,base);
   if(Array.isArray(source.tiles))source.tiles=source.tiles.map(t=>url(t,base));
   if(typeof source.data==='string')source.data=url(source.data,base);
  }
  if(c.style==='roads'){
   out.layers=out.layers.filter(isRoadLayer);
   out.layers.forEach(l=>{if(l.type!=='background')roadFilter(l)});
  }
  if(!c.labels||c.style==='nolabels')out.layers=out.layers.filter(l=>l.type!=='symbol');
  const colors=c.style==='gray'?gray:c.style==='roads'?roads:c.style==='custom'?c.palette:null;
  if(colors)out.layers.forEach(l=>recolor(l,colors));
  // Flat Mercator terrain: coordinates remain aligned with the Leaflet editor.
  delete out.terrain;delete out.projection;delete out.light;delete out.sky;
  return out;
 }
 const api={styles,names,palette,normalize,kind,baseURL,prepare,classify,isRoadLayer,shade};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RTBasemap=api;
})(globalThis);
