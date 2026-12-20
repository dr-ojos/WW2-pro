import * as T from 'three'
import {poleHeight,poleDiameter,upperArm,wireHeight,wireOffsets} from './scale.js'
import {altitude,random} from './world.js'
import {lumber,oxide} from './farm.js'

const box=new T.BoxGeometry(),pole=new T.CylinderGeometry(.38,.52,1,12)
const cylinder=new T.CylinderGeometry(.5,.5,1,10),orb=new T.SphereGeometry(.5,10,6)
const hood=new T.LatheGeometry([[.06,0],[.48,0],[.51,.09],[.38,.19],[.23,.39],[.15,.47],[0,.47]].map(p=>new T.Vector2(...p)),16)
const porcelain=new T.MeshStandardMaterial({roughness:.34,metalness:.08})
const bulb=new T.MeshStandardMaterial({color:0xb4b7af,roughness:.63})
const wire=new T.MeshStandardMaterial({roughness:.75,metalness:.18})
const iron=0x887c70
function rod(put,a,b,d,color,mat=wire){
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  put(x,(a.y+b.y)/2-altitude(x,z),z,Math.hypot(dx,dy,dz)+d*.32,d,d,color,0,
    -Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),box,mat)
}

export function power(put,shadows,x,z,lean,broken,n){
  const r=random(Math.round(x*71+z*41)),base=altitude(x,z)
  const change=r()*1.85-.95,h=broken?4.4+r()*5:poleHeight+change
  const point=(y,oz=0,ox=0)=>({x:x-y*Math.sin(lean)+ox,y:base+y*Math.cos(lean),z:z+oz})
  function piece(y,oz,w,height,d,col,geo=box,mat=oxide,ox=0){
    const p=point(y,oz,ox)
    put(p.x,p.y-altitude(p.x,p.z),p.z,w,height,d,col,0,0,lean,geo,mat)
  }
  const brace=(a,b,d=.11)=>rod(put,point(...a),point(...b),d,iron,oxide)
  const tone=[0x856143,0x684c37,0x977551][Math.abs(n)%3]
  piece(h/2-.4,0,poleDiameter,h+.8,poleDiameter,tone,pole,lumber)
  piece(.81,0,.67,2.13,.67,0x463325,cylinder,lumber)
  shadows.push([x,z,3.8,'#300900ec'],[x,z,1.5,'#140300ff',.72])
  for(const y of [1.05,1.78,4.3])piece(y,0,.69,.12,.69,iron,cylinder)
  if(broken){
    for(let i=0;i<8;i++)piece(h-.26+r()*.56,.16*Math.sin(i*2.4),.075+r()*.095,.65+r()*2,.095,i%3?tone:0xffe3a9,box,lumber,.15*Math.cos(i*2.4))
    for(let i=0;i<6;i++)put(x+r()*3-1,.11,z+r()*2-1,1+r()*3,.18,.18,tone,0,r()*3,.07,box,lumber)
    return {x,z,anchors:[]}
  }
  const anchors=[],split=Math.abs(n)%3!==0
  const top=upperArm+change
  for(const y of split?[top,top-1.98]:[top]){
    const reach=split&&y===top?1.3:2.5
    piece(y,0,.4,.36,2*reach+.94,tone,box,lumber)
    for(const s of [-1,1]){
      brace([y-1.36,0,.18],[y,s*reach*.87,.18],.125)
      piece(y,s*reach*.87,.19,.19,.19,iron,orb,oxide,.22)
    }
    piece(y,0,.62,.53,.53,0x6a5643)
  }
  piece(h-.04,0,.55,.3,.55,iron,cylinder)
  for(const off of wireOffsets){
    const y=top-(split&&Math.abs(off)>2?1.98:0)
    piece(y+.54,off,.115,.94,.115,iron,cylinder)
    for(let i=0;i<3;i++)piece(y+.56+i*.15,off,.46-i*.056,.12,.46-i*.056,i===1?0x4c665d:n%2?0x9bb8ac:0xd6cdb4,cylinder,porcelain)
    const pin=y+(wireHeight-upperArm)
    piece(pin,off,.25,.25,.25,0xd9d9c7,orb,porcelain)
    anchors.push(point(pin,off))
  }
  // Alternating climbing spikes and a ceramic fuse box or ribbed transformer.
  for(let j=0;j<14;j++)piece(4.9+j*.98,0,.55,.078,.11,iron,box,oxide,j%2?.43:-.43)
  if(n%2){
    piece(7.7,.17,.97,1.86,1.34,0x877f72,box,oxide,-.61)
    for(let i=0;i<4;i++)piece(7.6+i*.2,.17,.1,.08,.94,iron,box,oxide,-1.11)
    piece(5.21,0,.13,4.32,.13,iron,cylinder,oxide,-.41)
  }else if(n%4===0){
    piece(12.14,-1.28,.38,.31,3.91,tone,box,lumber)
    brace([10,0],[12.14,-2.85],.19)
    piece(13.74,-1.69,1.81,2.98,1.81,0x717965,cylinder)
    for(let i=0;i<8;i++)piece(12.61+i*.35,-1.69,2.01,.1,2.01,iron,cylinder)
    for(const s of [-1,1]){
      piece(15.46,-1.69+s*.53,.27,.65,.27,0x9f8970,cylinder,porcelain)
      brace([15.71,-1.69+s*.53],[top-(split?1.98:0),-2.5,s*.1],.07)
    }
  }
  if(Math.abs(n)%3!==1){
    const reach=n%2?4.6:3.52
    const neck=[[14.6,.18],[15.7,reach-.99],[15.75,reach-.53],[15.61,reach-.21],[15.3,reach],[14.93,reach]]
    for(let i=1;i<neck.length;i++)brace(neck[i-1],neck[i],.147)
    brace([13.14,.13],neck[1])
    for(const y of [13.14,14.6])piece(y,0,.67,.24,.67,iron,cylinder)
    piece(14.92,reach,.33,.56,.33,iron,cylinder)
    piece(14.29,reach,1.57,1.16,1.57,n%2?0x72897d:0x544c40,hood,porcelain)
    piece(14.27,reach,1.59,.079,1.59,0x353935,cylinder,wire)
    piece(14.22,reach,1.43,.052,1.43,0xcac5b3,cylinder,porcelain)
    piece(14.08,reach,.53,.61,.53,0xffdfad,orb,n%5?bulb:porcelain)
  }
  return {x,z,anchors}
}

