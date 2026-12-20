import {bocage,random,river,houses,cover,W,H,sites} from './world.js'

// A neutral multiplier on roads lets their own stone and mud show through.
// Fields use the same polygons here, on the tactical map and for tree planting.
const crops={
  meadow:['#19bb00aa','#78986a','#728460'],
  orchard:['#278a008c','#739464','#698064'],
  hay:['#53c8008f','#bab073','#aa985e'],
  grain:['#78cf00b8','#e7c571','#d3ae59'],
  soil:['#c48200af','#a2745d','#8d715f']
}
function polygon(c,points){
  c.beginPath()
  for(const [x,z] of points)c.lineTo(x,z)
  c.closePath()
}
function stroke(c,points,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath()
  for(const [x,z] of points)c.lineTo(x,z)
  c.stroke()
}
export function parcels(c,mini=false){
  const r=random(6219)
  for(const {corners,center,angle,crop} of bocage.fields){
    const palette=crops[crop]
    polygon(c,corners)
    c.fillStyle=palette[r()<.5?1:2]
    c.fill()
    c.strokeStyle=mini?'#505834':'#64794999';c.lineWidth=mini?4:5;c.stroke()
    if(mini||crop==='orchard'||crop==='meadow')continue
    c.save();c.clip()
    c.translate(...center);c.rotate(angle)
    const spacing=crop==='hay'?9+r()*6:3.6+r()*2
    for(let z=-240;z<240;z+=spacing){
      c.fillStyle=r()<.2?'#30251750':'#43321733'
      c.fillRect(-240,z,480,spacing*.34)
      c.fillStyle=crop==='soil'?'#db966449':'#fff5a544'
      c.fillRect(-240,z+spacing*.36,480,spacing*.26)
      if(r()<.085)c.fillRect(-180,z+1,160+r()*240,1.3)
    }
    c.restore()
  }
  for(const {a,b} of bocage.hedges)stroke(c,[a,b],'#344f2ca6',mini?10:5)
}
export function fields(c,tint){
  parcels(tint)
  for(const {corners,crop} of bocage.fields){
    polygon(c,corners)
    c.fillStyle=crops[crop][0];c.fill()
    c.strokeStyle='#1c720067';c.lineWidth=4;c.stroke()
  }
  tint.lineJoin=tint.lineCap='round'
  // River meadows remain wet and uncultivated.
  const floodplain=Array.from({length:481},(_,i)=>[river(i*5-1200),i*5-1200])
  for(const [w,alpha] of [[290,.24],[232,.44],[185,.92]]){
    tint.globalAlpha=alpha
    stroke(tint,floodplain,'#6e866a',w)
    stroke(c,floodplain,'#42970060',w)
  }
  tint.globalAlpha=1
  for(const b of houses){
    const fade=tint.createRadialGradient(b.x,b.z,12,b.x,b.z,48)
    fade.addColorStop(0,'#808080');fade.addColorStop(1,'#80808000')
    tint.fillStyle=fade;tint.fillRect(b.x-48,b.z-48,96,96)
  }
}

export function plantBocage(tree,put,shadows,bays){
  const r=random(7791)
  const free=(x,z)=>Math.abs(x)<W/2&&Math.abs(z)<H/2&&Math.abs(x-river(z))>98&&
    !sites.some((s,i)=>Math.abs(x-[-1180,-320,-900][i]+25)<66&&Math.abs(z-s.z)<54)&&
    !bays.some(b=>Math.abs(b.x-x)<15&&Math.abs(b.z-z)<21)
  for(const {a,b,gate} of bocage.hedges){
    const len=Math.hypot(a[0]-b[0],a[1]-b[1])
    const thick=r()*3.2
    for(let j=0;j<len;j+=3.7+r()*3){
      const t=j/len
      if(Math.abs(t-gate)*len<10||r()<.076)continue
      const x=a[0]+(b[0]-a[0])*t+r()*3-1.5,z=a[1]+(b[1]-a[1])*t+r()*3-1.5
      if(!free(x,z)||bocage.edge(x,z)<7||cover({x,z}))continue
      if(r()<.083)tree(x,z,12+r()*19,true)
      tree(x,z,5+thick+r()*3,true)
    }
  }
  // Paired hedges on stretches of sunken lanes. Leave openings at junctions.
  for(const {points,width,kind} of bocage.roads){
    if(kind!=='lane'&&kind!=='cart')continue
    for(const side of [-1,1]){
      let distance=r()*200
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[a,b]=points[i],dx=a-x,dz=b-z,len=Math.hypot(dx,dz)
        for(let j=0;j<len;j+=5){
          const d=side*(width/2+9+r()*3)
          const u=x+(dx*j-dz*d)/len,v=z+(dz*j+dx*d)/len
          if(Math.sin((distance+j)*.023)<-.37||!free(u,v)||bocage.edge(u,v)<6||cover({x:u,z:v}))continue
          tree(u,v,r()<.06?15+r()*13:5+r()*4,true)
        }
        distance+=len
      }
    }
  }
  for(const {crop,corners:[a,b,c,d]} of bocage.fields){
    if(crop!=='orchard'&&crop!=='hay')continue
    const spacing=crop==='orchard'?28:49
    for(let u=.13;u<.93;u+=spacing/Math.hypot(b[0]-a[0],b[1]-a[1])){
      for(let v=.13;v<.92;v+=spacing/Math.hypot(d[0]-a[0],d[1]-a[1])){
        const at=i=>(1-v)*(a[i]*(1-u)+b[i]*u)+v*(d[i]*(1-u)+c[i]*u)+r()*6-3
        const x=at(0),z=at(1)
        if(!free(x,z)||bocage.edge(x,z)<13||cover({x,z})||r()<.15)continue
        if(crop==='orchard')tree(x,z,10+r()*4,true)
        else if(r()<.27&&!houses.some(h=>Math.hypot(h.x-x,h.z-z)<37)){
          // Loosely stacked sheaves with a central stake, before round balers.
          const size=1+r()*.72
          for(let i=0;i<9;i++){
            const t=i*2.4
            put(x+Math.cos(t)*size,1.32*size,z+Math.sin(t)*size,1.22*size,3.25*size,1.2*size,
              [0xa88143,0xc1a45f,0x806032][i%3],-.39,Math.PI/2-t,.09)
          }
          put(x,1.98*size,z,.28,4.3*size,.28,0x655037)
          shadows.push([x,z,5*size,'#312000b8'])
        }
      }
    }
  }
}
