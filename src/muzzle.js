import {random,onBridge,river,road,trackSurface} from './world.js'
import {bankWidth} from './riverbank.js'
import {desert,winter} from './theaters.js'

// Emissions stay in world space when the vehicle moves or the turret turns.
// Use the same random sequence for every frame of this particular shot.
export function discharge(e,alpha,smoke,flash,light){
  const {tip,axis,power:s}=e
  const t=e.total-e.life+alpha/30
  const r=random(e.seed)
  const {x,y,z}=tip
  if(t<.105){
    const f=1-t/.105
    // The throat of the flash follows the tube for the first few frames.
    const back=(1-f*f)*s
    flash(x-axis.x*back,y-axis.y*back,z-axis.z*back,1.38*s,1.38*s,f*1.5,0xffdb89,e.seed,.24)
    for(let i=0;i<5;i++){
      const d=(.24+i*.84+t*11)*s,w=(1.7+2.65*Math.sin(i*.77))*s
      flash(x+axis.x*d,y+axis.y*d,z+axis.z*d,w,w*.93,f*(i<3?1.8:1.15),i<2?0xffe7a0:0xffa34a,i*1.23,.15,i)
    }
    const intensity=220*f*f*s
    if(intensity>light.intensity){
      light.position.copy(tip).addScaledVector(axis,s)
      light.intensity=intensity
    }
  }
  // A short jet opens into turbulent lobes. The slower wisps rise through
  // the dissipating cloud while the fast front loses momentum.
  for(let i=0;i<8;i++){
    const a=i*2.4+r()*.69,v=r(),spin=r()-.5
    const age=t-i*.007
    if(age<0)continue
    const fade=Math.max(0,1-age/(1.28+v*.54))
    const expansion=1-Math.exp(-age*5.6)
    const d=s*(.22+expansion*(2+i*.93+v*1.65))
    const side=expansion*Math.cos(a)*s*2.6
    const rise=age*(1.35+v*1.25)+expansion*Math.sin(a)*s
    const size=s*(1.25+expansion*(3+v*2.7)+age*3)
    const px=x+axis.x*d-axis.z*side+age*age*1.3,pz=z+axis.z*d+axis.x*side
    smoke(px,Math.max(y+axis.y*d+rise,trackSurface(px,pz)+size*.34),pz,
      size,size*.95,.68*fade**1.55,i%3?0xe4e3db:0xc9c8c1,a+spin*age*1.8,.26,i)
  }
  for(const w of e.vent){
    const age=t-w.age
    if(age<0||age>.91)continue
    const d=(1-Math.exp(-age*6))*1.82*s
    const size=s*(.84+age*4.5)
    smoke(w.tip.x+w.axis.x*d+age*.64,w.tip.y+w.axis.y*d+age*2.55,w.tip.z+w.axis.z*d,
      size,size*1.14,.72*(1-w.age)*(1-age/.91)**1.6,0xe0e0dc,e.seed+w.age*21+age,.36,Math.round(w.age*15))
  }
  // A shallow pressure fan disturbs loose soil below and to both sides
  // of the muzzle. No impact crater or debris is created at the shooter.
  if(t<.035||t>1.48)return
  const density=road(x,z)?.41:desert?.72:.58
  const dust=desert?0xe6c28c:winter?0xe8ebea:0xcbb28f
  for(let i=0;i<14;i++){
    const a=(i%2?1:-1)*(.08+(Math.floor(i/2)+r())*.33),speed=r(),rot=r()*6.28
    const age=t-.035-.062*r()
    if(age<=0)continue
    const fade=Math.max(0,1-age/(.92+.45*speed))
    if(!fade)continue
    const d=s*(.8+(3.9+speed*5.2)*(1-Math.exp(-age*6)))
    const f=1.35+Math.cos(a)*d,side=Math.sin(a)*d
    const px=x+f*axis.x-side*axis.z+age*.84,pz=z+f*axis.z+side*axis.x
    const offset=px-river(pz)
    if(onBridge(px,pz)||Math.abs(offset)<bankWidth(pz,offset))continue
    const opacity=density*Math.min(1,age*17)*fade**1.28
    const w=s*(3.05+age*7+speed*2.8)
    smoke(px,trackSurface(px,pz)+.46+age*(1+speed),pz,w,w*(.5+age*.24),opacity,dust,Math.sin(rot)*.48+age*.25,.4,i)
  }
}
