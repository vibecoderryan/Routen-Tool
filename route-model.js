/* Routen Tool 1.4 – per-leg routing and explicit shared waypoints. */
(function(root){
 'use strict';
 const validCoord=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&Math.abs(a[0])<=85&&Math.abs(a[1])<=180;
 const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const loc=p=>[p.lat,p.lng];
 const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
 const pair=(a,b)=>a.id+'>'+b.id;
 const validColor=x=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x);
 const rad=Math.PI/180;
 function distance(a,b){const phi=(b[0]-a[0])*rad,lambda=(b[1]-a[1])*rad,q=Math.sin(phi/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(lambda/2)**2;return 6371008.8*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,q))))}
 function length(a){let d=0;for(let i=1;i<a.length;i++)d+=distance(a[i-1],a[i]);return d}
 function clean(path){const a=[];for(const x of path)if(!same(a[a.length-1],x))a.push([...x]);return a}
 function withEnds(path,a,b){return clean([a,...path,b])}
 function newSegment(a,b){return {from:a.id,to:b.id,mode:'auto',color:null,geometry:null,source:null,distance:null,anchors:[loc(a),loc(b)]}}
 function normalizeLine(l,uid){
  const found=new Set();
  for(const p of l.points){
   if(!validId(p.id)||found.has(p.id))p.id=uid();
   found.add(p.id);p.nodeId=validId(p.nodeId)?p.nodeId:null;
  }
  l.profile=l.profile==='foot'?'foot':'car';l.arrows=l.arrows===true;l.numbered=l.numbered===true;l.endpoints=l.endpoints===true;
  l.parallelOffset=Number.isFinite(l.parallelOffset)?Math.max(-24,Math.min(24,l.parallelOffset)):0;
  if(l.segments===undefined){
   l.segments=l.points.slice(1).map((b,i)=>newSegment(l.points[i],b));
   if(l.road?.coordinates?.length>1&&l.segments.length){
    const path=l.road.coordinates,indices=[0];
    for(let i=1;i<l.points.length-1;i++){
     let best=indices[i-1],delta=Infinity;
     for(let j=best;j<path.length;j++){const d=distance(loc(l.points[i]),path[j]);if(d<delta){delta=d;best=j}}
     indices.push(best);
    }
    indices.push(path.length-1);
    const parts=l.segments.map((seg,i)=>withEnds(path.slice(indices[i],indices[i+1]+1),loc(l.points[i]),loc(l.points[i+1])));
    const lengths=parts.map(length),total=lengths.reduce((a,b)=>a+b,0);
    l.segments.forEach((s,i)=>{s.geometry=parts[i];s.source='legacy';s.distance=total?Math.max(0,l.road.distance)*lengths[i]/total:0});
   }
  }else{
   if(!Array.isArray(l.segments)||l.segments.length>99)throw Error('Ungültige Routenabschnitte');
   let count=0;const keys=new Set();
   for(const s of l.segments){
    if(!s||!validId(s.from)||!validId(s.to)||keys.has(s.from+'>'+s.to)||!['auto','manual'].includes(s.mode))throw Error('Ungültiger Routenabschnitt');
    keys.add(s.from+'>'+s.to);
    if(s.geometry!==null&&s.geometry!==undefined&&(!Array.isArray(s.geometry)||s.geometry.length<2||s.geometry.length>100002||!s.geometry.every(validCoord)))throw Error('Ungültiger Abschnittsverlauf');
    count+=s.geometry?.length||0;if(count>120000)throw Error('Routenverlauf zu groß');
    s.geometry=s.geometry?.length?clean(s.geometry):null;if(s.geometry?.length<2)s.geometry=null;
    s.anchors=Array.isArray(s.anchors)&&s.anchors.length===2&&s.anchors.every(validCoord)?s.anchors:null;
    s.color=validColor(s.color)?s.color:null;
    s.source=['car','foot','legacy','manual'].includes(s.source)?s.source:null;
    if(s.mode==='manual')s.source='manual';
    if(s.mode==='auto'&&s.source==='manual'){s.source=null;s.geometry=null}
    if(s.mode==='auto'&&s.source&&s.source!=='legacy'&&s.source!==l.profile){s.source=null;s.geometry=null}
    s.distance=Number.isFinite(s.distance)&&s.distance>=0?s.distance:null;
   }
  }
  // Old combined route is now represented exactly by the saved segments.
  l.road=null;sync(l);return l;
 }
 function sync(l,uid){
  l.segments=l.segments||[];
  if(uid){const seen=new Set();for(const p of l.points){if(!validId(p.id)||seen.has(p.id))p.id=uid();seen.add(p.id)}}
  const index=new Map(l.segments.map(s=>[s.from+'>'+s.to,s]));
  l.segments=l.points.slice(1).map((b,i)=>{
   const a=l.points[i],s=index.get(pair(a,b))||newSegment(a,b),ends=[loc(a),loc(b)];
   if(!s.anchors||!same(s.anchors[0],ends[0])||!same(s.anchors[1],ends[1])){
    if(s.mode==='manual'&&s.geometry?.length>1)s.geometry=withEnds(s.geometry.slice(1,-1),...ends);
    else{s.geometry=null;s.distance=null;s.source=null}
   }
   s.anchors=ends;if(s.mode==='manual'){s.distance=null;s.source=s.geometry?'manual':null}
   if(s.mode==='auto'&&!s.geometry){s.distance=null;s.source=null}
   return s;
  });l.road=null;return l;
 }
 const segmentPath=(l,i)=>{const s=l.segments[i];return s?.geometry?.length>1?s.geometry:[loc(l.points[i]),loc(l.points[i+1])]};
 const coords=l=>l.points.length<2?l.points.map(loc):clean(l.segments.flatMap((s,i)=>segmentPath(l,i)));
 const distanceOf=(l,i)=>{const s=l.segments[i];return s.mode==='auto'&&s.geometry&&Number.isFinite(s.distance)?s.distance:length(segmentPath(l,i))};
 const summary=l=>({distance:l.segments.reduce((a,s,i)=>a+distanceOf(l,i),0),manual:l.segments.filter(s=>s.mode==='manual').length,pending:l.segments.filter(s=>s.mode==='auto'&&!s.geometry).length,computed:l.segments.filter(s=>s.mode==='auto'&&s.geometry).length});
 const format=m=>m>=1000?(m/1000).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' km':Math.round(m).toLocaleString('de-DE')+' m';
 function setProfile(l,profile){if(profile===l.profile)return;l.profile=profile;for(const s of l.segments)if(s.mode==='auto'){s.geometry=null;s.distance=null;s.source=null}}
 function setMode(l,i,mode){
  const s=l.segments[i];if(!s||s.mode===mode)return;s.mode=mode;s.source=null;s.distance=null;
  if(mode==='manual'&&s.geometry){s.geometry=thin(s.geometry,62);s.source='manual'}else s.geometry=null;
 }
 function thin(points,max){
  if(points.length<=max)return copy(points);
  // Preserve the most significant bends while capping the number of handles.
  const scale=Math.max(.08,Math.cos(points[0][0]*rad)),chosen=new Set([0,points.length-1]);
  function split(a,b){
   const ax=points[a][1]*scale,ay=points[a][0],dx=points[b][1]*scale-ax,dy=points[b][0]-ay,den=dx*dx+dy*dy;
   let index=-1,error=-1;
   for(let i=a+1;i<b;i++){const x=points[i][1]*scale-ax,y=points[i][0]-ay,t=den?Math.max(0,Math.min(1,(x*dx+y*dy)/den)):0,e=(x-dx*t)**2+(y-dy*t)**2;if(e>error){error=e;index=i}}
   return {a,b,index,error};
  }
  const queue=[split(0,points.length-1)];
  while(chosen.size<max&&queue.length){queue.sort((a,b)=>b.error-a.error);const x=queue.shift();if(x.index<0||x.error<=0)break;chosen.add(x.index);queue.push(split(x.a,x.index),split(x.index,x.b))}
  return clean([...chosen].sort((a,b)=>a-b).map(i=>points[i]));
 }
 function manualEdit(l,i){
  const s=l.segments[i];if(!s)return null;
  s.geometry=thin(segmentPath(l,i),62);s.mode='manual';s.distance=null;s.source='manual';return s;
 }
 function manualGeometry(l,i,points){const s=l.segments[i];if(!s||!Array.isArray(points)||points.length<2||points.length>62||!points.every(validCoord))return false;s.mode='manual';s.geometry=withEnds(points.slice(1,-1),loc(l.points[i]),loc(l.points[i+1]));s.source='manual';s.distance=null;return true}
 function groups(l,single){
  if(Number.isInteger(single))return l.segments[single]?.mode==='auto'?[[single,single]]:[];
  const out=[];for(let i=0;i<l.segments.length;i++)if(l.segments[i].mode==='auto'){const last=out[out.length-1];if(last&&last[1]===i-1)last[1]=i;else out.push([i,i])}
  return out;
 }
 function requestURL(profile,waypoints){
  if(!['car','foot'].includes(profile)||waypoints.length<2||waypoints.length>25||!waypoints.every(validCoord))throw Error('Für eine Berechnung sind 2 bis 25 gültige Wegpunkte nötig.');
  const path=waypoints.map(([lat,lng])=>lng.toFixed(6)+','+lat.toFixed(6)).join(';');
  return 'https://routing.openstreetmap.de/routed-'+profile+'/route/v1/driving/'+path+'?overview=full&steps=true&geometries=geojson&alternatives=false&generate_hints=false';
 }
 function parseResponse(data,waypoints,profile){
  const r=data?.routes?.[0];if(data?.code!=='Ok'||!r)throw Error(data?.message||'Keine Route gefunden.');
  const count=waypoints.length-1;
  let legs=r.legs;
  if(!Array.isArray(legs)||legs.length!==count){
   if(count===1&&r.geometry?.coordinates)legs=[{distance:r.distance,steps:[{geometry:r.geometry}]}];else throw Error('Routenservice lieferte keine vollständigen Abschnitte.');
  }
  const out=[];let total=0;
  for(let i=0;i<count;i++){
   const leg=legs[i];
   if(!Number.isFinite(leg.distance)||leg.distance<0||!Array.isArray(leg.steps))throw Error('Ungültige Abschnittsdaten.');
   const raw=[];for(const step of leg.steps){if(!Array.isArray(step.geometry?.coordinates))throw Error('Abschnittsgeometrie fehlt.');for(const c of step.geometry.coordinates){const v=[c[1],c[0]];if(!validCoord(v)||++total>100000)throw Error('Ungültiger oder zu großer Routenverlauf.');raw.push(v)}}
   if(!raw.length){if(leg.distance!==0)throw Error('Abschnittsgeometrie leer.');raw.push(waypoints[i],waypoints[i+1])}
   const geometry=withEnds(raw,waypoints[i],waypoints[i+1]);
   out.push({geometry:geometry.length>1?geometry:[...waypoints.slice(i,i+2)],source:profile,distance:leg.distance});
  }
  return out;
 }
 function invalidateAuto(l){for(const s of l.segments)if(s.mode==='auto'){s.geometry=null;s.distance=null;s.source=null}}
 function translate(l,dy,dx){
  for(const s of l.segments||[]){if(s.mode==='manual'&&s.geometry)s.geometry=s.geometry.map(([y,x])=>[y+dy,x+dx]);else{s.geometry=null;s.distance=null;s.source=null}}
  for(const v of l.points){v.lat+=dy;v.lng+=dx}sync(l);
 }
 function cloneReferences(l,uid,nodeMap=new Map()){
  const ids=new Map();for(const p of l.points){const old=p.id;p.id=uid();ids.set(old,p.id);if(p.nodeId){if(!nodeMap.has(p.nodeId))nodeMap.set(p.nodeId,uid());p.nodeId=nodeMap.get(p.nodeId)}}
  for(const s of l.segments||[]){s.from=ids.get(s.from);s.to=ids.get(s.to)}sync(l);
 }
 function linked(p,point){return point.nodeId?p.lines.flatMap(l=>l.points.filter(v=>v.nodeId===point.nodeId).map(v=>({line:l,point:v}))):[]}
 function link(p,source,target,uid,editable){
  const a=source.point,b=target.point;if(a===b)return false;
  const aa=a.nodeId?linked(p,a):[source],bb=b.nodeId?linked(p,b):[target],all=[...aa,...bb];
  if(all.some(x=>!editable(x.line)))throw Error('Ein beteiligter Wegpunkt liegt auf einer gesperrten oder ausgeblendeten Ebene.');
  const id=b.nodeId||a.nodeId||uid(),pos=loc(b);
  for(const x of all){x.point.nodeId=id;x.point.lat=pos[0];x.point.lng=pos[1]}
  for(const l of new Set(all.map(x=>x.line)))sync(l);return true;
 }
 function movePoint(p,l,v,pos,editable){
  const items=v.nodeId?linked(p,v):[{line:l,point:v}];if(!validCoord(pos)||items.some(x=>!editable(x.line)))return false;
  for(const a of items){a.point.lat=pos[0];a.point.lng=pos[1]}
  for(const a of new Set(items.map(x=>x.line)))sync(a);return true;
 }
 // Screen-space polyline offset. Geographic coordinates are deliberately not changed.
 function offset(points,pixels){
  if(!pixels||points.length<2)return points.map(p=>[...p]);
  return points.map((p,i)=>{
   const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
   return len?[p[0]-dy/len*pixels,p[1]+dx/len*pixels]:[...p];
  });
 }
 function offsetPaths(paths,pixels){
  if(!pixels)return paths.map(path=>path.map(p=>[...p]));
  const flat=[],ranges=[];
  for(const path of paths){
   let start=flat.length;
   if(flat.length&&path.length&&same(flat[flat.length-1],path[0])){start--;for(const v of path.slice(1))flat.push(v)}else for(const v of path)flat.push(v);
   ranges.push([start,flat.length]);
  }
  const shifted=offset(flat,pixels);return ranges.map(([a,b])=>shifted.slice(a,b));
 }
 function midpoint(points){
  if(points.length<2)return null;let total=0;const lengths=[];
  for(let i=1;i<points.length;i++){const len=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);lengths.push(len);total+=len}
  if(!total)return null;let rem=total/2;
  for(let i=0;i<lengths.length;i++){if(lengths[i]&&rem<=lengths[i]){const a=points[i],b=points[i+1],f=rem/lengths[i];return {x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,angle:Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI}}rem-=lengths[i]}
  return null;
 }
 function nearestEdge(points,pos){let best=Infinity,index=0;for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((pos[0]-a[0])*dx+(pos[1]-a[1])*dy)/den)):0,d=Math.hypot(pos[0]-a[0]-dx*t,pos[1]-a[1]-dy*t);if(d<best){best=d;index=i}}return index}
 const api={validCoord,loc,distance,length,normalizeLine,sync,segmentPath,coords,summary,distanceOf,format,setProfile,setMode,manualEdit,manualGeometry,groups,requestURL,parseResponse,invalidateAuto,translate,cloneReferences,linked,link,movePoint,offset,offsetPaths,midpoint,nearestEdge};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RTRoute=api;
})(globalThis);
