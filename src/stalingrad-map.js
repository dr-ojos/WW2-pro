// Stalingrad-Süd (Oct. 1942), LoC G7064.V6S7 1942 .G4, upper right.
// Read the street axes on the 420x275 crop at (1890,125), rotated -49°
// to line the embankment up with the right side. Reference frame 1098 × 1130.
// The sheet ends in the north. Extend to 9 January Square using Mitte.
const pin=([u,v])=>[(u-460)*5,(v-380)*4.4]
export const sites=[
  {name:'9 de Enero',x:520,z:-800},
  {name:'Estación',x:230,z:0},
  {name:'Caídos',x:640,z:800}
]
export const channelWidth=450
export const shore=z=>1360+104*Math.sin(z*.0017)+15*Math.sin(z*.012)
export const river=z=>shore(z)+channelWidth
export const plazas=[
  {x:520,z:-800,w:245,h:180}, {x:230,z:0,w:198,h:208},
  {x:640,z:800,w:302,h:195}, {x:-1170,z:660,w:154,h:136}
]
export const monuments=[
  {kind:'obelisk',x:598,z:747,r:10},{kind:'fountain',x:726,z:847,r:12},
  {kind:'fountain',x:216,z:-57,r:13},{kind:'plinth',x:456,z:-851,r:9},
  {kind:'plinth',x:-1170,z:660,r:9}
]
// Cut back each corner with a quadratic transition, then offset the
// second track along the local normal. The siding rejoins the main line.
function track(points){
  const out=[points[0]]
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1]
    for(let j=0;j<=10;j++){
      const t=j/10
      out.push(b.map((v,k)=>v+.26*((a[k]-v)*(1-t)**2+(c[k]-v)*t*t)))
    }
  }
  return [...out,points.at(-1)]
}
const tracks=track([[505,104],[486,191],[464,309],[453,390],[439,455],[415,510],[402,627],[380,665]].map(pin))
const parallel=tracks.map(([x,z],i)=>{
  const [x1,z1]=tracks[i-1]||tracks[i],[x2,z2]=tracks[i+1]||tracks[i]
  const scale=11.5/Math.hypot(z2-z1,x2-x1)
  return [x-scale*(z2-z1),z+scale*(x2-x1)]
})
function branch(z){
  const i=parallel.findIndex(p=>p[1]>=z),[u,v]=parallel[i-1],[x,y]=parallel[i]
  return [u+(x-u)*(z-v)/(y-v),z]
}
const loop=track([branch(-675),[25,-516],[-47,-243],[-79,0],[-124,275],branch(423)])
export const railways=[tracks,parallel,loop]
export const streets=[]
function street(width,...points){
  streets.push({kind:width>=29?'gravel':'earth',width,points})
}
// Retain the railway, the three squares and the oblique avenues south of
// the station. Side streets now land on an actual centreline, not a nearby
// survey point. Offset junctions let adjacent blocks have different depths.
const across=(z,x1,x2,w)=>street(w,[x1,z],[x2,z])
const along=(x,z1,z2,w)=>street(w,[x,z1],[x,z2])
across(0,-1800,1220,35)
across(-800,-1800,1160,32)
across(800,-1800,1340,32)
along(-555,-1200,1200,24)
along(-1350,-1200,1200,21)
along(-1610,-1200,1200,16)
along(-815,-1200,0,22)
along(-1050,-1200,230,17)
along(-1110,230,1200,20)
along(-745,0,1200,17)
across(-1030,-1610,-555,14)
across(-568,-1800,-1050,18)
across(-500,-1050,-555,16)
across(-328,-1350,-1050,11)
across(-230,-1800,-815,18)
across(-272,-815,-555,14)
across(230,-1800,-555,24)
across(475,-1610,-1110,15)
across(566,-1110,-555,19)
across(1020,-1800,-745,18)
along(-1460,0,230,11)
along(-930,230,566,11)
along(-1200,-568,-328,11)
along(-260,-1200,-250,17)
along(-356,-800,-505,11)
across(-1050,-555,-260,16)
across(-505,-555,-260,14)
across(-250,-555,96,18)
along(-286,260,546,16)
across(260,-555,96,18)
across(546,-555,96,24)
across(1050,-555,96,20)
along(-436,546,1050,12)
// Streets turn at the northern rail approach and at the embankment.
street(31,[305,-1200],[305,-674],[96,-465],[96,1200])
street(23,[1160,-1200],[1160,-573],[1220,-513],[1220,364],[1340,484],[1340,1200])
along(687,-1200,-410,30)
along(940,-1200,-410,22)
across(-1038,305,940,16)
across(-595,687,1160,14)
across(-410,96,1220,24)
along(399,-800,0,22)
along(556,-800,-410,12)
across(-630,399,687,14)
along(605,-410,0,16)
along(825,-410,195,19)
across(-195,96,825,17)
across(-236,825,1220,19)
along(1052,-410,0,14)
along(914,0,1200,31)
along(1110,0,800,19)
across(195,96,914,21)
along(330,0,195,16)
along(648,0,195,12)
across(245,914,1220,18)
across(552,914,1340,20)
across(1022,96,1340,20)
along(355,800,1200,20)
along(715,800,1200,17)
along(1050,800,1022,12)
// Each diagonal has a short straight approach at its end. The connecting
// lanes run across the quarter at right angles to both long facades.
street(30,[96,630],[315,630],[690,255],[914,255])
street(21,[355,800],[355,745],[695,405],[914,405])
street(15,[96,423],[302,423],[460,265],[460,195])
street(16,[345,380],[532.5,567.5])
street(13,[609,336],[686.5,413.5])
along(218,195,423,12)

