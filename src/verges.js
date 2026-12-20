import {desert,winter} from './theaters.js'
import * as T from 'three'
import {bend,random,sites,river,altitude,road,houses} from './world.js'

// Bent blades, with darker bases and pale seed heads. Shared across blocks
// so that only visible sections of the verge need to be drawn.
export function verges(scene,bays){
  const r=random(9911),vertices=[],colors=[]
  for(let j=0;j<62;j++){
    const a=r()*6.28,d=Math.sqrt(r())*2.3,x=Math.sin(a)*d,z=Math.cos(a)*d
    const h=(2.5-d*.61)*(.46+r()*.53),w=.06+r()*.13
    vertices.push(x-w,0,z-w*.4, x+w,0,z+w*.4, x+.35+x*.27,h,z+.24*z)
    colors.push(.19,.24,.16, .28,.3,.2, 1.2,1,.76)
  }
  const tuft=new T.BufferGeometry()
  tuft.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  tuft.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  tuft.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({color:winter?0x9c9787:desert?0xecab69:0xc6c6ac,vertexColors:true,side:T.DoubleSide})
  const model=new T.Object3D(),color=new T.Color(),blocks=new T.Group()
  const palette=[0xd2c581,0x98a457,0x92a443,0x81883e,0xe3ca82,0xb3ac58]
  for(const site of sites)for(let i=-1800;i<1800;i+=180){
    const m=new T.InstancedMesh(tuft,mat,480)
    m.count=0;m.receiveShadow=true
    for(let j=0;j<(desert?10:72);j++){
      const x=i+r()*180,z=site.z+bend(x,site)+(r()<.5?-1:1)*(j<40?12+r()*8:21+r()*96)
      if(Math.abs(x-river(z))<54||bays.some(b=>Math.abs(x-b.x)<11&&Math.abs(z-b.z)<16))continue
      if(j>=40&&(road(x,z)||houses.some(b=>Math.abs(b.x-x)<b.w/2&&Math.abs(b.z-z)<b.h/2)))continue
      color.set(palette[Math.floor(r()*palette.length)])
      for(let k=0;k<6;k++){
        const px=x+r()*8,pz=z+r()*4-2,h=.34+r()*1.06
        model.position.set(px,altitude(px,pz)-.05,pz)
        model.scale.set(h,h,h);model.rotation.y=r()*6.28;model.updateMatrix()
        m.setMatrixAt(m.count,model.matrix);m.setColorAt(m.count++,color)
      }
    }
    blocks.add(m)
  }
  scene.add(blocks)
  return blocks
}
