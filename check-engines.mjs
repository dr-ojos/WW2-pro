import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {trackTrails} from './src/track-trails.js'
import {battle} from './src/battle.js'
import {outlets,plume} from './src/exhaust.js'
import {vehicles,wheeled} from './src/operations.js'

const scene=new Scene(),trails=trackTrails(scene)
const marks=scene.getObjectByName('track-trails').geometry
for(const kind of Object.keys(vehicles)){
  const sim=battle()
  const u=sim.units.find(v=>v.group===1&&v.tank&&!v.team)
  const before=marks.drawRange.count
  sim.trackStep=(v,d,t)=>{if(v===u)trails.step(v,d,t)}
  u.kind=kind;u.speed=vehicles[kind][2];u.truck=kind==='truck'||kind==='zis5'
  u.path=[{x:u.x+8,z:u.z},{x:u.x+95,z:u.z}]
  const smoke=()=>sim.effects.filter(e=>e.type==='exhaust'&&e.owner===u.id)
  const advance=n=>{for(let i=0;i<n;i++)sim.step(1/30)}
  advance(1);trails.update(sim.time)
  if(wheeled.includes(kind)){
    assert.equal(marks.drawRange.count,before)
    assert.equal(smoke().length,0);assert(u.travel>0);continue
  }
  assert.equal(marks.drawRange.count,before+12)
  assert(u.throttle>0&&u.throttle<.04,kind+' arranque progresivo')
  const pos=marks.attributes.position,i=before/12*8
  assert(pos.getZ(i+1)<u.z-1&&pos.getZ(i+4)>u.z+1)
  assert(pos.getX(i+2)>pos.getX(i))
  assert([0,1,2,3,4,5,6,7].every(j=>Number.isFinite(pos.getY(i+j))))
  const puffs=e=>{const rows=[];plume(e,(...p)=>rows.push(p));return rows}
  const first=puffs(smoke()[0])
  assert.equal(first.length,outlets[kind].length)
  assert(first.every(([x,y,z])=>x<u.x-5&&Number.isFinite(y)&&Number.isFinite(z)))
  advance(30)
  const last=puffs(smoke().at(-1))
  assert(first[0][4]>last[0][4]*1.25)
  u.path=[{x:u.x,z:u.z+6}];advance(1);trails.update(sim.time)
  const bent=marks.drawRange.count
  assert(bent>before+32*12)
  u.path=[];advance(30);trails.update(sim.time)
  assert.equal(smoke().length,0);assert.equal(marks.drawRange.count,bent)
  u.path=[{x:u.x+50,z:u.z}];advance(1);assert.equal(smoke()[0].boost,1)
  trails.update(sim.time)
  const restarted=marks.drawRange.count
  u.fuel=0;advance(30);trails.update(sim.time)
  assert.equal(marks.drawRange.count,restarted);assert.equal(smoke().length,0)
  u.fuel=100;sim.trackStep=null
  const start=u.x,travel=u.travel
  u.path=[{x:start+50,z:u.z},{x:start+100,z:u.z}]
  let ticks=0
  while(u.path.length&&ticks<330){
    advance(1);ticks++
    if(u.x-start>40&&u.x-start<60)assert.equal(u.driveSpeed,u.speed,kind+' continuidad')
  }
  assert.equal(u.x,start+100)
  assert(Math.abs(u.travel-travel-100)<1e-6)
  assert(u.driveSpeed<u.speed*.1,kind+' frenado')
  assert(ticks/30>100/u.speed+.8&&ticks/30<100/u.speed+1.5)
  console.log(kind,'100 m',(ticks/30).toFixed(2),'s')
}
console.log('Huellas, giros, salidas, arranque, marcha, parada, reinicio y combustible correctos')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1580,height:950}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('No se pudo cargar'))errors.push(m.text())})
  await page.addInitScript(()=>{
    // Advance the render clock explicitly while Web Audio runs in real time.
    let clock,queue=[]
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=fn=>queue.push(fn)
    window.advance=ms=>new Promise(done=>raf(()=>{
      clock=(clock??performance.now())+ms
      const batch=queue;queue=[]
      for(const fn of batch)fn(clock)
      done()
    }))
    const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
    window.sounds=[]
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination){
        if(!window.meter){
          window.meter=this.context.createAnalyser()
          window.mix=this.context.createAnalyser()
        }
        connect.call(this,window.mix)
        if(this instanceof StereoPannerNode)connect.call(this,window.meter)
      }
      return connect.call(this,target,...args)
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      // Count only the start and running recordings, excluding the new ambience.
      if([4.02,5.32].some(d=>Math.abs(this.buffer.duration-d)<.02))window.sounds.push(this.buffer.duration)
      return start.apply(this,args)
    }
    window.peak=(meter=window.meter)=>{
      const samples=new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(samples)
      return Math.max(...samples.map(Math.abs))
    }
  })
  await page.goto(new URL('./index.html',import.meta.url).href,{timeout:120000})
  const advance=ms=>page.evaluate(ms=>window.advance(ms),ms)
  const shot=async label=>page.screenshot({path:'previews/motor-'+label+'.jpg',quality:95})
  await advance(0)
  await page.mouse.click(676,421)
  await page.mouse.click(1110,310,{button:'right'})
  await page.mouse.move(676,431)
  for(let i=0;i<6;i++)await page.mouse.wheel(0,-240)
  await page.waitForTimeout(400)
  await advance(140);await advance(110)
  await shot('arranque')
  await page.waitForTimeout(250)
  const peak=await page.evaluate(()=>window.peak())
  assert(peak>.005)
  assert.equal(await page.evaluate(()=>sounds.length),2)
  await page.keyboard.press('f')
  for(let i=0;i<6;i++){await advance(155);await page.keyboard.press('f')}
  await advance(0);await shot('marcha')
  assert.equal(await page.evaluate(()=>sounds.length),2)
  await page.keyboard.press('m')
  await advance(0);await page.waitForTimeout(350)
  assert.equal(await page.evaluate(()=>window.peak(mix)),0)
  await page.keyboard.press('m')
  await advance(60);await page.waitForTimeout(280)
  assert(await page.evaluate(()=>window.peak())>.003)
  assert.equal(await page.evaluate(()=>sounds.length),3)
  await page.keyboard.press('Space')
  await advance(60);await page.waitForTimeout(300)
  assert.equal(await page.evaluate(()=>window.peak(mix)),0)
  await page.keyboard.press('Space')
  await advance(60);await page.waitForTimeout(250)
  assert(await page.evaluate(()=>window.peak())>.003)
  assert.equal(await page.evaluate(()=>sounds.length),4)
  await page.keyboard.press('s')
  for(let i=0;i<6;i++)await advance(160)
  await shot('parada')
  await page.waitForTimeout(630)
  assert.equal(await page.evaluate(()=>window.peak()),0)
  assert(await page.evaluate(()=>window.peak(mix))>0,'El viento sigue al detener el carro')
  assert.deepEqual(errors,[])
  console.log('Audio de arranque, marcha, silencio, pausa y parada correctos. Pico',peak)
}finally{await browser.close()}