export function segments(points){
  return points.slice(1).map(([toX,toZ],i)=>{
    const [x,z]=points[i],dx=toX-x,dz=toZ-z,length=Math.hypot(dx,dz)
    return {x,z,dx:dx/length,dz:dz/length,length,angle:Math.atan2(dz,dx)}
  })
}
const roads=streets.flatMap(s=>segments(s.points).map(p=>({...p,r:s.width/2})))
export const rails=railways.flatMap(points=>segments(points).map(p=>({...p,r:6})))
const lines=[...roads,...rails]
export function gap(x,z,l){
  const a=x-l.x,b=z-l.z,t=Math.min(l.length,Math.max(0,a*l.dx+b*l.dz))
  return Math.sqrt((a-t*l.dx)**2+(b-t*l.dz)**2)-l.r
}
export const nearRails=(x,z,extra=0)=>rails.some(l=>gap(x,z,l)<extra)
export const crossings=[]
for(const l of roads){
  const cuts=[]
  for(const t of rails){
    const det=l.dx*t.dz-l.dz*t.dx
    if(Math.abs(det)<.001)continue
    const dx=t.x-l.x,dz=t.z-l.z
    const u=(dx*t.dz-dz*t.dx)/det,v=(dx*l.dz-dz*l.dx)/det
    if(u>=0&&u<l.length&&v>=0&&v<t.length)cuts.push(u)
  }
  cuts.sort((a,b)=>a-b)
  for(let i=0;i<cuts.length;){
    const from=cuts[i++]
    while(i<cuts.length&&cuts[i]-cuts[i-1]<24)i++
    const to=cuts[i-1],center=(from+to)/2
    crossings.push({...l,x:l.x+center*l.dx,z:l.z+center*l.dz,half:(to-from)/2+6})
  }
}
for(let i=crossings.length-1;i>0;i--){
  const a=crossings[i-1],b=crossings[i],d=Math.hypot(a.x-b.x,a.z-b.z)
  if(d<24&&a.dx*b.dx+a.dz*b.dz>.95){
    a.x=(a.x+b.x)/2;a.z=(a.z+b.z)/2;a.half+=d/2
    crossings.splice(i,1)
  }
}
export const plaza=(x,z)=>plazas.some(p=>Math.abs(x-p.x)<p.w/2&&Math.abs(z-p.z)<p.h/2)
export const road=(x,z)=>plaza(x,z)||lines.some(l=>gap(x,z,l)<1)
export const dimensions={
  mill:[106,42],factory:[108,58],elevator:[105,48],flats:[80,34],tenement:[64,38],
  workshop:[34,22],shop:[46,30],court:[54,30],tower:[42,34],school:[92,34],terrace:[68,30],
  warehouse:[75,38],hut:[34,23],soviet:[116,48],post:[84,42],station:[124,44],store:[88,50]
}
export function local(b,x,z){
  const dx=x-b.x,dz=z-b.z
  return {x:dx*b.c+dz*b.s,z:dz*b.c-dx*b.s}
}
export const worldPoint=(b,u,v)=>({x:b.x+b.c*u-b.s*v,z:b.z+b.s*u+b.c*v})
export function wallDistance(b,x,z){
  const p=local(b,x,z)
  return Math.max(Math.abs(p.x)-b.w/2,Math.abs(p.z)-b.h/2)
}
function overlap(a,b,buffer){
  const x=a.x-b.x,z=a.z-b.z
  const dot=Math.abs(a.c*b.c+a.s*b.s),cross=Math.abs(a.s*b.c-a.c*b.s)
  return Math.abs(x*a.c+z*a.s)<(a.w+b.w*dot+b.h*cross)/2+buffer&&
    Math.abs(z*a.c-x*a.s)<(a.h+b.w*cross+b.h*dot)/2+buffer
}
export function districts(r){
  const blocks=[],yards=[]
  function add(kind,x,z,stage,angle=0,variant){
    const [w,h]=dimensions[kind],c=Math.cos(angle),s=Math.sin(angle)
    const b={id:blocks.length,kind,x,z,w,h,angle,c,s,stage,variant,
      width:w*Math.abs(c)+h*Math.abs(s),depth:w*Math.abs(s)+h*Math.abs(c)}
    blocks.push(b);return b
  }
  // Intact roofs, standing shells and collapsed footprints share one block.
  add('station',160,-82,0,-Math.PI/2,0)
  add('flats',409,-924,0,0,0)
  add('tenement',481.2,-926,1,0,1)
  add('mill',754,-914,0,Math.PI/2,0)
  add('soviet',640,664,0,0,0)
  add('post',803,689,1,0,1)
  add('store',455,697,0,-Math.PI/4,0)
  add('flats',-368,78,0,0,0)
  add('tenement',-417,-101,1,0,1)
  add('flats',-202,-99,0,0,2)
  add('tenement',-255,80,1,0,2)
  add('tenement',-148,80,2,0,2)
  // An intact street wall around the deployment area, with returns
  // facing the side streets. Leave Bravo's assembly strip unobstructed.
  add('shop',-361.8,-97,0,0,2)
  add('tower',-317.6,-99,0,0,1)
  add('court',-269.4,-97,0,0,4)
  add('terrace',-483.2,-97,0,0,3)
  add('shop',-431.2,76,0,Math.PI,0)
  add('court',-481.4,76,1,Math.PI,3)
  add('tower',-201.8,78,0,Math.PI,0)
  add('court',-493.4,122.2,0,-Math.PI/2,3)
  add('school',-462.4,166.4,0,Math.PI,2)
  add('shop',-351.2,164.4,1,Math.PI,4)
  add('shop',-343,118.2,0,Math.PI/2,1)
  blocks[7].yard={w:119,h:54,x:-418.2,z:122.2,angle:0}
  // Reserve space for a whole group, including the empty yard. Test
  // oriented rectangles on both axes before adding any wings.
  function fits(b,margin,parent=null){
    if(Math.abs(b.z)+b.depth/2>1180||b.x-b.width/2< -1780)return false
    if(b.x+b.width/2>1190){
      for(let z=b.z-b.depth/2;z<=b.z+b.depth/2+5;z+=5)if(b.x+b.width/2>shore(z)-56)return false
    }
    if(Math.abs(b.z)<61+b.depth/2&&b.x+b.width/2> -920&&b.x-b.width/2< -115)return false
    if(Math.abs(b.z)<105+b.depth/2&&b.x+b.width/2> -520&&b.x-b.width/2< -110)return false
    if(plazas.some(p=>Math.abs(b.x-p.x)<(p.w+b.width)/2+6&&Math.abs(b.z-p.z)<(p.h+b.depth)/2+6))return false
    if(blocks.some(a=>a!==parent&&Math.abs(a.x-b.x)<(a.width+b.width)/2+margin&&Math.abs(a.z-b.z)<(a.depth+b.depth)/2+margin&&
      overlap(a,b,margin)&&overlap(b,a,margin)))return false
    if(yards.some(a=>overlap(a,b,1)&&overlap(b,a,1)))return false
    for(const l of lines){
      // Project the road segment onto the footprint's axes and its own normal.
      const pad=l.r+(l.r>=10?6.6:4.1)
      const x=b.x-l.x,z=b.z-l.z
      const dot=l.dx*b.c+l.dz*b.s,cross=l.dz*b.c-l.dx*b.s
      if(Math.abs(z*l.dx-x*l.dz)>pad+(b.w*Math.abs(cross)+b.h*Math.abs(dot))/2)continue
      const mid=l.length/2
      if(Math.abs(x*b.c+z*b.s-mid*dot)<=b.w/2+pad+mid*Math.abs(dot)&&
         Math.abs(z*b.c-x*b.s-mid*cross)<=b.h/2+pad+mid*Math.abs(cross))return false
    }
    return true
  }
  const damage=()=>{const n=r();return n<.11?2:n<.42?1:0}
  const pick=a=>a[Math.floor(r()*a.length)]
  function frontage(l,side,start,w,h){
    const d=l.r+(l.r>=10?7.4:4.8)+h/2,along=start+w/2
    const x=l.x+along*l.dx-side*l.dz*d,z=l.z+along*l.dz+side*l.dx*d
    const c=-side*l.dx,s=-side*l.dz
    return {x,z,c,s,w,h,angle:Math.atan2(s,c),width:w*Math.abs(c)+h*Math.abs(s),depth:w*Math.abs(s)+h*Math.abs(c)}
  }
  function wing(b,kind,u,v,turn=0,stage=damage()){
    const p=worldPoint(b,u,v)
    return add(kind,p.x,p.z,stage,b.angle+turn*Math.PI/2,Math.floor(r()*5))
  }
  // Six attached buildings around a court, with an off-centre passage
  // to the street. Smaller parcels get an L-shaped end or a row of shops.
  for(const l of roads)for(const side of [-1,1]){
    for(let t=6+r()*21;t+133<l.length;t+=17){
      const type=r(),w=type<.45?136.2:156.4,h=114.4
      const b=frontage(l,side,t,w,h)
      if(b.x< -1160||!fits(b,16))continue
      const a=w/2
      const anchor=wing(b,'terrace',34-a,42.2,0,r()<.8?0:1)
      if(w<140)wing(b,'terrace',a-34,42.2)
      else{
        wing(b,'shop',a-23,42.2)
        wing(b,'tower',11,40.2)
      }
      for(const sign of [-1,1])wing(b,'court',sign*(a-15),0,sign)
      const rear=w<140?'court':'terrace'
      wing(b,rear,-a+dimensions[rear][0]/2,-42.2,2)
      wing(b,'shop',a-23,-42.2,2)
      anchor.yard={x:b.x,z:b.z,w:w-60,h:54,angle:b.angle}
      yards.push(b)
      t+=w+5+r()*9
    }
  }
  const rows=[['shop','tower','court'],['tenement','shop'],['tower','flats'],['terrace','court'],['school','tower'],['shop','court'],['flats','terrace','tower']]
  for(const grouped of [true,false])for(const l of roads)for(const side of [-1,1]){
    for(let t=6+r()*16;t<l.length-23;t+=13){
      const x=l.x+t*l.dx
      const group=grouped?pick(rows):[x< -1000&&r()<.65?'hut':Math.abs(x)<200&&r()<.63?'warehouse':pick(['shop','tower','court','flats','tenement','terrace'])]
      const w=group.reduce((sum,k)=>sum+dimensions[k][0]+.2,-.2),h=Math.max(...group.map(k=>dimensions[k][1]))
      if(t+w>l.length+10||grouped&&x< -1120&&r()<.75)continue
      const b=frontage(l,side,t,w,h)
      if(!fits(b,grouped?16:12))continue
      let u=-w/2
      for(const kind of group){
        const [width,depth]=dimensions[kind]
        wing(b,kind,u+width/2,(h-depth)/2)
        u+=width+.2
      }
      t+=w+5+r()*9
    }
  }
  // Service rows follow the same frontage and setback as the street.
  // Never place a free-floating building at an arbitrary point in a lot.
  for(const l of roads)for(const side of [-1,1]){
    for(let t=10;t<l.length-39;t+=27){
      const kind=pick(['hut','court','workshop','warehouse','shop'])
      const [w,h]=dimensions[kind]
      if(t+w>l.length)continue
      const b=frontage(l,side,t,w,h)
      const p=worldPoint(b,0,-(l.r>=10?60:55))
      Object.assign(b,p)
      if(fits(b,15)){wing(b,kind,0,0);t+=w-9}
    }
  }
  // Join a short shop or single-storey workshop to exposed gable ends.
  // Avoid infilling the designated passage through a courtyard.
  for(const b of blocks.slice(23)){
    if(b.kind==='hut'||b.yard||b.x< -1120||yards.some(y=>overlap(b,y,1)&&overlap(y,b,1)))continue
    for(const side of [-1,1]){
      const kind=pick(['workshop','workshop','shop','court'])
      const [w,h]=dimensions[kind],c=b.c,s=b.s
      const p=worldPoint(b,side*((b.w+w)/2+.2),(b.h-h)/2)
      const candidate={...p,c,s,w,h,angle:b.angle,width:w*Math.abs(c)+h*Math.abs(s),depth:w*Math.abs(s)+h*Math.abs(c)}
      if(fits(candidate,14,b)){wing(candidate,kind,0,0);break}
    }
  }
  // Solid party walls have neither doors nor firing positions.
  for(const b of blocks){
    b.shared=0
    for(let side=0;side<4;side++){
      const sign=side<2?1:-1
      const p=side%2?worldPoint(b,sign*(b.w/2+2),0):worldPoint(b,0,sign*(b.h/2+2))
      if(blocks.some(o=>o!==b&&Math.abs(o.x-p.x)<80&&Math.abs(o.z-p.z)<80&&wallDistance(o,p.x,p.z)<1))b.shared|=1<<side
    }
  }
  // Start from occupied plots. Reserve the full above-ground envelope
  // for each facade in turn, including attics, balconies and canopies.
  const corridors=lines.map(l=>({
    x:l.x+l.dx*l.length/2,z:l.z+l.dz*l.length/2,
    c:l.dx,s:l.dz,w:l.length,h:2*l.r
  }))
  const envelopes=blocks.map(b=>({...b,w:b.w+.1,h:b.h+.1}))
  for(const b of blocks){
    b.trim=0
    const near=envelopes.filter(o=>o.id!==b.id&&Math.abs(b.x-o.x)<155&&Math.abs(b.z-o.z)<155)
    for(const side of [0,2,1,3]){
      const proposed=buildingEnvelope(b,b.trim|1<<side)
      if(near.some(o=>overlap(proposed,o,0)&&overlap(o,proposed,0)))continue
      if(corridors.some(o=>overlap(proposed,o,.25)&&overlap(o,proposed,.25)))continue
      Object.assign(envelopes[b.id],proposed)
      b.trim|=1<<side
    }
  }
  return blocks
}

