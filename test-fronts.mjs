import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {Scene,Vector3} from 'three'
import {daylight} from './src/daylight.js'
import {frame} from './src/camera.js'
import {front} from './src/theaters.js'
import {altitude,houses,sites,route,walkable,dry,sight,cover} from './src/world.js'
import {shore,labels,worldPoint} from './src/stalingrad-map.js'
assert.equal(front.id,'stalingrado')
assert.equal(front.year,1942)
assert.deepEqual(sites.map(s=>s.name),['9 de Enero','Estación','Caídos'])
assert.deepEqual(new Set(houses.map(b=>b.kind)),new Set(Object.keys(labels)))
for(let z=-1195;z<1200;z+=10){
  const bank=shore(z)
  assert(!walkable({x:bank+12,z}))
  const exit=dry({x:1790,z})
  assert(walkable(exit)&&exit.x<bank)
}
for(const b of houses){
  assert(!walkable(b))
  assert(!sight({x:b.x-b.w,z:b.z},{x:b.x+b.w,z:b.z}))
}
assert(houses.some(b=>cover({x:b.x+b.w/2+12,z:b.z})))
for(const b of sites){
  assert(walkable(b))
  for(const x of [-1450,1240]){
    const path=route({x,z:b.z},b)
    assert(path.length&&path.every(walkable))
  }
}
// Flat blocks, with shallow impact recesses and the slope to the river.
let flat=0,count=0
const camera=frame({x:0,z:0},330,1440,900)
for(let z=-1170;z<1200;z+=30)for(let x=-1770;x<1800;x+=30){
  if(x>shore(z))continue
  const h=altitude(x,z),east=altitude(x+6,z),south=altitude(x,z+6)
  const slope=Math.hypot(h-east,h-south)/6
  if(x<shore(z)-60){
    assert(h<=7.00001&&h>=5.95)
    if(slope<.001)flat++
    count++
  }
  assert(Math.abs(altitude(x+2,z+2)-(h+east+south)/3)<1e-5)
  const q=camera.project({x,z}),picked=camera.ground(q.x,q.y)
  assert(Math.hypot(picked.x-x,picked.z-z)<.01)
}
assert(flat>count*.93)
for(const building of houses)for(const dx of [-.45,.45])for(const dz of [-.45,.45]){
  const {x,z,w,h}=building,p=worldPoint(building,w*dx,h*dz)
  assert(Math.abs(altitude(p.x,p.z)-altitude(x,z))<1)
}
const scene=new Scene(),light=daylight(scene),{sun}=light
light.apply({light:'#fff2de',power:3,ambient:1.4})
for(const span of [46,330,1800]){
  const center={x:-305,z:2}
  const layout=frame(center,span,1440,900)
  function projectShadow(){
    light.update(center,layout)
    scene.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    return new Vector3(-305,0,2).applyMatrix4(sun.shadow.matrix).multiplyScalar(sun.shadow.mapSize.x)
  }
  const before=projectShadow()
  for(const x of [0,1440])for(const y of [0,900]){
    const p=layout.ground(x,y)
    assert(sun.shadow.getFrustum().containsPoint(new Vector3(p.x,altitude(p.x,p.z),p.z)))
  }
  // Panning by a fraction of a world unit must move the shadow map by
  // whole texels, even when the focus rises on a slope.
  center.x+=.47;center.z+=.31
  layout.elevation=altitude(center.x,center.z)
  const delta=projectShadow().sub(before)
  for(const v of [delta.x,delta.y])assert(Math.abs(v-Math.round(v))<1e-6)
}
const g=battle()
g.bases.forEach((b,i)=>g.order(g.units.filter(u=>!u.team&&u.group===i),b))
for(let j=0;j<300*30&&!g.result;j++)g.step(1/30)
console.log(front.name,g.result,g.time.toFixed(1))
assert.equal(g.result,'Victoria')
