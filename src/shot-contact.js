import * as T from 'three'
import {random,clamp,surface} from './world.js'
import {shore} from './stalingrad-map.js'

// The render roots are replaced when a facade opens or collapses. Keep
// Three objects out of the simulation and resolve only at first display.
export const surfaces=new WeakMap()
const ray=new T.Raycaster(),matrix=new T.Matrix4(),normalMatrix=new T.Matrix3()
const V=(...a)=>new T.Vector3(...a)

function intersect(subject,kind){
  const root=surfaces.get(subject)
  if(!root?.visible)return
  root.updateWorldMatrix(true,true)
  const hits=[]
  root.traverseVisible(m=>{
    if(m.isMesh&&m.name!=='track-shadow')m.raycast(ray,hits)
  })
  if(!hits.length)return
  const {object,instanceId,point,face,distance}=hits.reduce((a,b)=>a.distance<b.distance?a:b)
  if(instanceId!==undefined){
    object.getMatrixAt(instanceId,matrix)
    matrix.premultiply(object.matrixWorld)
  }else matrix.copy(object.matrixWorld)
  const normal=face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(matrix))
  if(normal.dot(ray.ray.direction)>0)normal.negate()
  ray.far=distance
  return {point,normal,kind,subject,root}
}

const material=p=>p.tank||['pak','zis3','qf25','m2a1','wire'].includes(p.kind)?'metal':
  p.kind==='depot'?'wood':p.kind==='hospital'||p.kind==='barracks'?'cloth':'wall'

export function directHit(target,tip,end,jitter){
  ray.near=.08
  // Find the facing plate, gun shield, crate or parapet instead of
  // putting a flash inside an opaque vehicle or fortification.
  end.y+=(target.kind==='wire'?1.9:target.tank?2.6:2.2)+jitter*.85
  ray.far=tip.distanceTo(end)+16
  // Narrow gun carriages can leave a gap at the first elevation.
  for(const offset of [0,-1.15,1.05]){
    ray.set(tip,end.clone().add(V(0,offset,0)).sub(tip).normalize())
    const hit=intersect(target,material(target))
    if(hit)return hit
  }
}

export function contact(e,tip,game,height){
  const {tx,tz,target}=e,r=random(e.seed)
  const end=V(tx,surface(tx,tz),tz)
  const direction=V(tx-tip.x,0,tz-tip.z).normalize()
  if(e.hit&&target.unit){
    if(target.chestAt===game.time)end.copy(target.chest)
    else end.y+=(e.low?.7:target.duck?2:3.1)+(e.station?1.18:0)
    return {kind:'body',point:end,normal:direction.negate()}
  }
  if(e.hit){
    const hit=directHit(target,tip,end,r())
    if(hit)return hit
  }
  // Only missed rounds scatter. Sample the actual cratered ground and
  // stop at the first solid face along the segment, including window jambs.
  const side=(r()<.5?-1:1)*(1.35+r()*4.3)
  const distance=Math.hypot(tx-tip.x,tz-tip.z)
  const past=e.station?22+r()*22:r()<.47?-Math.min(distance*.34,2+r()*10):3+r()**2*48
  end.addScaledVector(direction,past)
  end.x+=direction.z*side;end.z-=direction.x*side
  const level=(x,z)=>x>shore(z)?.1:height(x,z)
  end.y=level(end.x,end.z)
  const length=tip.distanceTo(end)
  ray.set(tip,end.clone().sub(tip).normalize())
  const p=V()
  let lo=0,hi=length
  for(let d=2;d<length;d+=2){
    ray.ray.at(d,p)
    if(p.y<=level(p.x,p.z)){hi=d;break}
    lo=d
  }
  for(let j=0;j<7;j++){
    const d=(lo+hi)/2
    ray.ray.at(d,p)
    if(p.y<=level(p.x,p.z))hi=d
    else lo=d
  }
  ray.near=.08
  ray.far=hi
  let hit
  function check(b,radius,kind){
    const dx=b.x-tip.x,dz=b.z-tip.z,v=ray.ray.direction
    const d=clamp((dx*v.x+dz*v.z)/(v.x*v.x+v.z*v.z||1),0,ray.far)
    if((dx-v.x*d)**2+(dz-v.z*d)**2>radius*radius)return
    hit=intersect(b,kind)??hit
    return true
  }
  const minX=Math.min(tip.x,end.x),maxX=Math.max(tip.x,end.x)
  const minZ=Math.min(tip.z,end.z),maxZ=Math.max(tip.z,end.z)
  for(const b of game.blocks){
    if(b===e.from||b.x+b.width*.5+6<minX||b.x-b.width*.5-6>maxX||
      b.z+b.depth*.5+6<minZ||b.z-b.depth*.5-6>maxZ)continue
    check(b,Math.hypot(b.w,b.h)*.5+6,'wall')
  }
  for(const b of game.posts)if(b.hp&&b!==e.shooter)check(b,23,material(b))
  // Adjacent firing positions share one mesh. Only cast once per line.
  let tested
  for(const b of game.bays){
    const root=surfaces.get(b)
    if(!root||tested?.has(root))continue
    if(check(b,26,'sand'))(tested??=new Set()).add(root)
  }
  if(hit)return hit
  ray.ray.at(hi,end)
  const {x,z}=end
  end.y=level(x,z)
  const normal=V(level(x-.5,z)-level(x+.5,z),1,level(x,z-.5)-level(x,z+.5)).normalize()
  return {point:end,normal,kind:x>shore(z)?'water':'ground'}
}
