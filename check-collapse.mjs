import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('previews',{recursive:true})
const app=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {view} from './src/view.js'
  import {battle} from './src/battle.js'
  import {defaults} from './src/studio.js'
  const game=battle(),v=view(game)
  v.light.apply(defaults)
  v.landscape.apply(defaults)
  Object.assign(window,{game,v})
`},bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1480,height:890}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,500)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-500))})
  await page.setContent('<style>body{margin:0}canvas+canvas{display:none}</style><canvas id="scene"></canvas><canvas id="overlay"></canvas><canvas id="map" width="540" height="360"></canvas>')
  await page.addScriptTag({content:app.outputFiles[0].text})
  assert.deepEqual(errors,[])
  for(const [id,x,z,span,yaw] of [
    ['cableado',-393,-25,119,-.43],['poste',-355,-18,83,-.52],
    ['avenida-rota',-489,528,155,-.43],['vereda',-171,36,143,2.75],
    ['antes',-365,55,181,2.77],['impacto',-365,55,181,2.77],['despues',-365,55,181,2.77]
  ]){
    const status=await page.evaluate(({id,x,z,span,yaw})=>{
      v.span=span;v.yaw=yaw;Object.assign(v.center,{x,z})
      if(id==='impacto'){
        const existing=new Set(v.scene.children)
        const b=game.blocks[7]
        game.damageBlocks(b,150)
        v.draw()
        window.falling=v.scene.children.filter(m=>!existing.has(m)&&m.isInstancedMesh&&!m.frustumCulled)
        game.time+=.49
      }
      if(id==='despues')game.time+=1.9
      v.draw()
      return {stage:game.blocks[7].stage,falling:window.falling?.filter(m=>m.count>0&&!m.frustumCulled).length,
        settled:window.falling?.filter(m=>m.count>0&&m.frustumCulled).length}
    },{id,x,z,span,yaw})
    assert.deepEqual(errors,[])
    console.log(id,status)
    if(id==='antes')assert.equal(status.stage,0)
    if(id==='impacto')assert(status.stage===2&&status.falling>0)
    if(id==='despues')assert(status.settled>0)
    await page.screenshot({path:'previews/stalingrado-'+id+'.jpg',quality:95})
  }
  await page.close()
}finally{await browser.close()}