// Side order matches the four local facade generators (+z,+x,-z,-x).
export function facadeLimits(kind,trim){
  const [w,h]=dimensions[kind]
  const civic=['soviet','store','station','post'].includes(kind)
  const pad=i=>trim&1<<i?(i%2?1.6:civic?9:4.2):.05
  return [-w/2-pad(3),w/2+pad(1),-h/2-pad(2),h/2+pad(0)]
}
export function buildingEnvelope(b,trim=b.trim){
  const [x1,x2,z1,z2]=facadeLimits(b.kind,trim)
  return {...worldPoint(b,(x1+x2)/2,(z1+z2)/2),c:b.c,s:b.s,w:x2-x1,h:z2-z1}
}
export function shellHoles(r,blocks){
  const cuts=[]
  for(let i=0;i<1600;i++){
    const site=sites[i%3],near=i<650
    const x=near?site.x+1100*r()-740:r()*3100-1770
    const z=near?site.z+350*r()-175:r()*2370-1185
    const radius=5+11*r()**2
    if(x>shore(z)-38||road(x,z)||blocks.some(b=>wallDistance(b,x,z)<radius))continue
    if(Math.abs(x+340)<109&&Math.abs(z)<150)continue
    cuts.push({x,z,r:radius})
  }
  return cuts
}

// Shared by the facade mesh, entrances and firing positions.
export const windowCount=(kind,span)=>Math.round(span/(['factory','warehouse'].includes(kind)?13:kind==='mill'?7.1:8.6))
export const storeys=kind=>({mill:5,tower:5,shop:2,court:2,school:3,flats:4,soviet:4,store:4})[kind]||3
export const labels={station:'Stalingrado I',soviet:'Casa de los Sóviets',store:'Univermag',post:'Correo Central',mill:'Molino de Gerhardt',flats:'Viviendas',tenement:'Bloque obrero',warehouse:'Depósito ferroviario',hut:'Casa de madera',shop:'Comercio',court:'Casa de patio',tower:'Torre de viviendas',school:'Escuela',terrace:'Casa de renta',workshop:'Taller de patio'}
