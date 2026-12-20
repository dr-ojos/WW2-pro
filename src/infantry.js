import {trenchX,lineFor,mouthRise,mouthWidth} from './trench-line.js'
import {helmets} from './unit-meters.js'
import crewParts from '../assets/crew.json' with {type:'json'}
import {fieldPack} from './field-pack.js'
import {metre,stature} from './scale.js'
import {finish} from './infantry-finish.js'
import * as T from 'three'
import {releaseTime} from './grenades.js'
import {flashBatch} from './weapon-flash.js'
import usLeader from '../assets/figure0.bin'
import deLeader from '../assets/figure1.bin'
import usRifle from '../assets/figure2.bin'
import deRifle from '../assets/figure3.bin'
import skin from '../assets/skin.bin'
import {animator,bones,ground,rigs} from './infantry-motion.js'
import {gait,runningStride,soldierScale,strideProfile} from './posture.js'
import {cruisingSpeed,contactSpeed} from './squad-motion.js'

const linear=Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r)
const data=[usLeader,deLeader,usRifle,deRifle]
const geometry=[]
// The sidecar follows figure order, independent of which faction loads first.
const starts=[0]
for(const bytes of data){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const n=view.getUint32(0,true),next=8+14*n+4*view.getUint32(4,true)
  starts.push(starts.at(-1)+2*(n+view.getUint32(next,true)))
}
if(starts.at(-1)!==skin.length)throw Error('Regenera las mallas con npm run figures')
function decode(bytes,cursor,rest){
  const raw=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  let offset=0
  const word=()=>{offset+=4;return raw.getUint32(offset-4,true)}
  return [0,1].map(()=>{
    const n=word(),indices=word()
    const xyz=new Float32Array(n*3),normal=new Float32Array(n*3),color=new Float32Array(n*3),surface=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      for(let j=0;j<3;j++){
        xyz[i*3+j]=raw.getInt16(offset+j*2,true)/15000
        normal[i*3+j]=raw.getInt8(offset+6+j)/127
        color[i*3+j]=linear[raw.getUint8(offset+9+j)]
      }
      const code=raw.getUint8(offset+13)
      surface[3*i]=code&15
      surface[3*i+1]=raw.getUint8(offset+12)/255
      surface[3*i+2]=(code>>4)/15
      offset+=14
    }
    const g=new T.BufferGeometry()
    const joints=new Uint8Array(n*4),weights=new Uint8Array(n*4)
    for(let i=0;i<n;i++){
      const pair=skin[cursor++],blend=skin[cursor++]
      joints[4*i]=pair&15;joints[4*i+1]=pair>>4
      weights[4*i]=255-blend;weights[4*i+1]=blend
      // Flare the jacket below the belt over the thighs in both mesh levels.
      // Restrict this to the pelvis binding so sleeves and gear stay fitted.
      const j=i*3
      if(surface[j]===1&&(pair&15)===0&&xyz[j+1]<.94){
        const hem=1-T.MathUtils.smoothstep(xyz[j+1],.76,.94)
        xyz[j]+=(xyz[j]+.0175)*.09*hem
        xyz[j+1]-=.026*hem
        xyz[j+2]+=(xyz[j+2]-.028)*.11*hem
      }
      // Narrow the silhouette around the waist and each thigh without
      // scaling the bones, the weapon, or the hand and boot anchors.
      const y=xyz[j+1],primary=pair&15
      // Let the chinstrap follow the widened jaw all the way under the chin.
      if(primary===2&&(surface[j]===9||surface[j]===10||surface[j]===6)){
        const down=(1.60555-y)*.957+(.14586-xyz[j+2])*.291
        const jaw=T.MathUtils.smoothstep(down,.018,.077)
        xyz[j]+=(xyz[j]+.01064)*.114*jaw
        xyz[j+1]-=.005*jaw
        xyz[j+2]+=.006*jaw
      }
      if(surface[j]===2&&y>.29&&y<.87){
        const [hip,knee,ankle]=rest.limbs[primary<9?0:1]
        const end=y>knee.y?hip:ankle
        const t=(y-knee.y)/(end.y-knee.y)
        const trim=.097*T.MathUtils.smoothstep(y,.29,.42)*(1-T.MathUtils.smoothstep(y,.74,.87))
        xyz[j]-=trim*(xyz[j]-T.MathUtils.lerp(knee.x,end.x,t))
        xyz[j+2]-=trim*(xyz[j+2]-T.MathUtils.lerp(knee.z,end.z,t))
      }else if(primary===0||primary===1||primary===14){
        const waist=1-T.MathUtils.smoothstep(Math.abs(y-1.005),.04,.34)
        xyz[j]-=.061*waist*(xyz[j]-rest.pelvis.x)
      }
    }
    g.setAttribute('skinIndex',new T.BufferAttribute(joints,4))
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true))
    for(const [name,array] of Object.entries({position:xyz,normal,color,surface}))g.setAttribute(name,new T.BufferAttribute(array,3))
    const ix=n>65535?new Uint32Array(indices):new Uint16Array(indices)
    for(let i=0;i<indices;i++)ix[i]=word()
    g.setIndex(new T.BufferAttribute(ix,1))
    g.computeBoundingSphere()
    return g
  })
}
const pairFor=index=>geometry[index]??=decode(data[index],starts[index],rigs[index])
// The four riflemen share one instanced draw, with a separate palette per
// instance. Three's usual SkinnedMesh path handles the workshop and casualties.
// Hands blend from the sleeve to the gun in the source meshes. For
// infantry instances, route that second joint to its own grip transform.
const strideBones=bones+2
function rig(mat,palette){
  mat.customProgramCacheKey=()=>palette?'squad-'+palette.length:'single'
  mat.onBeforeCompile=shader=>{
    let vertex=shader.vertexShader
    if(palette){
      shader.uniforms.joints={value:palette}
      vertex=`attribute vec4 skinIndex,skinWeight;
        uniform mat4 joints[${palette.length}];
        `+vertex.replace('void main() {',`void main() {
          int base=gl_InstanceID*${strideBones};
          int b=int(skinIndex.y);
          if(b==3 && skinIndex.x==8.) b=${bones};
          if(b==3 && skinIndex.x==13.) b=${bones+1};
          mat4 skin=joints[base+int(skinIndex.x)]*skinWeight.x+joints[base+b]*skinWeight.y;
        `).replace('#include <begin_vertex>','vec3 transformed=(skin*vec4(position,1.)).xyz;')
          .replace('#include <beginnormal_vertex>','vec3 objectNormal=mat3(skin)*normal;')
    }
    shader.vertexShader=vertex
    if(mat.isMeshStandardMaterial)finish(shader,mat.userData)
  }
  return mat
}
function materials(m,palette){
  m.material=rig(m.material,palette)
  m.customDepthMaterial=rig(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),palette)
  m.castShadow=m.receiveShadow=true
}
const suit=index=>new T.MeshStandardMaterial({vertexColors:true,userData:{index,clock:new T.Vector4(),variation:new T.Vector4()}})
function skinned(index,geometry,pose){
  const m=new T.SkinnedMesh(geometry,suit(index))
  const joints=pose.matrices.map(matrix=>{
    const bone=new T.Bone()
    bone.matrixWorld=matrix
    return bone
  })
  m.bindMode=T.DetachedBindMode
  m.bind(new T.Skeleton(joints),new T.Matrix4())
  m.boundingSphere=new T.Sphere(new T.Vector3(0,.7,0),2.2)
  materials(m)
  m.name=['Jefe de escuadra · EE. UU.','Jefe de escuadra · Alemania','Fusilero · EE. UU.','Fusilero · Alemania'][index]
  m.userData.pose=pose
  m.userData.dispose=()=>{m.userData.flashes?.dispose();m.material.dispose();m.customDepthMaterial.dispose();m.skeleton.dispose()}
  return m
}
export function figure(index,preview=false){
  const m=skinned(index,pairFor(index)[preview?0:1],animator(index))
  m.scale.setScalar((preview?9.3:metre)*stature(0))
  return m
}

