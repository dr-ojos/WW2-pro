import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const code=await build({stdin:{resolveDir:process.cwd(),contents:`
import {view} from './src/view.js'
import {battle} from './src/battle.js'
import {defaults} from './src/studio.js'
import {finish} from './src/armor.js'
import {guns} from './src/operations.js'
import {surfaces} from './src/shot-contact.js'
import {Vector3} from 'three'
const g=battle(),tank=g.units.find(u=>u.kind==='panzer'),target=g.units[0]
const camera=view(g)
camera.light.apply(defaults);camera.landscape.apply(defaults);finish(defaults)
const x=-797,z=5
const stations=Object.keys(guns).map((kind,i)=>({kind,x:x-145-i*4,z,aim:.075,hp:135,max:135,left:0,total:10,cd:10}))
g.posts.push(...stations)
Object.assign(tank,{x:x-114,z,aim:.12,yaw:.12,visible:true})
Object.assign(target,{x:x+103,z,aim:2.88,yaw:2.88,visible:true})
camera.span=46
Object.assign(camera.center,{x,z})
camera.draw(0)
let unit,mode,age
// Exercise the actual weapon selection and timed indirect-fire path as well
// as the isolated close-ups below. All five weapons see the same target.
window.salvo=()=>{
  g.effects.length=0
  for(const b of stations)Object.assign(b,{cd:0,hp:135,team:0,group:1})
  Object.assign(tank,{x,z,visible:true,hp:1000,cd:10})
  Object.assign(target,{cd:0,focus:tank,aim:Math.PI})
  g.rideStep(tank,0)
  Object.assign(camera.center,{x:x-80,z})
  camera.span=380
  g.step(1/30)
  camera.draw(.5)
  const kinds=type=>g.effects.filter(e=>e.type===type).map(e=>e.kind).sort()
  const launches=kinds('discharge'),direct=kinds('blast')
  const jets=camera.scene.getObjectByName('Fogonazos de cañón').geometry.instanceCount
  for(let i=0;i<48;i++)g.step(1/30)
  camera.draw(.5)
  return {launches,direct,jets,indirect:kinds('shell')}
}
window.setup=id=>{
  mode=id
  unit=stations.find(b=>b.kind===id)||tank
  tank.visible=id==='panzer'||id==='armor'
  for(const b of stations)b.hp=b===unit?135:0
  camera.span=id==='shell'?78:46
  camera.yaw=unit===tank?-.35:-.16
  Object.assign(camera.center,{x:id==='armor'?target.x-6:id==='shell'?x+203:unit===tank?x-106:unit.x+5,z:unit.z})
  g.time+=9
  g.effects.length=0
  age=-1
  camera.draw(0)
}
window.frame=(t,capture)=>{
  const fx=(p,type,life,data)=>g.effects.push({x:p.x,z:p.z,type,life,total:life,...data})
  if(age<0&&t>=0){
    if(mode==='shell')fx(camera.center,'shell',1.7,{kind:'m2a1'})
    else{
      unit.firedAt=g.time
      const shot=unit===tank?g.fireStep(tank):g.firePost(unit)
      if(mode==='armor')fx(target,'blast',.85,{kind:tank.kind,target,tip:shot.tip})
      else fx(shot.tip,'discharge',2.5,{...shot,seed:Math.round(1426+unit.z+unit.x*17)})
    }
  }
  // Interpolate the same fixed simulation ticks used during play.
  const steps=Math.floor(Math.max(0,t)*30)
  for(let i=Math.floor(Math.max(0,age)*30);i<steps;i++){
    g.time+=1/30;g.rideStep(tank,1/30)
    for(const e of g.effects)e.life-=1/30
  }
  age=t
  camera.draw(Math.max(0,t)*30-steps)
  const count=name=>camera.scene.getObjectByName(name).geometry.instanceCount
  const root=surfaces.get(unit),slide=root.getObjectByName('gun-slide')
  const e=g.effects[0]
  let error
  if(e?.axis){
    const model=root.children[0],mount=unit===tank?model.children[1]:model
    const p=mount.localToWorld(new Vector3().fromArray(model.userData.muzzle).add(slide.position))
    const flash=camera.scene.getObjectByName('Fogonazos de cañón').geometry
    if(flash.instanceCount)error=p.distanceTo(new Vector3().fromBufferAttribute(flash.attributes.origin,0))
  }
  return {slide:slide.position.length(),error,jets:count('Fogonazos de cañón'),smoke:count('Humo y polvo'),
    sparks:count('Llamas y brasas'),marks:camera.scene.children.filter(m=>m.name==='Cráter').length,
    jpg:capture?camera.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]:undefined}
}
`},bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1240,height:740}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,400)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-450))})
  await page.setContent('<style>body{margin:0}#map,#overlay{display:none}</style><canvas id="scene"></canvas><canvas id="overlay"></canvas><canvas id="map" width="540" height="360"></canvas>')
  await page.addScriptTag({content:code.outputFiles[0].text})
  assert.deepEqual(errors,[])
  const reel=process.argv.includes('--reel')
  await mkdir('previews/pesados',{recursive:true})
  let index=0
  for(const id of reel?['panzer','armor','m2a1','shell']:['panzer','pak','zis3','m2a1','qf25','armor','shell']){
    await page.evaluate(id=>window.setup(id),id)
    const times=reel?Array.from({length:48},(_,i)=>i<20?(i-6)/100:.14+(i-20)*(id==='shell'?.065:.035)):[.025,.109,.28,1.18]
    const results=[]
    for(let i=0;i<times.length;i++){
      const {jpg,...fx}=await page.evaluate(t=>window.frame(t,true),times[i])
      const file=reel?String(index++).padStart(3,'0'):id+'-'+i
      await writeFile('previews/pesados/'+file+'.jpg',Buffer.from(jpg,'base64'))
      results.push(fx)
    }
    assert.deepEqual(errors,[])
    if(reel)continue
    const [peak,kick,cloud,rest]=results
    console.log(id,peak.jets,kick.slide,cloud.smoke,peak.error,peak.sparks,peak.marks)
    if(id==='armor'){assert(peak.sparks>15&&peak.marks===0&&kick.sparks>25);continue}
    if(id==='shell'){assert(peak.marks===1&&kick.sparks>0&&rest.smoke>0);continue}
    assert.equal(peak.jets,id==='m2a1'?1:3)
    assert(peak.error<.001)
    assert(kick.slide>(id==='panzer'?.3:.7)&&cloud.smoke>10&&!cloud.jets&&rest.slide===0)
  }
  if(!reel){
    const salvo=await page.evaluate(()=>window.salvo())
    console.log(salvo)
    assert.deepEqual(salvo,{launches:['m2a1','pak','qf25','t34','zis3'],direct:['pak','t34','zis3'],jets:11,indirect:['m2a1','qf25']})
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
