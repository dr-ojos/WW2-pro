import * as T from 'three'
import {random} from './world.js'

// A single indexed mesh per silhouette. The trunk follows +Y, including
// the fallen variant, whose branches lie mostly in the local XY plane.
export function deadwood(kind,far,variant=0){
  const fallen=kind==='log',broken=kind==='snag'
  const r=random((fallen?5902:broken?948:481)+variant*839)
  // Meshing a twig at close range must not change the next branch at zoom.
  const bark=random(337+variant)
  const vertices=[],colors=[],uv=[],indices=[]
  const up=new T.Vector3(0,1,0)
  function limb(path,radius,tip,sides,split=false){
    const start=vertices.length/3,axis=new T.Vector3(),q=new T.Quaternion()
    const ridges=Array.from({length:sides},()=>.82+bark()*.32)
    const shards=ridges.map(()=>bark()**2)
    if(far){
      sides=Math.min(sides,5)
      if(path.length===5)path=[path[0],path[2],path[4]]
    }
    let length=0
    for(let i=0;i<path.length;i++){
      const point=path[i],last=i===path.length-1
      if(i)length+=point.distanceTo(path[i-1])
      axis.subVectors(path[last?i:i+1],path[i?i-1:0]).normalize()
      q.setFromUnitVectors(up,axis)
      const width=T.MathUtils.lerp(radius,tip,i/(path.length-1))
      for(let j=0;j<=sides;j++){
        const a=j*2*Math.PI/sides,k=j%sides,w=width*ridges[k]
        const chip=last&&split?shards[k]*tip*2.7:0
        const v=new T.Vector3(w*Math.cos(a),chip,w*Math.sin(a)).applyQuaternion(q).add(point)
        vertices.push(v.x,v.y,v.z)
        const light=(.48+.44*ridges[k])*(i?1:.56)
        if(last&&split)colors.push(2.3,1.45,.69)
        else colors.push(light*1.1,light*.88,light*.67)
        uv.push(j/sides,length/(radius*6))
        if(i&&j){
          const b=start+i*(sides+1)+j
          indices.push(b-sides-2,b-1,b,b-sides-2,b,b-sides-1)
        }
      }
    }
    if(split){
      const end=path.at(-1),c=vertices.length/3
      vertices.push(end.x,end.y,end.z);uv.push(.5,.5);colors.push(.79,.44,.18)
      for(let j=0;j<sides;j++)indices.push(c,c-1-j,c-2-j)
    }
  }
  if(kind==='brush'){
    // Woody shoots flare from a low stool, with a few snapped canes.
    for(let i=0;i<12;i++){
      const a=i*2.4+r()*.54,d=.14+r()*.39
      const h=(.93-d)*(.55+r()*.72),end=new T.Vector3(Math.cos(a)*d,h,Math.sin(a)*d)
      const knee=end.clone().multiplyScalar(.39);knee.y+=h*.24
      const start=new T.Vector3(knee.x*.28,0,knee.z*.28)
      const split=r()<.31
      limb([start,knee,end],.019,split?.009:.002,4,split)
      if(!far){
        const bud=end.clone().applyAxisAngle(up,.78)
        bud.y*=.82
        limb([knee,bud],.009,.001,3)
      }
    }
  }else{
    const trunk=[],n=broken?3+variant*2:9
    const bend=variant?.126:-.047
    for(let i=0;i<=n;i++)trunk.push(new T.Vector3(.024*Math.sin(i*1.23)+bend*(i/n)**2,i*.102,fallen?0:(r()-.5)*.035))
    limb(trunk,.048,broken?.033:fallen?.017:.009,12,true)
    for(let i=0;i<8;i++){
      const a=i*2.4,d=.06+r()*.09,x=Math.sin(a)*d,z=Math.cos(a)*d
      limb([trunk[1],new T.Vector3(x*.4,.022,z*.4),new T.Vector3(x,-.025-r()*.045,z)],.024,.003,5)
    }
    for(let i=0;i<(broken?4:variant?12:16);i++){
      const base=trunk[2+i%(n-1)],a=i*2.4+r()*.5
      const snapped=broken||r()<(variant?.51:.23)
      const size=snapped?.036+r()*.115:(.14+r()*.21)*(1.18-base.y*.64)
      const dir=new T.Vector3(fallen?(i%2?1:-1):Math.sin(a),.1+r()*.94,fallen?(r()-.72)*.48:Math.cos(a))
      const path=[base]
      for(let j=1;j<=4;j++){
        const p=path[j-1].clone().addScaledVector(dir,size*.25)
        p.x+=size*(r()-.5)*.28;p.y+=size*(r()-.4)*.29
        path.push(p)
      }
      limb(path,.012+r()*.009,snapped?.008:.0015,5,snapped)
      if(snapped)continue
      for(let j=1;j<=3;j++){
        const fork=dir.clone().applyAxisAngle(up,(j%2?1:-1)*(.5+r()))
        fork.y+=.35
        if(fallen)fork.z*=.33
        const p=path[j],elbow=p.clone().addScaledVector(fork,size*.24)
        const end=elbow.clone().addScaledVector(fork,size*.16)
        end.y+=size*.17;end.x+=size*(r()-.5)*.35
        if(far&&j!==2)continue
        limb([p,elbow,end],.006,.0008,3)
        if(!fallen)limb([elbow,elbow.clone().addScaledVector(dir,size*.24)],.003,.0005,3)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  return geo
}
