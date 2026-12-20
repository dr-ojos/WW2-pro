import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('previews',{recursive:true})
const app=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {view} from './src/view.js'
  import {battle} from './src/battle.js'
  import {defaults} from './src/studio.js'
  const sounds=[]
  const game=battle(undefined,(type,p,velocity)=>{
    if(type==='crush')sounds.push({kind:p.kind,x:p.x,z:p.z,velocity})
  }),v=view(game)
  v.light.apply(defaults)
  v.landscape.apply(defaults)
  Object.assign(window,{game,v,sounds})
`},bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1270,height:785}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,500)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await page.setContent('<style>body{margin:0}canvas+canvas{display:none}</style><canvas id="scene"></canvas><canvas id="overlay"></canvas><canvas id="map" width="540" height="360"></canvas>')
  await page.addScriptTag({content:app.outputFiles[0].text})
  assert.deepEqual(errors,[])
  await page.evaluate(()=>{
    v.span=151
    Object.assign(v.center,{x:-45,z:0})
    v.draw()
  })
  await page.screenshot({path:'previews/paso-avenida.jpg',quality:95})
  for(const [id,kind,x,z,start,dest] of [
    ['poste','pole',-288,-25,-315,-245],
    ['muro','wall',-320,-35,-290,-360],
    ['farola','lamp',-402.5,-20,-375,-440],
    ['barrera','gate',-15,-20,-36,15]
  ]){
    await page.evaluate(({x,z,start,dest,kind})=>{
      const u=game.units.find(u=>u.group===1&&u.tank&&!u.team&&u.z<0)
      Object.assign(u,{x:start,z,yaw:dest>start?0:Math.PI,driveSpeed:0})
      game.order([u],{x:dest,z})
      v.span=kind==='wall'||kind==='gate'?46:77
      Object.assign(v.center,{x:x+3,z:z-(kind==='wall'?2:6)})
      window.tank=u
      window.hits=[];sounds.length=0
    },{x,z,start,dest,kind})
    for(const [name,frames] of [['antes',0],['impacto',kind==='wall'?11:5],['despues',87]]){
      const status=await page.evaluate(({frames,x,z,kind})=>{
        const step=()=>{
          game.step(1/30)
          for(const e of game.effects)if(e.crushed===kind&&Math.hypot(e.x-x,e.z-z)<6&&!hits.includes(e))hits.push(e)
        }
        if(frames&&frames<20)for(let i=0;i<160&&!hits.length;i++)step()
        for(let i=0;i<frames;i++)step()
        v.draw()
        for(const hit of hits){
          if(sounds.filter(s=>s.x===hit.x&&s.z===hit.z&&s.kind===kind&&s.velocity>0).length!==1)throw Error('Sonido de '+kind)
        }
        return {x:tank.x,z:tank.z,hits:hits.map(e=>[e.x,e.z])}
      },{frames,x,z,kind})
      console.log(id,name,status)
      assert.deepEqual(errors,[])
      await page.screenshot({path:'previews/derribo-'+id+'-'+name+'.jpg',quality:94})
      if(frames)assert(status.hits.length>0)
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
