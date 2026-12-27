/* Routen Tool 1.8 – independent diagram, project and export helpers. */
(function(root){
'use strict';
const paper={A5:[148,210],A4:[210,297],A3:[297,420],A2:[420,594],A1:[594,841],A0:[841,1189]};
const symbolLabels={circle:'Kreis',square:'Quadrat',diamond:'Raute',triangle:'Dreieck',cross:'Kreuz',stage:'Bühne',wc:'WC',food:'Gastronomie',parking:'Parkplatz',stop:'Haltestelle',road:'Straße',exit:'Notausgang',aid:'Erste Hilfe',assembly:'Sammelplatz',house:'Gebäude',power:'Strom',custom:'Eigenes Bild'};
const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const image=v=>typeof v==='string'&&v.length<=700000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)?v:null;
function normalize(p){
 p.plan=p.plan&&typeof p.plan==='object'?p.plan:{};
 const q=p.plan;
 for(const [k,n] of Object.entries({folder:60,category:60,subtitle:100,author:80,date:10,notes:280,legend:240}))q[k]=str(q[k],n);
 for(const k of ['north','scale','autoLegend','labelAvoid'])q[k]=q[k]!==false;
 q.logo=image(q.logo);
 p.layout=p.layout&&typeof p.layout==='object'?p.layout:{};
 for(const k of Object.keys(p.layout)){let a=p.layout[k];if(!/^[a-zA-Z0-9_-]{1,100}$/.test(k)||!Array.isArray(a)||a.length!==2||!a.every(v=>Number.isFinite(v)&&Math.abs(v)<=700))delete p.layout[k]}
 p.output=p.output&&typeof p.output==='object'?p.output:{};
 const o=p.output;o.paper=Object.hasOwn(paper,o.paper)?o.paper:'A4';o.orientation=o.orientation==='portrait'?'portrait':'landscape';o.margin=Number.isFinite(o.margin)?Math.max(0,Math.min(30,o.margin)):10;o.dpi=[72,150,300,600].includes(o.dpi)?o.dpi:150;o.transparent=o.transparent===true;
 p.trashed=p.trashed===true;p.savedAt=Number.isFinite(p.savedAt)?p.savedAt:0;
 for(const l of p.lines)l.round=l.round!==false;
 for(const o of p.objects){o.font=['sans-serif','serif','monospace'].includes(o.font)?o.font:'sans-serif';o.angle=Number.isFinite(o.angle)?Math.min(180,Math.max(-180,o.angle)):0;o.image=image(o.image);if(o.symbol==='custom'&&!o.image)o.symbol='circle'}
 return p;
}
function dimensions(o){let [w,h]=paper[o.paper]||paper.A4;if(o.orientation==='landscape')[w,h]=[h,w];return {w,h,innerW:w-o.margin*2,innerH:h-o.margin*2}}
function schema(points,mode){
 const [a,b]=points;if(mode==='90')return [a,[b[0],a[1]],b].filter((v,i,ar)=>!i||v[0]!==ar[i-1][0]||v[1]!==ar[i-1][1]);
 if(mode==='45'){const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.min(Math.abs(dx),Math.abs(dy));if(d&&Math.abs(Math.abs(dx)-Math.abs(dy))>.001)return [a,Math.abs(dx)>Math.abs(dy)?[b[0]-Math.sign(dx)*d,a[1]]:[a[0],b[1]-Math.sign(dy)*d],b]}
 return points;
}
// True parallel translated segment intersections preserve octilinear/orthogonal angles.
function offsetSchema(paths,distance){
 if(!distance)return paths;
 const shifted=paths.map(path=>{
 const n=path.length;if(n<2)return path;
 const segments=[];for(let i=1;i<n;i++){const a=path[i-1],b=path[i],x=b[0]-a[0],y=b[1]-a[1],len=Math.hypot(x,y);if(!len)continue;const d=[x/len,y/len],o=[-d[1]*distance,d[0]*distance];segments.push({a:[a[0]+o[0],a[1]+o[1]],b:[b[0]+o[0],b[1]+o[1]],d})}
 if(!segments.length)return path;
 const out=[segments[0].a];
 for(let i=1;i<segments.length;i++){const a=segments[i-1],b=segments[i],det=a.d[0]*b.d[1]-a.d[1]*b.d[0];
 if(Math.abs(det)<.00001){out.push(a.b);if(Math.hypot(a.b[0]-b.a[0],a.b[1]-b.a[1])>.001)out.push(b.a);continue}
 const u=b.a[0]-a.a[0],v=b.a[1]-a.a[1],t=(u*b.d[1]-v*b.d[0])/det;out.push([a.a[0]+a.d[0]*t,a.a[1]+a.d[1]*t])}
 out.push(segments.at(-1).b);return out;
 });
 return shifted;
}
function simplify(a,tol=7){
 if(a.length<3)return a;let out=[a[0]],prev=a[0];for(let i=1;i<a.length-1;i++)if(Math.hypot(a[i][0]-prev[0],a[i][1]-prev[1])>=tol){prev=a[i];out.push(prev)}out.push(a[a.length-1]);return out;
}
const lonlat=([lat,lng])=>[lng,lat];
function geojson(p,items,coords){
 let features=[];
 for(const a of items){
  const properties={name:a.name,color:a.color,layer:p.layers.find(l=>l.id===a.layerId)?.name||'',type:a.type||'route'};
  if(!a.type){if(a.points.length>1)features.push({type:'Feature',properties:{...properties,profile:a.profile},geometry:{type:'LineString',coordinates:coords(a).map(lonlat)}});for(const v of a.points)features.push({type:'Feature',properties:{...properties,name:v.name,type:v.station?'station':'waypoint'},geometry:{type:'Point',coordinates:[v.lng,v.lat]}});continue}
  let c=a.points.map(lonlat),type=['polygon','building'].includes(a.type)?'Polygon':a.type==='arrow'?'LineString':'Point';
  features.push({type:'Feature',properties:{...properties,text:a.text,symbol:a.symbol},geometry:{type,coordinates:type==='Polygon'?[[...c,c[0]]]:type==='Point'?c[0]:c}});
 }return {type:'FeatureCollection',features};
}
const esc=s=>String(s??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[x]));
function gpx(p,items,coords){
 let s='<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Routen Tool" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>'+esc(p.title)+'</name></metadata>';
 for(const l of items.filter(x=>!x.type))for(const v of l.points)if(v.station)s+='<wpt lat="'+v.lat+'" lon="'+v.lng+'"><name>'+esc(v.name)+'</name></wpt>';
 for(const l of items.filter(x=>!x.type&&x.points.length>1))s+='<trk><name>'+esc(l.name)+'</name><trkseg>'+coords(l).map(([lat,lng])=>'<trkpt lat="'+lat+'" lon="'+lng+'"/>').join('')+'</trkseg></trk>';
 return s+'</gpx>';
}
root.RTPlan={normalize,dimensions,schema,offsetSchema,simplify,geojson,gpx,image,symbolLabels};
})(globalThis);
