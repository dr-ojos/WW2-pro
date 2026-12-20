import * as T from 'three'
import {altitude,random,clamp} from './world.js'
import {metre} from './scale.js'

// Length of the hull (excluding the gun) and outside width of the tracks, in metres.
const hulls={
  sherman:[5.84,2.53],churchill:[7.44,3.25],t34:[6.1,2.95],
  panzer:[5.92,2.84],panther:[6.87,3.27],tiger:[6.32,3.55],
  stug:[5.38,2.91],cromwell:[6.35,2.87],is2:[6.77,3.07]
}
const cell=x=>Math.floor(x/40)
const key=(i,j)=>i+j*256

// Keep scenery in its original instanced batches. Only read back the matrices
// for a particular object once, when it is first hit.
export function obstacles(dust=()=>{}){
  const grid=new Map(),falling=[]
  let parts,maxRadius=0
  function prop(kind,x,z,width,depth,angle,build){
    const p={kind,x,z,w:width/2,d:depth/2,c:Math.cos(angle),s:Math.sin(angle),parts:[]}
    maxRadius=Math.max(maxRadius,Math.hypot(p.w,p.d))
    const i=key(cell(x),cell(z))
    if(!grid.has(i))grid.set(i,[])
    grid.get(i).push(p)
    parts=p.parts
    build?.()
    parts=null
    return p
  }
  function cable(a,b,build){
    const line={kind:'line',parts:[]}
    parts=line.parts
    build()
    parts=null
    for(const post of [a,b])if(post.anchors.length)(post.prop.lines??=[]).push(line)
  }
  function topple(p,c,s,time,source){
    if(p.down)return
    p.down=true
    if(p.tree)return p.tree(time,Math.atan2(c,s))
    for(const line of p.lines||[])topple(line,c,s,time,p)
    for(const part of p.parts){
      part.start=new T.Matrix4()
      part.mesh.getMatrixAt(part.i,part.start)
    }
    p.time=time
    if(p.kind==='line'){
      p.duration=.86
      for(const part of p.parts){
        const e=part.start.elements
        // The break travels from the struck support towards the next one.
        // Share the same fall time at adjoining ends of successive segments.
        part.ends=[-.5,.5].map(k=>{
          const x=e[12]+k*e[0],z=e[14]+k*e[2]
          return {floor:altitude(x,z)+.055,delay:Math.min(.25,Math.hypot(x-source.x,z-source.z)/280)}
        })
      }
    }else if(p.kind==='pole'||p.kind==='lamp'||p.kind==='sign'||p.kind==='gate'||p.kind==='marker'){
      p.duration=p.kind==='pole'?.68:.56
      p.speed=source.driveSpeed||0
      p.axis=new T.Vector3(s,0,-c)
      p.base=altitude(p.x,p.z)
      const length=p.kind==='pole'?23:16
      const rise=altitude(p.x+c*length,p.z+s*length)-p.base
      p.angle=Math.atan2(length,rise)+(p.lean||0)*c
    }else{
      const r=random(Math.floor(p.x*701+p.z*107))
      p.duration=.68
      for(const part of p.parts){
        const from=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3()
        part.start.decompose(from,rotation,scale)
        const push=1+r()*7,side=(r()-.5)*9
        const x=from.x+c*push-s*side,z=from.z+s*push+c*side
        const thin=Math.min(scale.x,scale.y,scale.z)
        // Planks land on their broad face. Split the courses of brickwork
        // and flatten bulky soft objects under the tracks.
        const end=scale.clone(),axis=thin===scale.y?'y':thin===scale.z?'z':'x'
        end[axis]=Math.min(.48,thin)
        if(p.kind==='wall'){
          end.x*=.31+r()*.69
          end.z*=.53+r()*.47
          end.y*=.48+r()*.52
        }
        const turn=new T.Quaternion().setFromEuler(new T.Euler(
          (axis==='z'?Math.PI/2:0)+(r()-.5)*.26,
          -Math.atan2(p.s,p.c)+(r()-.5)*2.6,
          (axis==='x'?Math.PI/2:0)+(r()-.5)*.14,'YXZ'))
        const to=new T.Vector3(x,altitude(x,z)+end[axis]*.39+r()*.13,z)
        Object.assign(part,{from,to,rotation,turn,scale,end,arc:.35+r()*1.58,duration:.41+r()*.27})
      }
    }
    falling.push(p)
  }
  // Dismantle light obstacles inside the cut once, when the work finishes.
  // Use the same parts as track impacts, leaving neighbouring spans intact.
  function clearTrench(line){
    const removable=['cart','fence','bench','sacks','wall','lamp','sign']
    for(const list of grid.values())for(const p of list){
      if(p.down||!removable.includes(p.kind))continue
      const reach=Math.abs(p.s)*p.w+Math.abs(p.c)*p.d
      const start=Math.max(line.start,p.z-reach),stop=Math.min(line.stop,p.z+reach)
      if(start>stop)continue
      // Sweep short rectangles along the curve, also testing the prop axes.
      const n=Math.max(1,Math.ceil(stop-start))
      for(let i=0;i<n;i++){
        const z=start+(stop-start)*(i+.5)/n,dx=p.x-line.xAt(z),dz=p.z-z
        if(Math.abs(dx)>5.1+Math.abs(p.c)*p.w+Math.abs(p.s)*p.d||
          Math.abs(dx*p.c+dz*p.s)>p.w+5.1*Math.abs(p.c)+.5*Math.abs(p.s)||
          Math.abs(dz*p.c-dx*p.s)>p.d+5.1*Math.abs(p.s)+.5*Math.abs(p.c))continue
        p.down=true
        for(const part of p.parts){
          part.mesh.setMatrixAt(part.i,matrix.makeTranslation(0,-100,0))
          part.mesh.instanceMatrix.needsUpdate=true
        }
        p.parts.length=0
        break
      }
    }
  }
  function step(u,distance,time,sound){
    if(!(distance>0)||!hulls[u.kind])return
    const [length,width]=hulls[u.kind],c=Math.cos(u.yaw),s=Math.sin(u.yaw)
    // Sweep the entire step. Test both sets of rectangle axes, so a long
    // fence can be hit at either end without touching a parallel neighbour.
    const a=(metre*length+distance)/2,b=metre*width/2
    const x=u.x-c*distance/2,z=u.z-s*distance/2
    const reach=a+b+maxRadius
    for(let i=cell(x-reach);i<=cell(x+reach);i++)for(let j=cell(z-reach);j<=cell(z+reach);j++){
      const list=grid.get(key(i,j))
      if(!list)continue
      for(const p of list){
        if(p.down)continue
        const dx=p.x-x,dz=p.z-z,m=Math.abs(c*p.c+s*p.s),n=Math.abs(c*p.s-s*p.c)
        if(Math.abs(dx*c+dz*s)>a+m*p.w+n*p.d||Math.abs(dz*c-dx*s)>b+n*p.w+m*p.d||
           Math.abs(dx*p.c+dz*p.s)>p.w+m*a+n*b||Math.abs(dz*p.c-dx*p.s)>p.d+n*a+m*b)continue
        if(topple(p,c,s,time,u)===false||!u.visible)continue
        if(!p.tree)dust(p)
        sound?.('crush',p,u.driveSpeed||0)
      }
    }
  }
  const pivot=new T.Matrix4(),matrix=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),size=new T.Vector3()
  function wireHeight(end,y,elapsed){
    const t=clamp((elapsed-end.delay)/.61,0,1)
    return y+(end.floor-y)*t*t
  }
  function update(time){
    for(let k=falling.length-1;k>=0;k--){
      const p=falling[k],elapsed=time-p.time,t=clamp(elapsed/p.duration,0,1)
      if(p.axis){
        // The bow pushes at track height before gravity takes over.
        const shove=Math.atan(Math.max(0,elapsed)*p.speed/1.8)*2/Math.PI
        const f=t<.8?shove+(1-shove)*(t/.8)**2:1-3*(t-.8)*(1-t)
        pivot.makeRotationAxis(p.axis,p.angle*f)
        pos.set(-p.x,-p.base,-p.z).applyMatrix4(pivot)
        pivot.setPosition(pos.x+p.x,pos.y+p.base+.32*f,pos.z+p.z)
      }
      for(const part of p.parts){
        if(p.axis)matrix.multiplyMatrices(pivot,part.start)
        else if(p.kind==='line'){
          const e=matrix.copy(part.start).elements
          const a=wireHeight(part.ends[0],e[13]-e[1]/2,elapsed)
          const b=wireHeight(part.ends[1],e[13]+e[1]/2,elapsed)
          e[1]=b-a
          e[13]=(a+b)/2
        }else{
          const f=clamp(elapsed/part.duration,0,1)
          pos.lerpVectors(part.from,part.to,f)
          pos.y+=4*f*(1-f)*part.arc
          q.slerpQuaternions(part.rotation,part.turn,f)
          size.lerpVectors(part.scale,part.end,f)
          matrix.compose(pos,q,size)
        }
        part.mesh.setMatrixAt(part.i,matrix)
        part.mesh.instanceMatrix.needsUpdate=true
      }
      if(t===1){p.parts.length=0;falling.splice(k,1)}
    }
  }
  return {prop,cable,step,update,clearTrench,get parts(){return parts}}
}
