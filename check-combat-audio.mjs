import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {battle} from './src/battle.js'

// Exercise the real event routes without modifying accuracy, ammunition or damage.
const calls=[]
const game=battle(undefined,(type,p)=>calls.push({type,slot:p.slot}))
game.bases.forEach((b,i)=>game.order(game.units.filter(u=>!u.team&&u.group===i),b))
for(let n=0;n<1800;n++)game.step(1/30)
assert(calls.some(c=>c.type==='hurt'))
assert(calls.some(c=>c.type==='shot'&&c.slot===4))
assert(calls.some(c=>c.type==='shot'&&c.slot===3))
const g=battle(undefined,type=>calls.push({type}))
const enemy=g.units.find(u=>u.team&&u.men)
for(const kind of ['bunker','mine'])g.posts.push({kind,x:enemy.x,z:enemy.z,cd:0,hp:100,left:0})
enemy.visible=true
assert(g.request('p47',{x:0,z:0}))
for(let i=0;i<150;i++)g.step(1/30)
for(const type of ['mine','strafe','burst'])assert.equal(calls.filter(c=>c.type===type).length,1,type)

const app=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {combatAudio} from './src/combat-audio.js'
  window.combatAudio=combatAudio
`},bundle:true,write:false,loader:{'.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:app.outputFiles[0].text})
  const result=await page.evaluate(async()=>{
    const hz=44100
    async function render(type,d=20,pan=0,urban=false,mute=false,detail=5){
      const ctx=new OfflineAudioContext(2,hz*2,hz)
      const p={x:d,z:0,team:1,state:'Herido'}
      const blocks=urban?[{x:d,z:8,c:1,s:0,h:6,w:6,hp:100}]:[]
      const mix=combatAudio(ctx,blocks)
      await mix.ready
      const view={center:{x:0,z:0},project:()=>({x:500*(1+pan)})}
      if(type==='ambient')mix.update(true)
      else mix.event(type,p,detail,view,1000,1)
      if(mute)mix.update(false)
      const audio=await ctx.startRendering()
      const left=audio.getChannelData(0),right=audio.getChannelData(1)
      function rms(samples,from=0,to=2){
        let power=0
        for(let i=Math.round(from*hz);i<Math.round(to*hz);i++)power+=samples[i]**2
        return Math.sqrt(power/((to-from)*hz))
      }
      return {left:rms(left),right:rms(right),start:left.findIndex(s=>Math.abs(s)>.0001)/hz,
        tail:rms(left,.68,1),peak:left.reduce((m,s)=>Math.max(m,Math.abs(s)),0)}
    }
    const results={}
    for(const t of ['shot','heavy','burst','mine','strafe','hurt','ambient'])results[t]=await render(t)
    results.far=await render('shot',400)
    results.right=await render('shot',20,.77)
    results.wall=await render('shot',20,0,true)
    results.long=await render('heavy',20,0,false,false,7)
    results.mute=await render('mine',290,0,false,true)
    results.outside=await render('shot',800)
    return results
  })
  console.table(result)
  assert.deepEqual(errors,[])
  for(const t of ['shot','heavy','burst','mine','strafe','hurt','ambient']){
    assert(result[t].peak>.001&&result[t].peak<1,t)
  }
  assert(result.far.start>result.shot.start+.15&&result.far.left<result.shot.left*.3)
  assert(result.right.right>result.right.left*2)
  assert(result.wall.left>result.shot.left)
  assert(result.long.tail>result.heavy.tail)
  assert.equal(result.mute.peak,0)
  assert.equal(result.outside.peak,0)
}finally{await browser.close()}
