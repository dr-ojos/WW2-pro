import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir='previews/'+(process.argv[2]||'incendios')
await mkdir(dir,{recursive:true})
const app=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {battle} from './src/battle.js'
  import {view} from './src/view.js'
  import {defaults} from './src/studio.js'
  const game=battle(),v=view(game)
  v.light.apply(defaults);v.landscape.apply(defaults)
  window.sheetsReady=()=>{
    const fx=v.scene.getObjectByName('Llamas y brasas').material.uniforms
    const smoke=v.scene.getObjectByName('Humo y polvo').material.uniforms.wisps
    return [fx.flame,fx.blast,fx.secondary,fx.fuelBlast,smoke].every(u=>u.value.image?.naturalWidth)
  }
  const tank=game.units[8]
  Object.assign(tank,{x:-801,z:5,yaw:2.7,aim:2.9})
  window.capture=(time)=>{
    const building=time>=24, shell=time>=21&&!building
    const p=building?game.blocks[7]:shell?{x:-660,z:0}:tank
    const span=building?140:shell?89:72
    v.span=span;v.yaw=building?2.77:-.62
    const offset=span*.24
    Object.assign(v.center,{x:p.x-offset*Math.sin(v.yaw),z:p.z-offset*Math.cos(v.yaw)})
    game.time=time
    if(time===1||time===21||time===24){
      if(time===1)tank.hp=0
      game.effects.push({x:p.x,z:p.z,yaw:p.yaw,kind:p.kind,total:2,life:2,
        type:time===1?'wreck':'shell',damage:building?game.damageBlocks(p,80):[]})
    }
    v.draw(0)
    return document.querySelector('#scene').toDataURL('image/jpeg',.96).split(',')[1]
  }
`},bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:700}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-900))})
  await page.setContent('<canvas id="scene"></canvas><canvas id="overlay"></canvas><canvas id="map" width="540" height="360"></canvas>')
  await page.addScriptTag({content:app.outputFiles[0].text})
  assert.deepEqual(errors,[])
  await page.waitForFunction(()=>sheetsReady())
  await page.evaluate(()=>capture(0))
  const video=process.argv.includes('--video')
  const times=video?Array.from({length:144},(_,i)=>.5+i/24):
    [0,1,1.12,1.32,1.68,2.4,4,6,21,21.14,21.46,22,24,24.3,26]
  for(const [i,t] of times.entries()){
    const frame=await page.evaluate(t=>capture(t),t)
    assert.deepEqual(errors,[])
    await writeFile(dir+'/'+(video?i:t)+'.jpg',Buffer.from(frame,'base64'))
    if(!video||i%24===0)console.log(t)
  }
  await page.close()
}finally{await browser.close()}
