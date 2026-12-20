import assert from 'node:assert/strict'
import {architecture} from './src/quarters.js'
import {winter} from './src/theaters.js'
import {altitude,ruins,houses,walkable,sites,road,dist,craters} from './src/world.js'
import {railways,rails,shore,streets,worldPoint,segments,monuments,plazas,wallDistance,buildingEnvelope,gap} from './src/stalingrad-map.js'
import {frame} from './src/camera.js'
import * as T from 'three'
import {streetFallout} from './src/fallen-masonry.js'
import {burntTrees,spills,runout,onFan} from './src/street-collapse.js'
import {brokenStone} from './src/masonry.js'
for(const legacy of ['normandia','ardenas','este','africa']){
  globalThis.location={search:'?frente='+legacy}
  const {front}=await import('./src/theaters.js?test='+legacy)
  assert.equal(front.id,'stalingrado')
}
for(const [i,kind] of ['flats','station','soviet'].entries()){
  const building=houses.find(b=>b.kind===kind&&dist(b,sites[i])<200)
  assert(building&&building.stage===0)
  assert(building.z<sites[i].z)
}
assert(houses.length>450)
assert(winter)
const designs=houses.filter(b=>!b.stage).map(architecture)
for(const style of ['gable','hip','attic','gallery','rotunda','merchant','turret','stair','bay','lantern','parapet'])assert(designs.includes(style),style)
for(const kind of ['lorry','tank','car','tip'])assert(ruins.some(b=>b.kind===kind))
for(const [i,b] of ruins.entries()){
  if(b.kind!=='tip')assert(!walkable(b),'Walkable wreck '+i)
  for(const o of houses)assert(separated(b,o)||separated(o,b),'Remains inside building '+o.id)
  for(const l of rails)assert(gap(b.x,b.z,l)>12,'Remains on railway '+i)
}
const paths=streets.flatMap((s,i)=>segments(s.points).map(l=>({...l,i,r:s.width/2})))
const connections=streets.map(()=>new Set())
for(const l of paths){
  for(const pos of [0,l.length]){
    const x=l.x+l.dx*pos,z=l.z+l.dz*pos
    if(Math.abs(x)===1800||Math.abs(z)===1200)continue
    assert(paths.some(m=>m!==l&&gap(x,z,m)+m.r<1e-6),'Dangling endpoint '+l.i)
  }
  for(const m of paths){
    if(m.i===l.i)continue
    const det=l.dx*m.dz-l.dz*m.dx,dx=m.x-l.x,dz=m.z-l.z
    const t=(dx*m.dz-dz*m.dx)/det,u=(dx*l.dz-dz*l.dx)/det
    if(t>=0&&t<=l.length&&u>=0&&u<=m.length){
      assert(Math.abs(det)>.99999,'Skew street junction '+l.i+' / '+m.i)
      connections[l.i].add(m.i)
    }
  }
}
const network=new Set([0])
for(const i of network)for(const j of connections[i])network.add(j)
assert.equal(network.size,streets.length)
for(const b of houses)assert(Math.abs(Math.sin(4*b.angle))<1e-6)
const envelopes=houses.map(b=>buildingEnvelope(b))
for(const l of [...paths,...rails]){
  const lane={x:l.x+l.dx*l.length/2,z:l.z+l.dz*l.length/2,c:l.dx,s:l.dz,w:l.length,h:2*l.r}
  for(const [i,b] of envelopes.entries()){
    assert(separated(lane,b)||separated(b,lane),'Building over roadway or tracks '+i)
  }
}
for(const [i,a] of envelopes.entries())for(let j=0;j<i;j++){
  const b=envelopes[j]
  assert(separated(a,b)||separated(b,a),'Facade collision '+i+' / '+j)
}
assert(streets.some(s=>s.width<13)&&streets.some(s=>s.width>30))
assert(houses.some(b=>b.kind==='post')&&houses.some(b=>b.kind==='store'))
for(const m of monuments){
  assert(!walkable(m)&&plazas.some(p=>dist(p,m)<150))
  assert(houses.every(b=>wallDistance(b,m.x,m.z)>m.r))
}
function separated(a,b){
  const projected=b.w*Math.abs(b.c*a.c+b.s*a.s)+b.h*Math.abs(b.s*a.c-b.c*a.s)
  return Math.abs((a.x-b.x)*a.c+(a.z-b.z)*a.s)>(a.w+projected)/2||
    Math.abs((a.z-b.z)*a.c-(a.x-b.x)*a.s)>(a.h+b.h*Math.abs(b.c*a.c+b.s*a.s)+b.w*Math.abs(b.s*a.c-b.c*a.s))/2
}
for(const [i,b] of houses.entries()){
  assert(b.x+b.width/2<shore(b.z))
  for(const other of houses.slice(0,i))assert(separated(b,other)||separated(other,b),i+' intersects '+other.id)
  for(const x of [-1,1])for(const z of [-1,1]){
    const pt=worldPoint(b,b.w*x/2,b.h*z/2)
    assert(Math.abs(altitude(pt.x,pt.z)-altitude(b.x,b.z))<.01,'foundation '+i)
  }
}
for(const points of [...railways,...streets.map(s=>s.points)]){
  for(const l of segments(points))for(let i=1;i<l.length;i+=10)assert(road(l.x+l.dx*i,l.z+l.dz*i))
}
for(const hole of craters)assert(!road(hole.x,hole.z))
const camera=frame({x:-305,z:2},330,1520,960)
for(let z=-1200;z<=1200;z+=17){
  assert(altitude(shore(z)+10,z)===0)
  for(let x=-1800;x<=1800;x+=19){
    const p={x,z},height=altitude(x,z)
    assert(height>=0&&height<=7)
    const screen=camera.project(p)
    assert(dist(p,camera.ground(screen.x,screen.y))<.01)
  }
}
console.log('Stalingrado · accesos, manzanas, vías, cráteres, orilla y cámara verificados')

