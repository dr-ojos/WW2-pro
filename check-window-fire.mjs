import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const dir='previews/'+(process.argv[2]||'ventanas')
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
  import {surfaces} from './src/shot-contact.js'
  const b=game.blocks[7],p={x:b.x+13,z:b.z-14}
  let stage=0
  window.capture=(time,angle)=>{
    const side=angle===1
    const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
    v.span=side?86:119-26*ease((time-2)/4)
    v.yaw=side?2.31+.43*ease((time-6)/4):3.38
    const offset=side?17:20
    Object.assign(v.center,{x:b.x+(side?9:3)-offset*Math.sin(v.yaw),z:b.z-9-offset*Math.cos(v.yaw)})
    game.time=time
    if(time>=1&&!stage||time>=11&&stage===1){
      const damage=game.damageBlocks(p,104)
      game.effects.push({...p,total:1.7,life:1.7,type:'shell',damage})
      stage++
    }
    v.draw(0)
    const root=surfaces.get(b)
    const geo=v.scene.getObjectByName('Fuego en ventanas').geometry
    const {sill}=geo.attributes
    let active=0,highest=0
    for(let i=0;i<geo.instanceCount;i++){
      if(sill.getW(i)!==1||Math.abs(sill.getX(i)-b.x)>40.1||Math.abs(sill.getZ(i)-b.z)>17.1)continue
      active++;highest=Math.max(highest,sill.getY(i)-root.position.y)
    }
    if(root.rotation.x||root.rotation.z||root.rotation.y!==-b.angle||root.position.x!==b.x||root.position.z!==b.z)throw Error('Base inclinada')
    return {jpg:document.querySelector('#scene').toDataURL('image/jpeg',.96).split(',')[1],
      active,highest,stage:b.stage,vents:root.userData.vents.length,y:root.position.y}
  }
`},bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1152,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-900))})
  await page.setContent('<canvas id="scene"></canvas><canvas id="overlay"></canvas><canvas id="map" width="540" height="360"></canvas>')
  await page.addScriptTag({content:app.outputFiles[0].text})
  assert.deepEqual(errors,[])
  await page.waitForFunction(()=>sheetsReady())
  const video=process.argv.includes('--video')
  const times=video?Array.from({length:390},(_,i)=>i/30):
    [0,1,1.06,1.17,1.5,2,3,4,5.5,6,7,8,9,10,11,11.15,12]
  let base
  for(const [i,t] of times.entries()){
    for(const angle of video?[+(t>=6)]:[0,1]){
      const {jpg,...state}=await page.evaluate(([t,a])=>capture(t,a),[t,angle])
      assert.deepEqual(errors,[])
      base??=state.y
      assert.equal(state.y,base)
      if(t<1||t>=11)assert.equal(state.active,0)
      if(t===2)assert.equal(state.active,1)
      if(t===4)assert(state.active>1&&state.highest>10)
      if(t===8)assert(state.active>8&&state.highest>20)
      if(t===12)assert.equal(state.vents,0)
      if(!video||i%30===0)console.log(t,angle,state)
      await writeFile(dir+'/'+(video?i:angle+'-'+t)+'.jpg',Buffer.from(jpg,'base64'))
    }
  }
  await page.close()
}finally{await browser.close()}
