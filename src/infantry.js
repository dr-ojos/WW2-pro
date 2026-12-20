import {deepenShade} from './shade.js'
import {metre} from './scale.js'
import {detailTexture} from '../vendor/muster/core/materials/textures.ts'
import * as T from 'three'
import usLeader from '../assets/figure0.bin'
import deLeader from '../assets/figure1.bin'
import usRifle from '../assets/figure2.bin'
import deRifle from '../assets/figure3.bin'
import {altitude,onBridge} from './world.js'

const linear=Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r)
const data=[usLeader,deLeader,usRifle,deRifle]
const geometry=[]
function decode(bytes){
  const raw=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  let offset=0
  const word=()=>{offset+=4;return raw.getUint32(offset-4,true)}
  return [0,1].map(()=>{
    const n=word(),indices=word()
    const xyz=new Float32Array(n*3),normal=new Float32Array(n*3),color=new Float32Array(n*3),rough=new Float32Array(n)
    for(let i=0;i<n;i++){
      for(let j=0;j<3;j++){
        xyz[i*3+j]=raw.getInt16(offset+j*2,true)/15000
        normal[i*3+j]=raw.getInt8(offset+6+j)/127
        color[i*3+j]=linear[raw.getUint8(offset+9+j)]
      }
      rough[i]=raw.getUint8(offset+12)/255
      offset+=14
    }
    const g=new T.BufferGeometry()
    for(const [name,array] of Object.entries({position:xyz,normal,color,cloth:rough}))g.setAttribute(name,new T.BufferAttribute(array,name==='cloth'?1:3))
    const ix=n>65535?new Uint32Array(indices):new Uint16Array(indices)
    for(let i=0;i<indices;i++)ix[i]=word()
    g.setIndex(new T.BufferAttribute(ix,1))
    g.computeBoundingSphere()
    return g
  })
}
const motion=`
  float leg = smoothstep(.0,.08,abs(position.x)) * sign(position.x);
  float swing = gait.x * leg;
  float high = smoothstep(.77,1.02,position.y);
  float raise = max(0., gait.y * leg);
  float knee = (1.-smoothstep(.19,.51,position.y));
  float reach = (.92-position.y) * (1.-high);
  transformed.z += reach * swing*.47 - knee*raise*.23;
  transformed.y += (1.-high)*(.09*abs(swing)+.18*raise*knee);
  transformed.z += high*(position.y-.92)*gait.z;
  float bend = smoothstep(.12,.86,position.y);
  transformed.y -= bend*gait.w;
  transformed.z += (1.-high)*bend*gait.w*.55;
`
function rig(mat,gait){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gait={value:gait}
    shader.vertexShader='uniform vec4 gait; attribute float cloth; varying float weave; varying vec3 clothPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n weave=cloth; clothPos=position;\n'+motion)
    if(mat.isMeshStandardMaterial){
      deepenShade(shader,'mix(.4,.73,smoothstep(.62,.87,weave))')
      shader.uniforms.weft={value:detailTexture('twill')}
      shader.uniforms.grain={value:detailTexture('soil')}
      shader.fragmentShader='uniform sampler2D weft,grain; varying vec3 clothPos; varying float weave;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=weave;').replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 pattern=vec2(clothPos.x+clothPos.z*.76,clothPos.y+clothPos.z*.36);
        float fibers=texture2D(weft,pattern*5.6).x-.5;
        float specks=texture2D(grain,pattern*1.62).x-.5;
        float dirt=1.-smoothstep(.04,.69,clothPos.y);
        float fabric=smoothstep(.62,.87,weave);
        diffuseColor.rgb*=clamp(1.+(.18+fabric*.83)*specks+fibers*fabric*.91,.45,1.4);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.117,.082,.041),dirt*(.25+.32*specks));
      `)
    }
  }
  return mat
}
export function figure(index,preview=false){
  const pair=geometry[index]??=decode(data[index])
  const gait=new T.Vector4(0,0,0,0)
  const m=new T.Mesh(pair[0],rig(new T.MeshStandardMaterial({vertexColors:true}),gait))
  m.customDepthMaterial=rig(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),gait)
  m.castShadow=m.receiveShadow=true
  m.name=['Jefe de escuadra · EE. UU.','Jefe de escuadra · Alemania','Fusilero · EE. UU.','Fusilero · Alemania'][index]
  m.scale.setScalar(preview?9.3:metre)
  m.userData.update=(phase,k,moving,shoot,duck=0)=>{
    m.geometry=pair[k>8?0:1]
    gait.set(moving?Math.sin(phase):0,moving?Math.cos(phase):0,moving?.19:duck*.46+(shoot?.09:0),duck+(shoot?.055:0))
  }
  return m
}

export function squad(root,u){
  const men=u.men.map(p=>{
    const m=figure(u.team+(p.slot?2:0))
    m.scale.multiplyScalar(1+Math.sin(p.drift)*.03)
    root.add(m)
    if(p.slot===1||p.slot===2){
      const pack=new T.Mesh(new T.BoxGeometry(.265,.22,.11),new T.MeshStandardMaterial({color:p.slot===1?0xc9c4a2:0x534c36}))
      pack.position.set(0,1.18,-.22);m.add(pack)
      if(p.slot===1)for(const w of [.034,.13]){
        const stripe=new T.Mesh(new T.BoxGeometry(w,.164-w,.014),new T.MeshStandardMaterial({color:0x733421}))
        stripe.position.set(0,0,-.06);pack.add(stripe)
      }
    }
    return m
  })
  return (time,k)=>{
    for(const p of u.men){
      const m=men[p.slot]
      m.visible=!!p.hp
      if(!p.hp)continue
      const ground=onBridge(p.x,p.z)?1.1:altitude(p.x,p.z)
      const phase=time*(14+Math.sin(p.drift)*.68)+p.drift
      m.position.set(p.x-u.x,ground-root.position.y+(u.bay&&!u.moving?.38:0)+(p.moving?.1*Math.abs(Math.sin(phase)):.015*Math.sin(phase*.15)),p.z-u.z)
      const aim=p.aim+(p.target?(p.slot?.84:.59):.15*Math.sin(p.drift+time*.51))
      m.rotation.y=Math.PI/2-aim
      m.rotation.z=p.moving?.038*Math.cos(phase):.012*Math.sin(phase*.15)
      const duck=p.aid||u.dig ? .35+.12*Math.sin(time*4+p.drift) : p.moving ? 0 : Math.max(p.duck ? .27 : 0,p.stress*.44)
      m.userData.update(phase,k,p.moving,!!p.target,duck)
    }
  }
}
