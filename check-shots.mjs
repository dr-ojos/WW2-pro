import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('previews',{recursive:true})
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
import {view} from './src/view.js'
import {battle} from './src/battle.js'
import {smallShot} from './src/soldiers.js'
import {defaults} from './src/studio.js'
import {finish} from './src/armor.js'
import {contact} from './src/shot-contact.js'
import {surface} from './src/world.js'
const g=battle(),u=g.units.find(u=>!u.team&&u.men),v=g.units.find(u=>u.team&&u.men)
g.request('jeep')
const jeep=g.units.at(-1),panzer=g.units.find(u=>u.team&&u.tank)
g.request('truck')
const truck=g.units.at(-1)
const camera=view(g)
camera.span=46
camera.light.apply(defaults);camera.landscape.apply(defaults);finish(defaults)
function place(u,x,z,aim){
  Object.assign(u,{visible:true,x,z,aim,yaw:aim})
  for(const p of u.men||[])Object.assign(p,{x:x+(p.slot%2)*2,z:z+(p.slot-2)*4,aim,aiming:true,motion:'aim'})
}
place(u,-809,5,0);place(v,-785,5,Math.PI)
const fx=(p,type,life,data)=>g.effects.push({x:p.x,z:p.z,type,life,total:life,...data})
function shoot(p,t,hit,origin=p,mg=false){
  p.fired=p.shotAt=g.time
  smallShot(fx,origin,p,t,hit,mg,g.time)
}
function render(x,z,age){
  Object.assign(camera.center,{x,z})
  g.time+=age
  for(const e of g.effects)e.life-=age
  camera.draw(1)
  const mesh=name=>camera.scene.getObjectByName(name)
  const fire=mesh('Fogonazos').geometry
  const tip=g.effects[0]?.shooter.muzzle
  const p=fire.attributes.origin
  return {fire:fire.instanceCount,brass:mesh('Vainas').count,sparks:mesh('Fuego').geometry.instanceCount,smoke:mesh('Humo y polvo').geometry.instanceCount,marks:mesh('Picaduras de bala').count,
    distance:tip&&fire.instanceCount?Math.hypot(p.getX(0)-tip.x,p.getY(0)-tip.y,p.getZ(0)-tip.z):null,
    kinds:g.effects.map(e=>contact(e,e.shooter.muzzle,g,surface).kind)}
}
// Optional slow-motion reel. Advance the same scene at 80 Hz and capture
// the WebGL canvas synchronously, without the map or selection overlay.
window.reel=(mode,frame)=>{
  if(!frame){
    g.time+=3;g.effects=[]
    if(mode==='jeep'){
      place(u,-920,5,0);place(v,-700,5,Math.PI)
      place(jeep,-809,5,0);place(panzer,-785,5,Math.PI*.73);g.rideStep(panzer,0)
      Object.assign(jeep.mounts[0],{raised:1,yaw:0,pitch:.035})
    }
    if(mode==='wall'){
      const b=g.blocks.find(b=>b.angle===0&&b.stage===0&&b.kind==='soviet')
      const x=b.x+15,z=b.z+b.h/2
      place(u,x-8,z+21,-Math.PI*.38);place(v,x,z+2,Math.PI*.62)
      b.occupant=v;v.garrison=b
      for(const p of v.men)Object.assign(p,{x:x+(p.slot-2)*4,z:z-1.6})
      Object.assign(camera.center,{x,z:z+8})
    }else Object.assign(camera.center,{x:-797,z:5})
  }
  if(mode==='rifle'){
    const index=[4,15,24,9,18].indexOf(frame)
    if(index>=0)shoot(u.men[index],v.men[index],index%2===0)
    if(frame===12||frame===22)shoot(v.men[frame===12?4:1],u.men[2],frame===12)
  }
  if(mode==='jeep'&&[3,12,21,30].includes(frame))shoot(jeep.mounts[0],panzer,true,jeep,true)
  if(mode==='wall'){
    const index=[3,10,14,23,26].indexOf(frame)
    if(index>=0)shoot(u.men[index],v.men[index],false)
  }
  g.time+=1/80
  for(const e of g.effects)e.life-=1/80
  camera.draw(1)
  return camera.renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
}
window.frameShot=mode=>{
  if(mode==='warm')return render(-797,5,1)
  if(mode==='rifle'){
    shoot(u.men[1],v.men[1],true)
    shoot(u.men[3],v.men[3],false)
    shoot(v.men[4],u.men[4],true)
    return render(-797,5,.024)
  }
  if(mode==='tactical'){
    camera.span=178
    const r=render(-797,5,.002)
    camera.span=46
    return r
  }
  if(mode==='dust')return render(-797,5,.13)
  if(mode==='jeep'){
    g.effects=[];g.time+=2
    place(u,-920,5,0);place(v,-700,5,Math.PI)
    place(jeep,-809,5,0);place(panzer,-785,5,Math.PI);g.rideStep(panzer,0)
    const gun=jeep.mounts[0]
    Object.assign(gun,{raised:1,yaw:0,pitch:.035})
    shoot(gun,panzer,true,jeep,true)
    return render(-797,5,.042)
  }
  if(mode==='sparks')return render(-797,5,.084)
  if(mode==='bunker'){
    g.effects=[];g.time+=2
    const bunker={kind:'bunker',x:-818,z:5,aim:0,hp:235,max:235,left:0,total:10}
    g.posts.push(bunker)
    place(jeep,-905,5,0);place(panzer,-695,5,Math.PI);g.rideStep(panzer,0)
    place(v,-786,5,Math.PI)
    shoot(bunker,v.men[2],true,bunker,true)
    return render(-799,5,.02)
  }
  if(mode==='burst')return render(-799,5,.117)
  if(mode==='truck'){
    g.effects=[];g.time+=2
    place(truck,-770,5,Math.PI/2)
    const gun=truck.mounts.find(w=>w.side===1)
    Object.assign(gun,{raised:1,yaw:Math.PI/2,pitch:.035})
    const depot={kind:'depot',x:-742,z:5,aim:0,hp:135,max:135,left:0,total:10}
    g.posts.push(depot)
    shoot(gun,depot,true,truck)
    return render(-758,5,.039)
  }
  if(mode==='wall'){
    g.effects=[];g.time+=2
    const b=g.blocks.find(b=>b.angle===0&&b.stage===0&&b.kind==='soviet')
    const x=b.x+15,z=b.z+b.h/2
    b.occupant=v
    place(u,x-8,z+21,-Math.PI*.38);place(v,x,z+2,Math.PI*.62)
    for(let i=0;i<5;i++){
      const p=v.men[i];Object.assign(p,{x:x+(i-2)*4,z:z+1.6})
      p.unit.garrison=b
      shoot(u.men[i],p,false)
    }
    return render(x,z+8,.125)
  }
  if(mode==='clear'){g.effects=[];return render(-797,5,22)}
}
`},bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1240,height:740}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,250)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-450))})
  await page.setContent('<style>body{margin:0}#map,#overlay{display:none}</style><canvas id="scene"></canvas><canvas id="overlay"></canvas><canvas id="map" width="540" height="360"></canvas>')
  await page.addScriptTag({content:code.outputFiles[0].text})
  assert.deepEqual(errors,[])
  if(process.argv.includes('--reel')){
    await mkdir('previews/disparos',{recursive:true})
    await page.evaluate(()=>window.frameShot('warm'))
    let index=0
    for(const id of ['rifle','jeep','wall']){
      for(let i=0;i<40;i++){
        const jpg=await page.evaluate(([id,i])=>window.reel(id,i),[id,i])
        await writeFile('previews/disparos/'+String(index++).padStart(3,'0')+'.jpg',Buffer.from(jpg,'base64'))
        assert.deepEqual(errors,[])
      }
      console.log(id,index)
    }
  }else{
    const results={}
    for(const id of ['warm','rifle','tactical','dust','jeep','sparks','bunker','burst','truck','wall','clear']){
      const r=results[id]=await page.evaluate(id=>window.frameShot(id),id)
      console.log(id,r)
      if(id!=='warm'&&id!=='clear')await page.screenshot({path:'previews/fuego-'+id+'.jpg',quality:96})
      assert.deepEqual(errors,[])
    }
    for(const id of ['rifle','jeep','bunker','burst','truck'])assert(results[id].fire>0&&results[id].distance<.001)
    assert(results.dust.fire===results.warm.fire&&results.dust.smoke>results.warm.smoke&&results.dust.marks>0)
    assert(results.jeep.kinds.includes('metal')&&results.sparks.sparks>results.warm.sparks)
    assert(results.truck.kinds.includes('wood'))
    assert.deepEqual(results.rifle.kinds,['body','ground','body'])
    assert(results.wall.kinds.includes('wall')&&results.wall.marks>0)
    assert.equal(results.clear.marks,0)
    assert.equal(results.rifle.fire,3)
    assert.equal(results.tactical.fire,3)
    assert.equal(results.dust.brass,1)
    assert.equal(results.clear.brass,0)
    console.log('Fogonazos, vainas e impactos de infantería verificados')
  }
  await page.close()
}finally{await browser.close()}