// Terminate each wire at its own insulator. Beside a shattered pole only
// a few torn leads remain, hanging almost vertically from the intact end.
export function span(put,a,b){
  const broken=!a.anchors.length||!b.anchors.length
  const start=a.anchors.length?a:b,dir=start===a?1:-1
  const r=random(Math.round(a.x*43+b.z*217))
  start.anchors.forEach((p,i)=>{
    if(broken){
      if(i===3)return
      // Unequal lengths: one torn end hangs in the air, two touch down
      // and curl along the kerb. A later vehicle hit releases them too.
      const reach=7+r()*12,slack=12+r()*18,swing=1.4+r()*3.6
      let last=p
      for(let j=1;j<=22;j++){
        const t=j/22,v=Math.min(1,t*1.64),tail=Math.max(0,(t-.61)/.39)
        const dx=dir*(i===1?3.1*t*(2-t):reach*v+slack*tail)
        const x=p.x+dx,z=p.z+(i===1?.61*t:swing*v*v+3*tail*Math.sin(7*tail+i))
        const floor=altitude(x,z)+.12
        const y=i===1?p.y-14*t:floor+(p.y-floor)*(1-v)**2.24
        const next={x,y,z}
        rod(put,last,next,.112,0x211d1a)
        last=next
      }
      return
    }
    const q=b.anchors[i]
    const sag=(b.x-a.x)*(.023+.004*Math.sin(i*5+a.x))
    let last=p
    for(let j=1;j<=10;j++){
      const t=j/10
      const next={x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t-4*sag*t*(1-t),z:p.z+(q.z-p.z)*t}
      rod(put,last,next,.061,0x292929)
      last=next
    }
  })
}

