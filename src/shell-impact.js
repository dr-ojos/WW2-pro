import {random,trackSurface,road} from './world.js'
import {right,down,cos,sin} from './camera.js'
import {detonation,firelight} from './flames.js'

// The plate redirects the fragments. Resolve their motion in the tangent
// plane at the contact point, then project just the instantaneous velocity.
function strike(e,t,smoke,fire,flames){
  const {face:n,x,y,z,size:s,metal}=e
  const r=random(e.seed+41)
  const horizontal=Math.hypot(n.x,n.z)
  const tx=horizontal?n.z/horizontal:1,tz=horizontal?-n.x/horizontal:0
  if(t<.18){
    const f=(1-t/.18)**2,w=s*(7+52*t)
    fire(x,y,z,w*2,w*2,.85*f,0xff8b3e,0,1)
    fire(x,y,z,w,w,2*f,0xffefb2,t*6,.14)
  }
  for(let j=0;j<14;j++){
    const speed=r(),side=r()-.5,roll=r()-.5,age=t-.083*r()
    if(age<0)continue
    const expansion=s*(1-Math.exp(-age*6)),out=expansion*(1+speed*7)
    const w=expansion*(4+speed*6)+age*3
    const opacity=Math.min(1,age*36)*Math.max(0,1-age/2.1)**1.45
    smoke(x+n.x*out+tx*side*out+age*1.75,y+n.y*out+age*(2.3+side*3),z+n.z*out+tz*side*out,
      w,w*1.18,opacity,metal?(j%3?0x767572:0x393a3a):0xb49877,roll*(1+age*2),j%2?-.05-age*.28:.12,j%2?j*3+age*9:j)
  }
  if(t>.75||!metal)return
  for(let j=0;j<61;j++){
    const angle=j%3===0?r()*6.28:(j%2?2.7:.58)+(r()-.5)*.82
    const speed=s*(17+98*r()**2),kick=s*(24+74*r())
    const age=t-.045*r(),fade=1-age/(.12+.5*r()),width=.15+.46*r()**1.5
    if(age<0||fade<=0)continue
    const across=Math.cos(angle)*speed,up=Math.sin(angle)*speed
    const vx=n.x*kick+tx*across+tz*n.y*up,vy=n.y*kick+horizontal*up+8,vz=n.z*kick+tz*across-tx*n.y*up
    const drag=Math.exp(-age*3.5),d=(1-drag)/3.5
    const px=x+vx*d,py=y+vy*d-17*age*age,pz=z+vz*d
    if(py<trackSurface(px,pz))continue
    const dx=drag*(vx*right.x+vz*right.z)
    const dy=(vy*drag-age*34)*cos-drag*(vx*down.x+vz*down.z)*sin
    flames(px,py,pz,width,width+Math.hypot(dx,dy)*.046,Math.atan2(dx,dy),.5,Math.min(1,fade*3),0,fade,-1)
    if(j%3===0)fire(px,py,pz,width*3,width*3,fade*.58,0xffb34d,0,1)
  }
}

export function shellImpact(e,t,smoke,fire,flames,light,dust){
  const {x,y,z,size:s,water,face}=e
  if(!water){
    const duration=face?.18:.36
    const intensity=4600*Math.max(0,1-t/duration)**3*s*s
    if(intensity>light.intensity){light.position.set(x,y+(face?.4:3*s),z);light.intensity=intensity}
    if(face)return strike(e,t,smoke,fire,flames)
    if(t<.84)detonation(flames,fire,e,t)
    if(t<1.25)firelight(flames,fire,e,t,light)
  }
  // A shallow, broken pressure front lifts loose snow and dust. Sample the
  // actual grade on the perimeter so the skirt stays low on sloping ground.
  if(t>2.58)return
  const r=random(e.seed+457),paved=road(x,z)
  for(let i=0;i<23;i++){
    const a=2.4*i+r()*.43,speed=r(),size=r(),age=t-.018-r()*.056
    if(age<=0)continue
    const d=s*(10+19*speed)*(1-Math.exp(-age*7))
    const px=x+d*Math.cos(a)+age*1.6,pz=z+d*Math.sin(a)
    const w=s*(3+size*5+age*10)
    const fade=Math.max(0,1-age/(1.28+size*1.1))
    smoke(px,(water?y:trackSurface(px,pz))+.52+age*(1+speed),pz,w,w*(.46+age*.16),
      Math.min(1,age*14)*(paved?.4:.59)*fade,water?0xd4ebf4:paved?0xb7ab9a:i%3?dust:0x998467,.3*Math.sin(a)+age*.17,.19,i)
  }
  // Each jet has a single trajectory. Fine material lags and disperses
  // around the heavier tip. The plume rolls down as the fragments fall.
  if(t>1.58)return
  for(let j=0;j<12;j++){
    const azimuth=j*2.4+r()*.94,speed=r(),lift=r(),bend=r()-.5,age=t-.043*r()
    const travel=s*(1-Math.exp(-age*3))
    const radius=travel*(4+speed*18)*(water?.58:1)
    const rise=travel*(7+lift*23)*(water?1.39:1)
    for(let i=0;i<7;i++){
      const f=.12+i*.144,v=r(),angle=azimuth+f*bend*.46
      const h=rise*f-(water?17:12)*age*age
      if(age<=0||h<0)continue
      const w=s*(1.4+4*(1-f)+v*1.9+age*4.9)
      const opacity=Math.max(0,1-age/(.75+lift*.76))**1.16
      const tint=water?0xe5f4fd:j%3===0?0x695442:i>4?0x382d24:0x473931
      smoke(x+Math.cos(angle)*radius*f+age*age*1.8,y+h,z+Math.sin(angle)*radius*f,
        w,w*(1.15+.49*v),opacity,tint,bend+age*(v-.5),water?.09:-.05-age*.49,water?i+j:2*(i+j)+age*13)
    }
  }
}
