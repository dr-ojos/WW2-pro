import assert from 'node:assert/strict'
import {bocage,altitude,onBridge,surface,walkable,route,river,houses,bend,sites,road,dist,cover} from './src/world.js'
import {frame} from './src/camera.js'

assert.equal(new Set(bocage.fields.map(f=>f.crop)).size,5)
assert.equal(new Set(bocage.roads.slice(0,3).map(p=>p.width)).size,3)
for(const path of bocage.roads){
  for(const end of [0,1]){
    const [x,z]=end?path.points.at(-1):path.points[0]
    if(Math.abs(x)>=1800||Math.abs(z)>=1200||(!end&&path.kind==='drive'))continue
    assert(path.ends[end]>0,`Camino sin enlazar en ${x}, ${z}`)
    assert(bocage.turns.some(t=>t.from===path&&t.center===path.points[end?path.points.length-1:0]))
  }
}
for(const turn of bocage.turns){
  assert(turn.length>0)
  for(const [x,z] of turn.points)assert(road(x,z))
}
for(const house of houses)assert(bocage.edge(house.x,house.z,false)>house.w/2)
for(const site of sites){
  const heights=[]
  for(let x=-1800;x<=1800;x+=6){
    const z=site.z+bend(x,site)
    assert(road(x,z))
    assert(!cover({x,z}))
    heights.push(altitude(x,z))
  }
  assert(Math.max(...heights)-Math.min(...heights)>25)
  for(let x=-95;x<=95;x+=5)for(let z=-27;z<=27;z+=3){
    // The river stays flat under the vaults, the carriageway rises above it.
    const pt={x:site.bridge+x,z:site.z+z}
    assert.equal(altitude(pt.x,pt.z),0)
    if(Math.abs(z)<=18){
      assert(walkable(pt))
      assert(surface(pt.x,pt.z)>0)
      const f=frame({...pt},130,1440,900),pos=f.project(pt)
      assert(dist(pt,f.ground(pos.x,pos.y))<.01)
    }
  }
  // A straight approach must be routable from either bank without detours.
  for(const sign of [-1,1]){
    const origin={x:site.bridge-112*sign,z:site.z},target={x:site.bridge+112*sign,z:site.z}
    const path=route(origin,target)
    assert.equal(path.length,1)
    assert(dist(path[0],target)<8)
  }
  const crest=surface(site.bridge,site.z)
  if(site.span==='vault')assert(crest>15)
  else{
    assert(crest>5&&crest<10)
    assert.equal(surface(site.bridge+52,site.z),crest)
  }
  for(let dx=0;dx<96;dx++){
    const drop=surface(site.bridge+dx,site.z)-surface(site.bridge+dx+1,site.z)
    assert(drop>=0&&drop<.33)
  }
  assert(surface(site.bridge+95,site.z)<.2)
  assert(!walkable({x:site.bridge+70,z:site.z+25}))
}
assert.equal(new Set(sites.map(s=>surface(s.bridge,s.z))).size,3)
// The land stays below the water surface all the way out to each edge.
// Test the interpolated shoreline as well as the vertices of the ribbon.
let narrow=Infinity,wide=0
for(let z=-1200;z<=1200;z+=.5){
  const width=bocage.plain.width(z,-1)+bocage.plain.width(z,1)
  narrow=Math.min(narrow,width)
  wide=Math.max(wide,width)
  for(const side of [-1,1]){
    const d=bocage.plain.width(z,side)
    assert(d>0&&d+2<58)
    assert(altitude(river(z)+side*d,z)<.038)
  }
}
assert(wide-narrow>25)
const camera=frame({x:-305,z:2},330,1520,960)
let max=0
for(let z=-1200;z<=1200;z+=17){
  assert.equal(altitude(river(z),z),0)
  for(let x=-1800;x<=1800;x+=19){
    const p={x,z},height=altitude(x,z)
    assert(height>=0&&height<55)
    max=Math.max(max,height)
    const screen=camera.project(p)
    const picked=camera.ground(screen.x,screen.y)
    if(!onBridge(x,z)&&onBridge(picked.x,picked.z)){
      // A ray to water behind the arch hits the elevated deck first.
      assert(surface(picked.x,picked.z)>height)
      const front=camera.project(picked)
      assert(Math.hypot(front.x-screen.x,front.y-screen.y)<.01)
    }else assert(dist(p,picked)<.01)
  }
}
console.log('Normandía · parcelas, riberas, rutas, tableros y proyección correctos. Altura máxima muestreada',max.toFixed(1))
