/* Routen Tool 1.2 – project-model helpers; also usable in Node tests. */
(function(root){
 'use strict';
 const types=['polygon','building','arrow','text','symbol'];
 const names={polygon:'Fläche',building:'Gebäude',arrow:'Pfeil',text:'Text',symbol:'Symbol'};
 const shapes=['circle','square','diamond','triangle','cross','stage','wc','food','parking','stop','road','exit','aid','assembly','house','power','custom'];
 const color=(x,fallback)=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x)?x:fallback;
 const finite=(x,min,max,fallback)=>typeof x==='number'&&Number.isFinite(x)?Math.max(min,Math.min(max,x)):fallback;
 const validCoord=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)&&Math.abs(x[0])<=85&&Math.abs(x[1])<=180;
 const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 function newLayer(id,name){return {id,name,visible:true,locked:false}}
 function normalize(p,uid){
  // Legacy projects had no layers or drawing objects. Add one layer without changing any coordinates.
  if(p.layers===undefined)p.layers=[newLayer('layer-base','Zeichnung')];
  if(!Array.isArray(p.layers)||!p.layers.length||p.layers.length>32)throw Error('Ungültige Ebenen');
  const layerIds=new Set();
  for(const l of p.layers){
   if(!l||!validId(l.id)||layerIds.has(l.id)||typeof l.name!=='string'||l.name.length>60)throw Error('Ungültige Ebene');
   layerIds.add(l.id);l.visible=l.visible!==false;l.locked=l.locked===true;
  }
  const ids=new Set();
  for(const line of p.lines){
   if(!validId(line.id)||ids.has(line.id))throw Error('Ungültige Linien-ID');
   ids.add(line.id);
   if(line.layerId===undefined)line.layerId=p.layers[0].id;
   if(!layerIds.has(line.layerId))throw Error('Linie ohne gültige Ebene');
   line.groupId=validId(line.groupId)?line.groupId:null;
   line.width=finite(line.width,1,18,5);
   line.opacity=finite(line.opacity,.1,1,1);
   line.dash=['solid','dash','dot'].includes(line.dash)?line.dash:'solid';
  }
  if(p.objects===undefined)p.objects=[];
  if(!Array.isArray(p.objects)||p.objects.length>500)throw Error('Ungültige Zeichenobjekte');
  for(const o of p.objects){
   if(!o||!validId(o.id)||ids.has(o.id)||!types.includes(o.type)||!layerIds.has(o.layerId))throw Error('Ungültiges Zeichenobjekt');
   ids.add(o.id);if(!Array.isArray(o.points)||!o.points.every(validCoord))throw Error('Ungültige Objektkoordinaten');
   if(o.type==='polygon'&&(o.points.length<3||o.points.length>100)||o.type==='building'&&o.points.length!==4||o.type==='arrow'&&o.points.length!==2||['text','symbol'].includes(o.type)&&o.points.length!==1)throw Error('Ungültige Objektgeometrie');
   o.name=typeof o.name==='string'?o.name.slice(0,100):names[o.type];o.text=typeof o.text==='string'?o.text.slice(0,100):'';
   o.color=color(o.color,'#2563eb');o.fill=color(o.fill,'#93c5fd');o.width=finite(o.width,1,18,3);
   o.opacity=finite(o.opacity,.1,1,1);o.fillOpacity=finite(o.fillOpacity,0,1,.35);o.size=finite(o.size,10,64,22);
   o.dash=['solid','dash','dot'].includes(o.dash)?o.dash:'solid';
   o.symbol=shapes.includes(o.symbol)?o.symbol:'circle';o.groupId=validId(o.groupId)?o.groupId:null;
  }
  p.snapGrid=p.snapGrid===true;p.snapObjects=p.snapObjects===true;
  return p;
 }
 const getLayer=(p,id)=>p.layers.find(x=>x.id===id);
 const visible=(p,x)=>!!getLayer(p,x.layerId)?.visible;
 const editable=(p,x)=>visible(p,x)&&!getLayer(p,x.layerId).locked;
 const allItems=p=>[...p.lines,...p.objects];
 const itemsInLayer=(p,id)=>allItems(p).filter(x=>x.layerId===id);
 function ordered(p){return p.layers.flatMap(layer=>layer.visible?itemsInLayer(p,layer.id):[])}
 function rectangle(a,b){return [[a[0],a[1]],[a[0],b[1]],[b[0],b[1]],[b[0],a[1]]]}
 function newObject(id,type,layerId,points,opts={}){
  return {id,type,layerId,points:copy(points),groupId:null,name:names[type],text:type==='text'?(opts.text||'Text'):'',color:opts.color||'#2563eb',fill:type==='building'?'#9ca3af':opts.fill||'#93c5fd',width:3,opacity:1,fillOpacity:type==='building'?.6:.35,size:type==='text'?16:24,dash:'solid',symbol:shapes.includes(opts.symbol)?opts.symbol:'circle'};
 }
 function positions(item){return item.type?item.points:item.points.map(v=>[v.lat,v.lng])}
 function moveItem(item,dy,dx){
  // Validate before applying; caller can reject all changes atomically.
  if(!positions(item).every(([y,x])=>validCoord([y+dy,x+dx])))return false;
  if(item.type)item.points=item.points.map(([y,x])=>[y+dy,x+dx]);
  else {if(root.RTRoute)root.RTRoute.translate(item,dy,dx);else {for(const v of item.points){v.lat+=dy;v.lng+=dx}item.road=null}}
  return true;
 }
 function groupSelection(p,selected,id){const el=allItems(p).find(x=>x.id===id);if(!el||!editable(p,el))return [];return el.groupId?allItems(p).filter(x=>x.groupId===el.groupId&&editable(p,x)).map(x=>x.id):[id]}
 function cloneItems(p,selected,uid){
  const found=allItems(p).filter(x=>selected.has(x.id)&&editable(p,x)),groups=new Map(),nodes=new Map();
  const lines=found.filter(x=>!x.type).length,objects=found.length-lines;
  if(p.lines.length+lines>18||p.objects.length+objects>500)throw Error('Objektlimit erreicht');
  return found.map(item=>{
   const out=copy(item);out.id=uid();out.name=(out.name.slice(0,(out.type?100:60)-8)+' (Kopie)');
   if(out.groupId){if(!groups.has(out.groupId))groups.set(out.groupId,uid());out.groupId=groups.get(out.groupId)}
   if(!out.type){if(root.RTRoute)root.RTRoute.cloneReferences(out,uid,nodes);else for(const v of out.points)v.id=uid()}
   return out;
  });
 }
 let api={types,names,shapes,validCoord,validId,copy,newLayer,normalize,getLayer,visible,editable,allItems,itemsInLayer,ordered,rectangle,newObject,positions,moveItem,groupSelection,cloneItems};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RTModel=api;
})(globalThis);
