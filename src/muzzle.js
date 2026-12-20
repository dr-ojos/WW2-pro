import {recoilDistance} from './recoil.js'
import {metre} from './scale.js'
import {random,onBridge,river,road,trackSurface} from './world.js'
import {bankWidth} from './riverbank.js'
import {desert,winter} from './theaters.js'

const brakes=new Set(['panzer','panther','tiger','stug','is2','pak','zis3','qf25'])

// The incandescent gas stays connected to the moving mouth. After release,
// parcels keep their original world trajectory even if the turret turns.
export function discharge(e,alpha,smoke,flash,light,jets){
  const {kind,tip,axis,power:s,seed}=e
  const t=e.total-e.life+alpha/30
  const r=random(seed),brake=brakes.has(kind)
  const {x,y,z}=tip
  e.lag??=t<.16?Math.max(0,t-.028):0
  const phase=Math.max(0,t-e.lag)/(.069+.025*s)
  const extent=s*(7.8+2.7*r())
  if(phase<1){
    const f=1-phase,back=metre*recoilDistance(kind,t)
    const {start,direction}=e.mouth?.()??{start:tip.clone().addScaledVector(axis,-back),direction:axis}
    const length=extent*(.66+.41*Math.sin(phase*2.9))
    jets?.emit(start,direction,length,phase,seed%113,1.95)
    if(brake&&jets){
      const port=start.clone().addScaledVector(direction,-.43)
      for(const sign of [-1,1]){
        const side=direction.clone().set(-direction.z*sign,.075,direction.x*sign).addScaledVector(direction,-.24).normalize()
        jets.emit(port,side,length*(.44+.07*sign*Math.sin(seed)),phase*1.2,(seed+sign*9)%113,1.74)
      }
    }
    const center=start.clone().addScaledVector(direction,.96*s)
    flash(center.x,center.y,center.z,8*s,7*s,.64*f*f,0xffa850,0,1)
    const intensity=560*f*f*s*s
    if(intensity>light.intensity){
      light.position.copy(center)
      light.intensity=intensity
    }
  }
  // The fast gas front entrains air and curls back around a slower stream.
  // Brake ports produce two much shorter, slightly rearward clouds.
  for(let i=0;i<(brake?19:13);i++){
    const port=i>=11,sign=i%2?1:-1
    const a=i*2.4+r()*.79,v=r(),spin=r()-.5,delay=r(),scale=r()
    const age=t-.012-delay*(port?.053:.092)
    if(age<=0)continue
    const u=age/Math.min(e.total-.12,1.45+scale*.88)
    if(u>=1)continue
    const front=1-Math.exp(-age*(port?10:7))
    const roll=a+spin*age*2.7,radial=front*(.48+v*2.25)*s
    const d=port?-s*(.45+front*v*1.55):extent*front*(.24+.91*scale)+radial*Math.sin(roll)
    const side=port?sign*s*front*(2+scale*4):Math.cos(roll)*radial
    const rise=age*(1.41+v*1.2)+Math.sin(roll)*radial
    const w=s*(1.05+front*(2.8+v*3.42)+age*3.6)*(port?.78:1)
    const px=x+axis.x*d-axis.z*side+age*(1.1+age*.81),pz=z+axis.z*d+axis.x*side+age*.62
    const opacity=Math.min(1,age*25)*(.54+.22*scale)*(1-u)**1.35
    const tint=age<.09?0xe8c699:i%4?0xc7c7bd:0xa9a9a3
    smoke(px,Math.max(y+axis.y*d+rise,trackSurface(px,pz)+w*.27),pz,
      w,w*(1+.23*v),opacity,tint,spin*(.8+age*1.65),i%3?.15:-.08-u*.8,i%3?i:i*2+age*11)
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
  const density=(road(x,z)?.29:desert?.72:.54)*(brake?1:.83)
  const dust=desert?0xe6c28c:winter?0xe8ebea:0xcbb28f
  for(let i=0;i<14;i++){
    const a=(i%2?1:-1)*(.08+(Math.floor(i/2)+r())*.33),speed=r(),rot=r()*6.28
    const age=t-.035-.062*r()
    if(age<=0)continue
    const fade=Math.max(0,1-age/(.92+.45*speed))
    if(!fade)continue
    const d=s*(.8+(3.9+speed*5.2)*(1-Math.exp(-age*6)))
    const f=(brake?.4:2)+Math.cos(a)*d,side=Math.sin(a)*d*(brake?1.25:.76)
    const px=x+f*axis.x-side*axis.z+age*.84,pz=z+f*axis.z+side*axis.x
    const offset=px-river(pz)
    if(onBridge(px,pz)||Math.abs(offset)<bankWidth(pz,offset))continue
    const opacity=density*Math.min(1,age*17)*fade**1.28
    const w=s*(3.05+age*7+speed*2.8)
    smoke(px,trackSurface(px,pz)+.46+age*(1+speed),pz,w,w*(.5+age*.24),opacity,dust,Math.sin(rot)*.48+age*.25,.4,i)
  }
}
