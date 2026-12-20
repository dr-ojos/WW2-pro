import assert from 'node:assert/strict'
import * as T from 'three'
import {battle} from './src/battle.js'
import {vehicles,wheeled} from './src/operations.js'
import {altitude} from './src/world.js'
import {obstacles} from './src/overrun.js'
import {streetFurniture} from './src/street-wear.js'
import {railway} from './src/railway.js'
import {crossings} from './src/stalingrad-map.js'

const hits=[],props=obstacles(p=>hits.push(p))
const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),8)
function piece(i,x,y,z){
  mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,altitude(x,z)+y,z))
  props.parts.push({i,mesh})
}
function position(i){
  const m=new T.Matrix4()
  mesh.getMatrixAt(i,m)
  assert(m.elements.every(Number.isFinite))
  return new T.Vector3().setFromMatrixPosition(m)
}
// Dismantle the cart across the path, leaving a nearby fence untouched.
const cart=props.prop('cart',-80,-11,13,5,.2,()=>piece(4,-80,1,-11))
const nearby=props.prop('fence',-65,-11,12,1,0,()=>piece(5,-65,1,-11))
props.clearTrench({start:-23,stop:3,xAt:()=>-80})
assert(cart.down&&position(4).y<0)
assert(!nearby.down&&position(5).y>0)
const tank={kind:'t34',x:0,z:0,yaw:0,visible:true,driveSpeed:20}
const pole=props.prop('pole',8,0,.67,.67,0,()=>piece(0,8,18,0))
const other=props.prop('pole',75,0,.67,.67,0,()=>piece(1,75,18,0))
props.cable({prop:pole,anchors:[1]},{prop:other,anchors:[1]},()=>piece(2,41,17,0))
const wall=props.prop('wall',3,11,16,1,Math.PI/2,()=>piece(3,3,2,11))
const parallel=props.prop('wall',3,4.5,16,1,0,()=>piece(4,3,2,4.5))
props.step(tank,0,0)
for(const kind of [...wheeled,'infantry'])props.step({...tank,kind},1,0)
assert.equal(hits.length,0)
props.step(tank,1,1)
assert.deepEqual(hits,[pole,wall])
props.update(1.15)
assert(position(0).x>8&&position(0).y>altitude(8,0)+1)
props.update(2)
assert(Math.abs(position(0).x-26)<.001)
assert(position(2).y<altitude(41,0)+.1)
assert(position(3).y<altitude(3,11)+.5)
assert(!parallel.down&&!other.down)
const debris=position(3)
props.step(tank,1,3)
props.update(4)
assert(position(3).equals(debris)&&hits.length===2)
props.step({...tank,x:100},50,5)
props.update(6)
assert(other.down&&hits.length===3)
assert(position(2).y<altitude(41,0)+.1)

for(const kind of Object.keys(vehicles)){
  const p=props.prop('lamp',-190,16,1,1,0)
  props.step({...tank,kind,x:-190,z:16,yaw:Math.PI/2},1,8)
  assert.equal(!!p.down,!wheeled.includes(kind),kind)
}
// Even an unseen enemy leaves the obstacle down. Its dust must not give it away.
const audible=[]
const game=battle(undefined,(type,p)=>{if(type==='crush')audible.push(p)})
const enemy=game.units.find(u=>u.team&&u.tank)
game.crushStep=props.step
const fence=props.prop('fence',enemy.x,enemy.z,6,.5,0)
enemy.path=[{x:enemy.x+10,z:enemy.z}]
const count=hits.length
game.step(1/30)
assert(fence.down&&!enemy.visible&&hits.length===count)
assert.deepEqual(audible,[])
console.log('Derribos verificados en ambos bandos, cables, escombros, roces y vehículos de ruedas')

// Inspect every generated barricade, including the torn and intact cloth.
let kind,sacks=0,bricks=0
const fabrics=new Set()
function put(x,y,z,w,h,d,col,rx,ry,rz,geo,mat){
  if(kind!=='wall'&&kind!=='sacks')return
  assert(mat.bumpMap&&Number.isFinite(x+y+z+w+h+d))
  if(kind==='sacks'){
    assert(geo.attributes.pattern&&geo.attributes.color&&!geo.isSphereGeometry)
    fabrics.add(geo)
    sacks++
  }else{
    assert(geo.attributes.position.count>24&&d<w)
    bricks++
  }
}
put.prop=(type,x,z,w,d,angle,build)=>{
  kind=type
  build()
  kind=null
}
streetFurniture(put,[],null,null,[])
assert(fabrics.size>=2&&sacks>0&&bricks>0)
console.log(sacks,'sacos de arpillera y',bricks,'ladrillos desgastados')

// Check both approaches to every crossing, including those on narrow streets.
const fixtures=[]
let current
function railPut(x,y,z,w,h,d,color,rx,ry,rz,geo,mat){
  if(!current)return
  assert(Number.isFinite(x+y+z+w+h+d))
  if(current.kind==='gate'&&y>3.4&&d>1){
    assert(w<=.25&&h<=.36&&mat.bumpMap)
    const rgb=[color>>16,(color>>8)&255,color&255]
    assert(Math.max(...rgb)<=185&&Math.max(...rgb)-Math.min(...rgb)<=85)
    current.arm++
  }
}
railPut.prop=(kind,x,z,w,d,angle,build)=>{
  current={kind,x,z,arm:0}
  fixtures.push(current)
  build()
  current=null
}
railway(railPut,[],new T.BoxGeometry(),new T.MeshStandardMaterial(),new T.DodecahedronGeometry())
for(const c of crossings)for(const side of [-1,1]){
  const at=(type,extra=0)=>fixtures.find(f=>f.kind===type&&
    Math.abs((f.x-c.x)*c.dx+(f.z-c.z)*c.dz-side*(c.half+5+extra))<.01&&
    Math.abs((f.z-c.z)*c.dx-(f.x-c.x)*c.dz+side*(c.r+2.55))<.01)
  assert(at('sign'))
  assert.equal(at('gate',2.65)?.arm,c.r>=10?7:undefined)
}
console.log(crossings.length,'pasos a nivel y',fixtures.filter(f=>f.kind==='gate').length,'barreras')
