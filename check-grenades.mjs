import assert from 'node:assert/strict'
import {mkdir,writeFile,mkdtemp,unlink,rmdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const tmp=await mkdtemp(join(tmpdir(),'grenades-')),script=join(tmp,'preview.js')
await build({stdin:{resolveDir:process.cwd(),contents:`
import {battle} from './src/battle.js'
import {view} from './src/view.js'
import {defaults} from './src/studio.js'
import {finish} from './src/armor.js'
import {combatAudio} from './src/combat-audio.js'
const audio=new OfflineAudioContext(2,44100*5,44100),calls=[]
const game=battle(undefined,(type,p)=>calls.push({time:game.time,type,p:{x:p.x,z:p.z,state:p.state,hp:p.hp,team:p.team}}))
const camera=view(game),mix=combatAudio(audio,game.blocks)
camera.light.apply(defaults);camera.landscape.apply(defaults);finish(defaults)
camera.span=52
Object.assign(camera.center,{x:-801,z:5})
for(const u of game.units){
  if(!u.men||u.group!==1||u.id!==10&&u.id!==14){u.hp=0;continue}
  Object.assign(u,{x:u.team?-786:-816,z:5,visible:true,halt:true})
  for(const p of u.men)Object.assign(p,{x:u.x,z:5+(p.slot-2)*4,ammo:0,aim:u.team?Math.PI:0})
}
let tick=0
window.frameGrenade=n=>{
  while(tick<n){game.step(1/30);tick++}
  camera.draw(1)
  const items=camera.scene.children.filter(o=>o.name==='Granada de mano'&&o.visible)
  return {positions:items.map(o=>o.children[0].position.toArray()),calls:calls.map(c=>c.type),
    fire:camera.scene.getObjectByName('Fuego').geometry.instanceCount,
    smoke:camera.scene.getObjectByName('Humo y polvo').geometry.instanceCount,
    image:document.querySelector('#scene').toDataURL('image/jpeg',.95).split(',')[1]}
}
window.grenadeTrack=async()=>{
  await mix.ready
  mix.update(true)
  for(const time of new Set(calls.map(c=>c.time))){
    audio.suspend(time).then(()=>{
      for(const e of calls)if(e.time===time)mix.event(e.type,e.p,null,camera,innerWidth,1)
      audio.resume()
    })
  }
  const data=await audio.startRendering()
  const pcm=new Int16Array(2*data.length)
  for(let c=0;c<2;c++){
    const ch=data.getChannelData(c)
    for(let i=0;i<data.length;i++)pcm[2*i+c]=Math.round(32767*Math.max(-1,Math.min(1,ch[i])))
  }
  const bytes=new Uint8Array(pcm.buffer)
  let s=''
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(s)
}
`},bundle:true,minify:true,outfile:script,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1152,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('No se pudo cargar'))errors.push(m.text().slice(-350))})
  const html=join(tmp,'preview.html')
  await writeFile(html,'<style>body{margin:0}#map,#overlay{display:none}</style><canvas id="scene"></canvas><canvas id="overlay"></canvas><canvas id="map" width="540" height="360"></canvas><script src="preview.js"></script>')
  await page.goto(pathToFileURL(html).href,{timeout:120000})
  await unlink(html)
  assert.deepEqual(errors,[])
  const dir='previews/granadas'
  await mkdir(dir,{recursive:true})
  const frames={},key=[0,11,19,24,25,32,42,55,65,75,82,90,108,145]
  for(const n of process.argv.includes('--video')?Array.from({length:150},(_,i)=>i):key){
    const {image,...info}=await page.evaluate(n=>frameGrenade(n),n)
    frames[n]=info
    if(key.includes(n))console.log(n,info)
    await writeFile(dir+'/'+n+'.jpg',Buffer.from(image,'base64'))
    assert.deepEqual(errors,[])
  }
  await writeFile(dir+'/mezcla.pcm',Buffer.from(await page.evaluate(()=>grenadeTrack()),'base64'))
  assert.equal(frames[19].positions.length,2)
  assert(frames[42].positions.every((p,i)=>p[1]>frames[19].positions[i][1]+2))
  assert.equal(frames[90].positions.length,0)
  assert(frames[82].fire>frames[0].fire&&frames[90].smoke>frames[0].smoke)
  for(const type of ['throw','bounce','grenade'])assert.equal(frames[145].calls.filter(t=>t===type).length,2)
  console.log('Granadas verificadas en los dos bandos')
}finally{
  await unlink(script)
  await rmdir(tmp)
  await browser.close()
}
