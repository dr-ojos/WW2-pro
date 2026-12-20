import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Scene,PlaneGeometry,Group,Mesh,BoxGeometry} from 'three'
import {W,H,river} from './src/world.js'

// Browser-only shoreline textures and VFX sheets.
const images=registerHooks({load(url,ctx,next){
  if(url.endsWith('.jpg')||url.endsWith('.png'))return {shortCircuit:true,format:'module',source:'export default ""'}
  return next(url,ctx)
}})
const {destruction}=await import('./src/destruction.js')
images.deregister()

const scene=new Scene(),ground=new PlaneGeometry(W,H,600,400)
const p=ground.attributes.position
const center={x:-600,z:0},k=200+200*601
assert.equal(p.getX(k),center.x)
assert.equal(-p.getY(k),center.z)
let splashes=0
const land={impact(){}}
const village={impact(){}}
const update=destruction(scene,{clock:{ground},grove:land,grass:land,village,water:{impact(){splashes++}}})
const shell=(x,z)=>({x,z,total:1.7,life:1.7,type:'shell'})
const frame=(time,effects=[],camera=center)=>update({time,effects},camera,180,180)
const marks=()=>scene.children.filter(m=>m.name==='Cráter')
const batches=()=>scene.children.filter(m=>m.isInstancedMesh&&m.count)
const hit=shell(center.x,center.z)
frame(0,[hit])
frame(.2,[hit])
assert.equal(marks().length,1)
assert(p.getZ(k)<-2)
assert(scene.getObjectByName('Fuego').geometry.instanceCount>0)
const flames=scene.getObjectByName('Llamas y brasas').geometry
function framesFor(shape){
  const {heat}=flames.attributes
  const frames=[]
  for(let i=0;i<flames.instanceCount;i++){
    if(heat.getW(i)===shape)frames.push(heat.getY(i))
  }
  return frames
}
const [first]=framesFor(1)
frame(.24,[hit])
assert(first>0&&framesFor(1)[0]>first&&framesFor(1)[0]<24)
function fireState(){
  let sparks=0,flamesAboveRoof=0,tongues=0
  const {base,heat}=flames.attributes
  for(let i=0;i<flames.instanceCount;i++){
    if(heat.getW(i)<0)sparks++
    else{
      tongues++
      if(base.getY(i)>10)flamesAboveRoof++
    }
  }
  assert(base.data.array.every(Number.isFinite))
  return {sparks,tongues,flamesAboveRoof}
}
assert(fireState().sparks>0&&fireState().tongues>0)
// Once the flash is gone there should be both a dense, dark core and
// thinner drifting edges, even after we pan away and back.
function checkColumn(){
  const {attributes:{tint,shape},instanceCount}=scene.getObjectByName('Humo y polvo').geometry
  let core=false,edge=false
  for(let i=0;i<instanceCount;i++){
    if(shape.getW(i)>0&&tint.getW(i)<.3&&tint.getX(i)<.11)edge=true
    if(shape.getW(i)<0&&tint.getW(i)>.4&&tint.getX(i)<.04)core=true
  }
  assert(core&&edge)
  assert.equal(scene.getObjectByName('Fuego').geometry.instanceCount,0)
}
frame(1.5)
checkColumn()
assert.equal(flames.instanceCount,0)
frame(2,[],{x:1000,z:0})
frame(2.1)
checkColumn()
frame(9)
assert.equal(scene.getObjectByName('Humo y polvo').geometry.instanceCount,0)
assert.equal(scene.getObjectByName('Fuego').geometry.instanceCount,0)
assert(batches().some(m=>m.count>20))
frame(10,[shell(center.x,0)])
assert(Math.abs(p.getZ(k)+2.7)<.001)
frame(13,[shell(river(134),134)])
assert.equal(splashes,1)
assert.equal(marks().length,2)
assert(!scene.getObjectByName('Hollín en el puente'))
// Evict just the first overlapping crater, then the second. Each must
// return exactly its own contribution to the original height.
const barrage=Array.from({length:139},(_,i)=>shell(-1600+54*(i%12),-960+58*Math.floor(i/12)))
frame(20,barrage)
assert.equal(marks().length,140)
assert(Math.abs(p.getZ(k)+2.18)<.001)
frame(21,[shell(-1600,-60)])
assert.equal(p.getZ(k),0)
frame(30)
for(const m of batches()){
  assert(m.count<=m.instanceMatrix.count)
  assert(m.instanceMatrix.array.every(Number.isFinite))
}
assert(p.array.every(Number.isFinite))
frame(31,[{...shell(center.x,0),type:'wreck',yaw:1.5}])
frame(31.16)
assert.equal(framesFor(2).length,1)
assert.equal(framesFor(3).length,1)
frame(35)
assert(fireState().sparks>0&&fireState().tongues>0)
const burning=framesFor(0)
assert(burning.length>0&&burning.every(f=>f>=0&&f<64))
frame(35.1)
assert.notDeepEqual(framesFor(0),burning)
assert.equal(framesFor(2).length+framesFor(3).length,0)
frame(52)
assert.equal(flames.instanceCount,0)
const house={...center,root:new Group(),stage:1,eave:14}
house.root.position.x=center.x
house.root.rotation.y=1.2
const slab=new Mesh(new BoxGeometry(35,1,32))
slab.position.y=11.5
house.root.add(slab)
village.impact=()=>house
frame(53,[shell(center.x,0)])
frame(55)
assert(fireState().flamesAboveRoof>0)
assert(Math.abs(flames.attributes.base.getY(0)-11.68)<.01)
house.stage=2
slab.position.y=1
frame(56,[shell(center.x,0)])
frame(58)
assert(fireState().tongues>0&&fireState().flamesAboveRoof===0)
frame(73)
assert.equal(flames.instanceCount,0)
const water={x:river(134),z:134}
frame(74,[shell(water.x,134)],water)
frame(74.2,[],water)
assert.equal(flames.instanceCount,0)
// A direct roof hit has a flash and a sustained column even without a
// change in damage stage. It must leave the soil below the building intact.
const column=scene.getObjectByName('Columna de artillería').geometry
assert.equal(column.instanceCount,0)
village.impact=()=>null
village.shellContact=()=>({id:7,y:38,source:10})
const previousZ=p.getZ(k)
frame(80,[shell(center.x,0)])
assert.equal(p.getZ(k),previousZ)
assert.equal(framesFor(2).length,1)
assert(flames.attributes.base.getY(0)>38)
frame(82)
assert(column.instanceCount>5)
frame(83,[shell(center.x,0)])
assert(column.instanceCount>5)
frame(91)
assert(column.instanceCount>5)
assert(column.attributes.origin.data.array.every(Number.isFinite))
frame(100)
assert.equal(column.instanceCount,0)
console.log('Impactos, humo, llamas, brasas y extinción verificados en tierra, vehículos, casas, Volga.')
