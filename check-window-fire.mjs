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
    const column=v.scene.getObjectByName('Columna de artillería').material.uniforms
    return [fx.flame,fx.blast,fx.secondary,fx.fuelBlast,smoke,column.atlas,column.wisps].every(u=>u.value.image?.naturalWidth)
  }
  import {surfaces} from './src/shot-contact.js'
  const b=game.blocks[7],p={x:b.x+13,z:b.z-14}
  window.barrageFrame=(i)=>{
    if(i===0){
      v.span=264;v.yaw=3.38
      Object.assign(v.center,{x:b.x-71*Math.sin(v.yaw),z:b.z-71*Math.cos(v.yaw)})
      game.barrage(b)
    }else game.step(1/30)
    v.draw(0)
    const column=v.scene.getObjectByName('Columna de artillería').geometry
    return {jpg:document.querySelector('#scene').toDataURL('image/jpeg',.95).split(',')[1],
      pending:game.shells.length,stage:b.stage,count:column.instanceCount}
  }
  let stage=0
  window.capture=(time,angle)=>{
    const side=angle===1
    const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
    const wide=angle===2?ease((time-1.35)/2.25):side?ease((time-8.2)/2.55):0
    v.span=side?86+126*wide:angle===2?119+132*wide:119-26*ease((time-2)/4)
    v.yaw=side?2.31+.43*ease((time-6)/4):3.38
    const offset=side?17+48*wide:20+65*wide
    Object.assign(v.center,{x:b.x+(side?9:3)-offset*Math.sin(v.yaw),z:b.z-9-offset*Math.cos(v.yaw)})
    game.time=time
    if(time>=1&&!stage||time>=11&&stage===1){
      const damage=game.damageBlocks(p,104)
      game.effects.push({...p,total:1.7,life:1.7,type:'shell',damage})
      stage++
    }
    v.draw(0)
    const root=surfaces.get(b)
    const plume=v.scene.getObjectByName('Columna de artillería').geometry
    let smokeTop=0,flash=0
    for(let i=0;i<plume.instanceCount;i++)smokeTop=Math.max(smokeTop,plume.attributes.origin.getY(i))
    const fire=v.scene.getObjectByName('Llamas y brasas').geometry
    for(let i=0;i<fire.instanceCount;i++)if(fire.attributes.heat.getW(i)===2)flash=fire.attributes.base.getY(i)
    const geo=v.scene.getObjectByName('Fuego en ventanas').geometry
    const {sill}=geo.attributes
    let active=0,highest=0
    for(let i=0;i<geo.instanceCount;i++){
      if(sill.getW(i)!==1||Math.abs(sill.getX(i)-b.x)>40.1||Math.abs(sill.getZ(i)-b.z)>17.1)continue
      active++;highest=Math.max(highest,sill.getY(i)-root.position.y)
    }
    if(root.rotation.x||root.rotation.z||root.rotation.y!==-b.angle||root.position.x!==b.x||root.position.z!==b.z)throw Error('Base inclinada')
    return {jpg:document.querySelector('#scene').toDataURL('image/jpeg',.96).split(',')[1],
      active,highest,stage:b.stage,vents:root.userData.vents.length,y:root.position.y,flash,smokeTop}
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
  const barrage=process.argv.includes('--barrage')
  const times=barrage?[]:video?Array.from({length:390},(_,i)=>i/30):
    [0,1,1.06,1.17,1.5,2,3,4,5.5,6,7,8,9,10,11,11.15,12,29]
  let base
  for(const [i,t] of times.entries()){
    for(const angle of video?[t>=6?1:2]:[0,1,2]){
      const {jpg,...state}=await page.evaluate(([t,a])=>capture(t,a),[t,angle])
      assert.deepEqual(errors,[])
      base??=state.y
      assert.equal(state.y,base)
      if(t===1)assert(state.flash>base+20)
      if(t===11)assert(state.flash>base)
      if(t===2)assert(state.smokeTop>base+45)
      if(t>=4&&t<=10)assert(state.smokeTop>base+70)
      if(t===12)assert(state.smokeTop>base+25)
      if(t===29||t<1)assert.equal(state.smokeTop,0)
      if(t<1||t>=11)assert.equal(state.active,0)
      if(t===2)assert.equal(state.active,1)
      if(t===4)assert(state.active>1&&state.highest>10)
      if(t===8)assert(state.active>8&&state.highest>20)
      if(t===12)assert.equal(state.vents,0)
      if(!video||i%30===0)console.log(t,angle,state)
      await writeFile(dir+'/'+(video?i:angle+'-'+t)+'.jpg',Buffer.from(jpg,'base64'))
    }
  }
  if(barrage){
    let previous=8
    for(let i=0;i<240;i++){
      const {jpg,pending,count,stage}=await page.evaluate(i=>barrageFrame(i),i)
      assert.deepEqual(errors,[])
      if(!i)assert.equal(pending,8)
      if(pending!==previous||i%30===0)console.log({i,pending,stage,count})
      previous=pending
      if(i===210)assert(stage>0&&count>0)
      if(video||i%30===0)await writeFile(dir+'/'+i+'.jpg',Buffer.from(jpg,'base64'))
    }
  }
  await page.close()
}finally{await browser.close()}
