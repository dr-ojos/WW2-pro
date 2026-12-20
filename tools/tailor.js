// Offline tailoring. Work on the baked rest pose, never on an animated frame.
// All distances here and in the material's projection are in metres.
import {Vector3,Ray,BufferGeometry,Float32BufferAttribute,DoubleSide,MathUtils,Line3,TubeGeometry,CatmullRomCurve3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
const V=(...args)=>new Vector3(...args)
const {smoothstep:ss,clamp}=MathUtils
const {abs,sin,cos,exp}=Math
function surface(part,name){
  if(part==='head')return 3
  if(part==='eye')return 4
  if(part.startsWith('hand'))return 5
  if(name.includes('helmet-paint'))return 7
  if(/boot|sole/.test(name))return 8
  if(/leather|phenolic|mp40-sling/.test(name))return 9
  if(/shoulder-straps/.test(part)&&name.includes('web'))return 15
  if(/canvas|web|legging|felt|zeltbahn/.test(name))return 10
  if(/walnut|handguard|wood/.test(name))return 11
  if(part==='trousers')return 2
  if(/cotton|wool/.test(name))return part==='tunic'||part==='hem'?1:12
  if(/piping|litzen|lace/.test(name))return 13
  return 6
}
function geometry(vertices,indices,filter){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(vertices.flatMap(v=>v.slice(0,3)),3))
  const ix=filter?[]:indices
  if(filter)for(let i=0;i<indices.length;i+=3){
    if(filter(vertices[indices[i]]))ix.push(indices[i],indices[i+1],indices[i+2])
  }
  g.setIndex(ix)
  return g
}
const tree=g=>new MeshBVH(g,{indirect:true})
const ray=new Ray()
function fitWebbing(vertices,indices){
  const torso=tree(geometry(vertices,indices,v=>v[11]==='tunic'&&abs(v[0]+.016)<.18))
  for(const v of vertices){
    const [x,y,z]=v,part=v[11]
    const harness=/shoulder-straps|y-strap/.test(part)
    const flap=/placket|pocket-chest|pocket-button-chest|front-button|collar/.test(part)
    if(!harness&&!flap&&!(part===''&&y>1.08&&y<1.46&&abs(x)<.16))continue
    if(z<.06&&y<1.45)continue
    const pitch=harness?ss(y,1.41,1.52)*1.45:0
    ray.direction.set(0,-sin(pitch),-cos(pitch))
    ray.origin.set(x,y,z).addScaledVector(ray.direction,-.085)
    const hit=torso.raycastFirst(ray,DoubleSide,0,.125)
    if(!hit)continue
    const gap=harness||!flap?.012:part.includes('button')?.009:.004
    const dz=clamp(.085+gap-hit.distance,0,.052)
    v[1]+=dz*sin(pitch);v[2]+=dz*cos(pitch)
  }
}
// The mesh follows the existing M1 shell, including its asymmetric brim.
// Project two interwoven families of cords radially onto its outside.
function net(vertices,indices,skins){
  const shell=tree(geometry(vertices,indices,v=>v[10]===7))
  const center=V(-.010,1.672,.162),up=V(.012,.957,.291),front=V(-.004,-.291,.957)
  const radius=.202,step=.025
  for(let axis=0;axis<2;axis++)for(let row=-8;row<=8;row++){
    const points=[],u=step*row,end=Math.sqrt(radius*radius-u*u)
    const n=Math.ceil(2*end/.009)
    for(let t=0;t<=n;t++){
      const v=(2*t/n-1)*end,a=axis?v:u,b=axis?u:v,r=Math.hypot(a,b)||1e-8
      const phi=r/.116
      const d=up.clone().multiplyScalar(cos(phi)).addScaledVector(front,sin(phi)*b/r)
      d.x+=sin(phi)*a/r
      ray.origin.copy(center).addScaledVector(d,.25)
      ray.direction.copy(d).negate()
      const hit=shell.raycastFirst(ray,DoubleSide,0,.23)
      if(hit)points.push(hit.point.addScaledVector(d,.00155+.00065*cos(Math.PI*(row+axis+v/step))))
    }
    if(points.length<3)continue
    const tube=new TubeGeometry(new CatmullRomCurve3(points),points.length,.00132,5,false)
    const start=vertices.length
    const {position,normal}=tube.attributes
    for(let j=0;j<position.count;j++){
      vertices.push([position.getX(j),position.getY(j),position.getZ(j),normal.getX(j),normal.getY(j),normal.getZ(j),.355,.321,.218,1,14,'net','cord',0])
      skins.push(34,0)
    }
    for(const index of tube.index.array)indices.push(start+index)
  }
}
function sculpt(vertices,b,index){
  const arms=[b.l,b.r].map(a=>[new Line3(V(...a[3]),V(...a[4])),new Line3(V(...a[4]),V(...a[5]))])
  const p=V(),q=V()
  for(const v of vertices){
    const [x,y,z,nx,ny,nz]=v
    const type=v[10]=surface(v[11],v[12])
    const side=x>-.017?0:1
    if(index===0&&v[11]==='gear:firstaid')v[0]-=.049
    if(index===1&&v[11]==='gear:canteen')v[0]+=.087
    if(index===1&&v[11].startsWith('pouch-')){
      v[0]-=(side?-1:1)*.067*(1-ss(y,.765,1.054))
      v[2]+=.018*(1-ss(y,.775,1.016))
    }
    if(v[11].startsWith('legging')){
      const [ankle,knee]=[b[side?'r':'l'][2],b[side?'r':'l'][1]]
      const t=clamp((y-ankle[1])/(knee[1]-ankle[1]),0,1)
      const cx=ankle[0]+(knee[0]-ankle[0])*t,cz=ankle[2]+(knee[2]-ankle[2])*t
      const fold=.041*sin(138*y+16*x+sin(25*z))+.023*sin(61*y+25*z)
      v[0]+=(x-cx)*fold
      v[2]+=(z-cz)*(fold-.19*ss(z-cz,.03,.1))
    }
    const dx=x+.017
    let amount=0
    if(type===1){
      p.set(x,y,z)
      const [upper,lower]=arms[side],elbow=upper.end.distanceTo(p)
      const distance=Math.min(upper.closestPointToPoint(p,true,q).distanceTo(p),lower.closestPointToPoint(p,true,q).distanceTo(p))
      const arm=(1-ss(distance,.084,.124))*ss(abs(dx)+Math.max(0,z-.18),.115,.205)
      const bend=1-ss(elbow,.09,.23)
      const tuck=1-ss(abs(y-1.068),.015,.181)
      const seam=sin(18*x+11*z+7*y)+.54*sin(33*z+19*y)
      amount=arm*(.005+(.004+.007*bend)*sin(98*elbow+1.8*seam)+.003*sin(42*y-49*z+seam))+
        (1-arm)*(.004*sin(63*y+seam*2+19*x)+tuck*(.009*sin(89*y+seam*1.7)+.004*sin(106*x+24*y))-.009*ss(y,1.15,1.28)*(1-ss(y,1.41,1.53)))
    }else if(type===2){
      const knee=1-ss(abs(y-.5),.025,.155),cuff=1-ss(abs(y-.313),.02,.126)
      const wave=sin(25*z+17*x)+.62*sin(39*x-13*y)
      amount=ss(y,.22,.29)*(1-ss(y,.72,.89))*(.011+.012*cuff+(.003+.006*knee+.005*cuff)*sin(95*y+2.1*wave)+.005*sin(40*y+13*z-17*x))
    }else if(type===3||type===4){
      const X=x+.01064,Y=(y-1.60555)*.957+(z-.14586)*.291,Z=(z-.14586)*.957-(y-1.60555)*.291
      const mask=ss(Z,.032,.064),eye=exp(-(((abs(X)-.032)/.023)**2+((Y-.0155)/.016)**2))*mask
      const jaw=ss(-Y,.026,.08)*(1-ss(-Y,.1,.135))
      const mouth=exp(-(((Y+.055)/.015)**2+(X/.034)**2))*mask
      v[0]+=X*(jaw*[.098,.014,.054,.008][index]+mouth*.35+[.028,-.037,-.025,.033][index])
      const dy=-(Y-.0155)*eye*.209
      v[1]+=dy*.957
      v[2]+=.291*dy+.003*jaw*mask+.0025*mouth-.001*eye
    }else if(v[11].includes('helmet')){
      const h=(y-1.665)*.957+(z-.16)*.291
      const dy=(index%2?.001:.006)-.14*Math.max(0,h)+(type===9&&index%2?.028*(1-ss(h,.004,.068)):0)
      v[1]+=dy*.957;v[2]+=dy*.291
      if(type===9&&index%2){
        // Tuck the inner leather fingers inside the shell, including at the brow.
        v[0]-=(x+.01)*.083
        v[2]-=(z-.16)*.147
      }
    }
    v[0]+=nx*amount;v[1]+=ny*amount;v[2]+=nz*amount
  }
}
// Relax the nose bridge and alar crease without changing the lids, lips or jaw.
function soften(vertices,indices){
  const adjacent=new Map()
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const id=indices[i+j],v=vertices[id]
    if(v[10]!==3||abs(v[0]+.0106)>.025||v[2]<.213||v[1]<1.531||v[1]>1.602)continue
    if(!adjacent.has(id))adjacent.set(id,[])
    adjacent.get(id).push(indices[i+(j+1)%3],indices[i+(j+2)%3])
  }
  for(let pass=0;pass<7;pass++){
    const targets=[]
    for(const [id,list] of adjacent){
      const v=vertices[id],target=V()
      for(const n of list)target.add(V().fromArray(vertices[n]))
      const k=.63*(1-ss(abs(v[0]+.0106),.013,.025))*ss(v[1],1.531,1.544)
      targets.push([v,V().fromArray(v).lerp(target.divideScalar(list.length),k)])
    }
    for(const [v,target] of targets)target.toArray(v)
  }
}
// Raised metal slides follow the original US webbing in the bind pose.
function slides(vertices,indices,skins){
  const harness=tree(geometry(vertices,indices,v=>v[10]===15))
  for(const side of [-1,1]){
    const x0=side===1?.053:-.085,y0=1.252
    const anchor=(x,y)=>{
      ray.origin.set(x0+x,y0+y,.32);ray.direction.set(0,0,-1)
      const hit=harness.raycastFirst(ray,DoubleSide,0,.22)
      return hit?.point
    }
    const mid=anchor(0,0)
    if(!mid)continue
    const rise=((anchor(0,.01)?.z??mid.z)-(anchor(0,-.01)?.z??mid.z))/.02
    const angle=((anchor(.009,0)?.z??mid.z)-(anchor(-.009,0)?.z??mid.z))/.018
    const pt=(x,y)=>V(x0+x,y0+y,mid.z+.002+angle*x+rise*y)
    for(const loop of [true,false]){
      const points=loop?[pt(-.019,-.01),pt(.019,-.01),pt(.021,-.008),pt(.021,.008),pt(.019,.01),pt(-.019,.01),pt(-.021,.008),pt(-.021,-.008)]:[pt(-.021,0),pt(.021,0)]
      const tube=new TubeGeometry(new CatmullRomCurve3(points,loop),loop?32:3,.0018,6,loop)
      const {position,normal}=tube.attributes,start=vertices.length
      for(let j=0;j<position.count;j++){
        vertices.push([position.getX(j),position.getY(j),position.getZ(j),normal.getX(j),normal.getY(j),normal.getZ(j),.29,.25,.184,1,6,'slide','metal',.44])
        skins.push(17,0)
      }
      for(const index of tube.index.array)indices.push(start+index)
    }
  }
}
function shade(vertices,indices){
  const g=geometry(vertices,indices),bvh=tree(g)
  g.computeVertexNormals()
  const n=V(),u=V(),w=V(),smoothed=V(),normal=g.attributes.normal
  const samples=12,ao=new Float32Array(vertices.length)
  for(const [i,v] of vertices.entries()){
    n.fromArray(v,3).normalize()
    if(v[10]===1||v[10]===2||v[10]===3||/y-strap|shoulder-straps|placket/.test(v[11])){
      smoothed.fromBufferAttribute(normal,i)
      if(n.dot(smoothed)>.1)n.lerp(smoothed,.78).normalize().toArray(v,3)
    }
    u.set(0,abs(n.y)<.9?1:0,abs(n.y)<.9?0:1).cross(n).normalize()
    w.crossVectors(n,u)
    ray.origin.fromArray(v).addScaledVector(n,.001)
    let sum=0
    for(let k=0;k<samples;k++){
      const r=Math.sqrt((k+.5)/samples),a=k*2.399963+i*1.791
      ray.direction.copy(n).multiplyScalar(Math.sqrt(1-r*r)).addScaledVector(u,r*cos(a)).addScaledVector(w,r*sin(a))
      const hit=bvh.raycastFirst(ray,DoubleSide,.00045,.105)
      if(hit)sum+=1-ss(hit.distance,0,.105)
    }
    ao[i]=1-.84*sum/samples
  }
  // One ring of smoothing keeps the contacts without noisy flat areas.
  const sums=new Float32Array(vertices.length),counts=new Uint32Array(vertices.length)
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const a=indices[i+j]
    sums[a]+=ao[indices[i+(j+1)%3]]+ao[indices[i+(j+2)%3]]
    counts[a]+=2
  }
  for(const [i,v] of vertices.entries()){
    v[9]=.4*ao[i]+.6*sums[i]/counts[i]
    v[10]+=16*Math.round(clamp(v[13],0,1)*15)
  }
}
export function tailor(vertices,indices,skins,start,joints,index,close){
  sculpt(vertices,joints,index)
  soften(vertices,indices)
  fitWebbing(vertices,indices)
  if(close&&index%2===0)slides(vertices,indices,skins)
  if(close&&index%2===0)net(vertices,indices,skins)
  for(const v of vertices)if(v.slice(0,3).some(x=>!Number.isFinite(x)||Math.abs(x)>2))throw Error(JSON.stringify(v))
  shade(vertices,indices)
  if(skins.length!==start+2*vertices.length)throw Error('Desfase del esqueleto')
}