// Reuse both resolutions of the infantry geometry. Strip rifles and marching
// packs by authored part, and split the single weapon bone into two hands.
const uniforms=[]
function uniform(index,lod,bare,armed){
  const key=2*(index-2)+lod+(bare&&index===2&&!lod?4:0)+(armed?8:0)
  if(uniforms[key])return uniforms[key]
  const src=pairFor(index)[lod],g=new T.BufferGeometry()
  for(const [name,a] of Object.entries(src.attributes))g.setAttribute(name,name==='skinIndex'?a.clone():a)
  const joints=g.attributes.skinIndex,{count,ranges}=crewParts[key%4]
  if(joints.count!==count)throw Error('Regenera la tripulación con npm run figures')
  const omit=new Uint8Array(count)
  for(const [start,end,role] of ranges){
    if(role==='omit'||role==='net'&&bare)omit.fill(1,start,end)
    if(role==='right')for(let i=start;i<end;i++)joints.setY(i,15)
  }
  // In the rifle pose the inside of each sleeve almost touches the waist.
  // Keep that strip of tunic on the trunk as the wrists reach forward.
  const {position,skinWeight}=g.attributes
  const weights=skinWeight.clone(),sleeve=new Uint8Array(count)
  g.setAttribute('skinWeight',weights)
  for(let i=0;i<count;i++){
    if(armed&&joints.getX(i)===3){
      omit[i]=0
      joints.setXY(i,16,16)
    }
    const bone=joints.getX(i),x=position.getX(i),y=position.getY(i)
    if(y>1.225)continue
    if((bone===12&&x>-.184)||(bone===7&&x<.15&&position.getZ(i)<.188)){
      const blend=T.MathUtils.clamp((y-.92)/.18,0,1)
      joints.setXY(i,0,14)
      weights.setXY(i,1-blend,blend)
    }else if(bone===12||bone===7)sleeve[i]=1
  }
  const ix=src.index.array,triangles=[]
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(omit[a]||omit[b]||omit[c])continue
    // Separate the small welded fold between the cuff and the belt.
    const n=sleeve[a]+sleeve[b]+sleeve[c]
    if(n&&n<3&&Math.max(position.getY(a),position.getY(b),position.getY(c))<1.21)continue
    triangles.push(a,b,c)
  }
  g.setIndex(triangles)
  return uniforms[key]=g
}
export function crewFigure(index,bare,armed){
  const pose={matrices:Array.from({length:armed?17:16},()=>new T.Matrix4())}
  const m=skinned(index,uniform(index,1,bare,armed),pose)
  m.userData.detail=close=>{m.geometry=uniform(index,close?0:1,bare,armed)}
  return m
}
export const demonstrations={
  idle:'Vigilancia',walk:'Marcha',run:'Carrera con arma',sneak:'Acecho',low:'Carrera agachada',
  drop:'Cuerpo a tierra y regreso',crawl:'Arrastre',prone:'Tiro tendido',aim:'Apuntar y disparar',
  cover:'Cobertura baja',corner:'Esquina y disparo',flinch:'Explosión cercana',limp:'Herido',aid:'Auxilio',dig:'Excavación'
}
const demoStyles=data.map((_,i)=>strideProfile(i))
export function demonstrate(m,mode,time){
  const cycle=time%4,corner=mode==='corner',hiding=corner||mode==='cover'
  const dive=mode==='drop',peek=hiding&&cycle>1&&cycle<2.45
  const motion=dive?(cycle<.48?'drop':cycle<2.8?'crawl':cycle<3.36?'rise':'idle'):
    hiding?(peek?'peek':'cover'):mode==='flinch'&&cycle>1?'idle':mode
  const prone=motion==='crawl'||motion==='prone'||motion==='drop'
  const aiming=peek||motion==='aim'||motion==='prone'
  m.material.userData.clock.x=time
  const style=demoStyles[m.material.userData.index],run=motion==='run'||motion==='low'
  const pace=(motion==='low'?contactSpeed:cruisingSpeed)/(metre*stature(0))
  const cycleDistance=run?runningStride(motion,pace)/style.tempo:0
  const cycles=time*(run?pace/cycleDistance:(gait[motion]?.[1]||1)*.82)
  const travel=cycles*cycleDistance
  m.userData.pose.update(time,{motion,style,drift:1.5,heading:Math.PI/2,aim:Math.PI/2,moving:!!gait[motion],
    stride:(cycles+(run?style.start:0))%1,cycleDistance,aiming,prone,corner:corner?1:0,
    downAt:dive?time-cycle:-Infinity,riseAt:dive&&cycle>=2.8?time-cycle+2.8:-Infinity,
    fired:aiming?time-(cycle+.35)%1:-Infinity,reacting:motion==='flinch',flinchSide:1},true,undefined,0,travel)
  if(aiming||m.userData.flashes){
    const flashes=m.userData.flashes??=flashBatch(m,1)
    const age=(cycle+.35)%1
    const {muzzle,bore}=m.userData.pose
    if(aiming&&age<.055)flashes.emit(muzzle,bore,.66,age/.055,Math.floor(time+.35)%83,1)
    flashes.flush()
  }
  return run?travel*m.scale.z:null
}
function batch(root,index,count){
  const pair=pairFor(index)
  const mesh=new T.InstancedMesh(pair[1],suit(index),count)
  const palette=Array.from({length:count*strideBones},()=>new T.Matrix4())
  materials(mesh,palette)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(mesh)
  return {mesh,pair,palette}
}
// Sun shadows lose the narrow space below the sole at tactical zoom.
// Batch soft contact shadows for all boots in a squad in one draw.
const soleShade=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:`varying vec2 edge; varying float strength;
    void main(){
      edge=uv*2.-1.;
      strength=instanceColor.r;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`varying vec2 edge; varying float strength;
    void main(){
      gl_FragColor=vec4(.027,.021,.015,strength*(1.-smoothstep(.035,1.,dot(edge,edge))));
    }`
})
const solePlane=new T.PlaneGeometry(.38,.56).rotateX(-Math.PI/2)
function bootShadows(root,count){
  const mesh=new T.InstancedMesh(solePlane,soleShade,count*2)
  const heel=new T.Vector3(),toe=new T.Vector3(),matrix=new T.Matrix4(),color=new T.Color()
  const tilt=new T.Matrix4(),scale=new T.Vector3()
  mesh.frustumCulled=false
  mesh.setColorAt(0,color)
  root.add(mesh)
  return {
    reset(){mesh.count=0},
    place(rig,pose,instance){
      for(let side=0;side<2;side++){
        const ankle=rig.limbs[side][2]
        matrix.multiplyMatrices(instance,pose.matrices[6+5*side])
        heel.set(0,-.104,-.067).add(ankle).applyMatrix4(matrix)
        toe.set(0,-.104,.219).add(ankle).applyMatrix4(matrix)
        const size=toe.distanceTo(heel)/.286
        const height=v=>ground(root.position.x+v.x,root.position.z+v.z)-root.position.y
        const back=height(heel),front=height(toe)
        const a=1-T.MathUtils.smoothstep((heel.y-back)/size,0,.135)
        const b=1-T.MathUtils.smoothstep((toe.y-front)/size,0,.135)
        if(!a&&!b)continue
        const yaw=Math.atan2(toe.x-heel.x,toe.z-heel.z)
        const pitch=Math.atan2(back-front,.286*size)
        heel.y=back;toe.y=front
        heel.lerp(toe,b/(a+b));heel.y+=.013
        matrix.makeRotationY(yaw).multiply(tilt.makeRotationX(pitch))
        matrix.scale(scale.set(size,size,size*(.6+.4*Math.min(a,b)))).setPosition(heel)
        mesh.setMatrixAt(mesh.count,matrix)
        mesh.setColorAt(mesh.count++,color.setScalar(.54*Math.max(a,b)))
      }
    },
    finish(){
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  }
}
// Follow the bank and duckboards under the individual, even while
// the squad marker is still approaching or has already arrived.
function bankHeight(b,x,z){
  const line=lineFor(b)
  const side=(x-trenchX(b,z))*b.face,localZ=z-(line?.z??b.z)
  const d=Math.abs(side)-(line?mouthWidth(line,Math.sign(side)*b.face,localZ):0)
  const edge=line?mouthRise(line,localZ):1-T.MathUtils.smoothstep(Math.abs(localZ),14,15.5)
  const mound=side>0?2.4:1.48
  const inside=T.MathUtils.smoothstep(d,1.55,4.5)
  const tread=T.MathUtils.smoothstep((line?.end??15)-Math.abs(localZ),-.8,3)*.48
  return T.MathUtils.lerp(tread,mound*edge,inside)*(1-T.MathUtils.smoothstep(d,5.6,side>0?12:11.2))
}
export function squad(root,u){
  const leader=batch(root,u.team,1),troop=batch(root,u.team+2,u.men.length-1)
  const shade=bootShadows(root,u.men.length)
  const tmp=new T.Object3D()
  const men=u.men.map(p=>{
    const pose=animator(u.team+(p.slot?2:0))
    pose.helmet=new T.Vector3()
    helmets.set(p,pose.helmet)
    if(p.slot===1||p.slot===2){
      pose.pack=fieldPack(p.slot,u.team)
      root.add(pose.pack)
    }
    return pose
  })
  return (time,k,alpha=1)=>{
    const lag=1-alpha,displayTime=Math.max(0,time-lag/30)
    leader.mesh.count=troop.mesh.count=0
    shade.reset()
    for(const p of u.men){
      const pose=men[p.slot]
      if(pose.pack)pose.pack.visible=!!p.hp
      if(!p.hp)continue
      const {mesh,palette}=p.slot?troop:leader
      const row=mesh.count++
      mesh.material.userData.clock.setComponent(row,displayTime)
      mesh.material.userData.variation.setComponent(row,Math.sin(p.drift))
      const x=T.MathUtils.lerp(p.fromX??p.x,p.x,alpha),z=T.MathUtils.lerp(p.fromZ??p.z,p.z,alpha)
      const stride=(1+p.stride-lag*(p.strideStep||0))%1
      const bay=p.nearBay
      tmp.position.set(x-u.x,ground(x,z)-root.position.y+(u.garrison?1.18:bay?bankHeight(bay,x,z):0),z-u.z)
      tmp.scale.setScalar(soldierScale(p))
      const yaw=pose.update(displayTime,p,false,stride,x,z)
      tmp.rotation.set(0,yaw,0,'YXZ')
      if(bay&&p.prone){
        const dx=1.7*Math.sin(yaw),dz=1.7*Math.cos(yaw)
        const slope=bankHeight(bay,x-dx,z-dz)-bankHeight(bay,x+dx,z+dz)
        tmp.rotation.x=Math.atan2(slope,3.4)*T.MathUtils.smoothstep(displayTime-p.downAt,0,.48)
      }
      tmp.updateMatrix()
      const helmet=pose.helmet.copy(rigs[u.team+(p.slot?2:0)].neck)
      helmet.y+=.34
      helmet.applyMatrix4(pose.matrices[2]).applyMatrix4(tmp.matrix).add(root.position)
      if(p.throwing&&displayTime-p.throwing.start<=releaseTime+1e-6){
        const g=p.throwing
        g.hand??=new T.Vector3()
        g.hand.copy(pose.palm).applyMatrix4(tmp.matrix).add(root.position)
        g.handAt=displayTime
      }
      if(k>2)shade.place(rigs[u.team+(p.slot?2:0)],pose,tmp.matrix)
      mesh.setMatrixAt(row,tmp.matrix)
      for(let i=0;i<bones;i++)palette[row*strideBones+i]=pose.matrices[i]
      palette[row*strideBones+bones]=pose.hands[0]
      palette[row*strideBones+bones+1]=pose.hands[1]
      if(pose.pack){
        pose.pack.follow(tmp.matrix,pose.matrices[1],pose.packSwing)
      }
      if(time-p.struckAt<.25){
        const rest=rigs[u.team+(p.slot?2:0)]
        p.chest??=new T.Vector3()
        p.chest.copy(rest.spine).lerp(rest.neck,.45).applyMatrix4(pose.matrices[1]).applyMatrix4(tmp.matrix).add(root.position)
        p.chestAt=time
      }
      if(time-p.fired<.25){
        p.muzzle??=new T.Vector3()
        p.bore??=new T.Vector3()
        p.bore.copy(pose.bore).transformDirection(tmp.matrix)
        p.muzzle.copy(pose.muzzle).applyMatrix4(tmp.matrix).add(root.position)
      }
    }
    shade.finish()
    for(const {mesh,pair} of [leader,troop]){
      mesh.visible=mesh.count>0
      mesh.geometry=pair[k>8?0:1]
      mesh.instanceMatrix.needsUpdate=true
      mesh.computeBoundingSphere()
      mesh.boundingSphere.radius+=metre*1.7
    }
  }
}