// Both the initial damage and subsequent collapses use the same projection.
assert(spills.length>400&&burntTrees.length>90)
for(const f of spills){
  const b=houses[f.id],d=runout(f,b.stage),p=onFan(f,d,0)
  assert(b.stage&&!(b.shared&1<<f.side))
  assert(d>f.kerb&&d<f.kerb+f.r-3)
  assert(road(p.x,p.z)&&rails.every(l=>gap(p.x,p.z,l)>0))
}
const scene=new T.Scene()
let pieces=0
const fallout=streetFallout(scene,(x,y,z,w,h,d)=>{
  assert(Number.isFinite(x+y+z)&&w>0&&h>0&&d>0)
  pieces++
},[],new T.BoxGeometry(),brokenStone(3.67),new T.MeshStandardMaterial())
const bravo=houses[7]
fallout.fall({...bravo,eave:34,stage:2},3)
assert(scene.children.length>0)
fallout.update(3.1)
const airborne=scene.children.map(m=>m.instanceMatrix.array.slice())
fallout.update(5)
let landed=0,street=0
for(const [i,mesh] of scene.children.entries()){
  const a=mesh.instanceMatrix.array
  assert(mesh.frustumCulled&&a.every(Number.isFinite))
  for(let j=0;j<a.length;j+=16){
    const x=a[j+12],y=a[j+13],z=a[j+14]
    if(y<airborne[i][j+13]&&y>=altitude(x,z))landed++
    if(road(x,z))street++
  }
}
assert(landed>100&&street>15)
const versions=scene.children.map(m=>m.instanceMatrix.version)
fallout.update(10)
assert.deepEqual(scene.children.map(m=>m.instanceMatrix.version),versions)
console.log(spills.length,'derrumbes hacia la calle,',pieces,'fragmentos iniciales y',landed,'piezas asentadas tras el impacto')