// A shattered support leaves its stump in the footway. The top section,
// crossarm and ceramic pins land together, with slack leads trailing back.
export function fallenPower(put,shadows,x,z,radius){
  const r=random(Math.round(x*281+z*73))
  const side=r()<.5?-1:1
  const length=16+r()*4.1,inward=Math.min(radius+1,9+r()*6)
  const a=Math.asin(inward/length),c=Math.cos(a)*side,s=Math.sin(a)
  function point(u,v,h){
    const px=x+c*u-s*v,pz=z+s*u+c*v
    return {x:px,z:pz,y:altitude(px,pz)+h}
  }
  const tone=0x62442d,base=point(.3,0,.62)
  const tip=point(length,0,.46)
  rod(put,base,tip,.74,tone,lumber)
  rod(put,point(1,0,.98),point(length,0,.8),.14,0x997453,lumber)
  for(let i=0;i<8;i++){
    const v=r()*.57-.27
    rod(put,point(1.8,v,.49+r()*.34),point(-r()*2.2,v,.2+r()*.36),.14,i%3?tone:0xe5b97c,lumber)
  }
  const arm=length-2.3
  for(const t of [arm,arm-2.4]){
    rod(put,point(t,-3.2,.99),point(t,3.2,.99),.46,tone,lumber)
    for(const k of [-1,1]){
      rod(put,point(t,k*2.5,.69),point(t-1.83,0,.55),.15,iron,oxide)
      const p=point(t,k*2.44,1.19)
      put(p.x,1.25,p.z,.56,.66,.56,k===1?0x9ba59e:0xe1dac6,.19,-a,.22,cylinder,porcelain)
      put(p.x,1.54,p.z,.67,.16,.67,0x8c988f,.19,-a,.22,cylinder,porcelain)
    }
  }
  for(let j=0;j<3;j++){
    const v=(j===0?1:-1)*2.44
    const lead=9+r()*8,loop=2.7+r()*3.7
    let last=point(j===2?arm-2.4:arm,v,1.54)
    for(let i=1;i<=19;i++){
      const t=i/19,u=arm-Math.sin(t*2.5)*loop-lead*t
      const lateral=v+(3.4+Math.sin(t*7+j)*loop)*Math.sign(v)*t
      const next=point(u,lateral,.12+1.42*(1-t)**9+.18*Math.sin(t*7)**2)
      rod(put,last,next,.117,0x221d1a)
      last=next
    }
  }
  for(let i=0;i<9;i++){
    const p=point(arm+r()*5-4,(r()-.5)*9,.16)
    put(p.x,.18,p.z,.28+r()*.43,.32,.39,i%2?0xc5c2ae:iron,r(),r()*3,r(),orb,porcelain)
  }
  for(let j=1;j<length;j+=2){
    const p=point(j,0,0)
    shadows.push([p.x,p.z,2.15,null,.82])
  }
}

// Twist the broken lamp towards the street, leaving the cast base upright.
export function fallenLamp(put,shadows,x,z,l,side){
  const r=random(Math.floor(98*x+61*z)),angle=l.angle+(side>0?-.67:.67)
  const c=Math.cos(angle),s=Math.sin(angle)
  function point(t,v,y){
    const px=x+t*c-v*s,pz=z+t*s+v*c
    return {x:px,z:pz,y:altitude(px,pz)+y}
  }
  const dark=0x322d29
  put(x,1.1,z,1.23,2.2,1.23,dark,0,0,0,cylinder,oxide)
  rod(put,point(0,0,2.2),point(3.2,0,.45),.49,dark,oxide)
  rod(put,point(3.2,0,.45),point(15,0,.38),.46,dark,oxide)
  rod(put,point(14,-2.58,.58),point(14,2.58,.58),.39,iron,oxide)
  for(const v of [-2,2]){
    const p=point(15.1,v,0)
    rod(put,point(14,v,.54),point(16,v,.54),.32,dark,oxide)
    put(p.x,.59,p.z,1.43,1.78,1.43,dark,0,-angle,Math.PI/2,hood,oxide)
    for(let i=0;i<9;i++){
      const q=point(15+r()*5,v+r()*4-2,0)
      put(q.x,.1,q.z,.39,.14,.29,0xcac8b1,.14,r()*6,r()*.52,box,porcelain)
    }
  }
  for(let i=2;i<=16;i+=2){
    const p=point(i,0,0)
    shadows.push([p.x,p.z,1.84,null,.73])
  }
}
