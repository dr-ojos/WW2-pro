import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

const html=await readFile('index.html','utf8')
const main=await readFile('src/main.js','utf8')
const code=await build({stdin:{resolveDir:process.cwd()+'/src',contents:main+
  '\nObject.assign(window,{game,v,frame,update});paused=true;enabled=false;'},
  bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'}})
await mkdir('previews/camara',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-500))}})
  await page.setContent(html.replace('<link href="style.css" rel="stylesheet">','').replace('<script src="frente.js"></script>',''))
  await page.addStyleTag({path:'style.css'})
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0})
  await page.addScriptTag({content:code.outputFiles[0].text,timeout:120000})
  async function shot(name){
    const result=await page.evaluate(()=>{
      const ctx=document.querySelector('#overlay').getContext('2d')
      const texts=[],draw=ctx.fillText
      ctx.fillText=function(text,...args){texts.push(text);draw.call(this,text,...args)}
      update();v.draw()
      ctx.fillText=draw
      const gl=v.renderer.getContext()
      const pixels=new Uint8Array(innerWidth*innerHeight*4)
      gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let green=0
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i]<110&&pixels[i+1]>175&&pixels[i+1]>pixels[i+2]*1.45)green++
      }
      return {green,texts}
    })
    await page.screenshot({path:'previews/camara/'+name+'.jpg',quality:94})
    assert.deepEqual(errors,[])
    console.log(name,result.green)
    return result
  }
  await shot('inicio')
  await page.keyboard.down('d')
  const base=await page.evaluate(()=>{
    const start=v.yaw
    frame(performance.now()+200)
    return [start,v.yaw]
  })
  assert(base[1]>base[0])
  await page.keyboard.up('d')
  await page.keyboard.down('q')
  await page.evaluate(()=>frame(performance.now()+500))
  assert(await page.evaluate(()=>v.yaw)<base[1])
  await page.keyboard.up('q')
  await page.keyboard.press('c')
  assert.equal(await page.evaluate(()=>v.yaw),base[0])
  await page.mouse.move(640,400)
  await page.keyboard.down('Shift')
  await page.mouse.down({button:'middle'})
  await page.mouse.move(740,400)
  await page.mouse.up({button:'middle'})
  await page.keyboard.up('Shift')
  assert(Math.abs(await page.evaluate(()=>v.yaw)-base[0]-.7)<1e-6)
  await page.evaluate(()=>{
    const tank=game.units[8],u=game.units[11]
    for(const other of game.units)if(other!==tank&&other!==u)other.visible=false
    v.selected=new Set([tank,u])
    Object.assign(tank,{x:-351,z:42,ammo:13,fuel:37.4,hp:169})
    game.rideStep(tank,1/30)
    Object.assign(u,{x:-382,z:42})
    for(const p of u.men)Object.assign(p,{x:u.x+(p.slot-2)*7,z:u.z+(p.slot%2)*4,ammo:p.slot*4,hp:21-p.slot*4})
    v.span=102;Object.assign(v.center,{x:-370,z:39})
    v.rotate(-v.yaw)
    v.pointer=null
  })
  const hidden=await shot('fachada')
  assert(hidden.green>12000)
  for(const label of ['HP','MUN','FUEL','169','13','38%','21','0','16'])assert(hidden.texts.includes(label),label)
  await page.evaluate(()=>v.rotate(Math.PI))
  const visible=await shot('calle')
  assert(visible.green<hidden.green*.02)
  const {x,y}=await page.evaluate(()=>v.project(game.units[11].men[1]))
  await page.mouse.click(x,y-18)
  assert.deepEqual(await page.evaluate(()=>[...v.selected].map(u=>u.id)),[11])
  await page.evaluate(()=>{v.span=56;Object.assign(v.center,{x:-382,z:42})})
  await shot('infanteria')
  await page.keyboard.press('Escape')
  const cleared=await shot('sin-seleccion')
  assert(!cleared.texts.includes('21')&&!cleared.texts.includes('FUEL'))
  await page.evaluate(()=>{
    v.pointer=null
    v.selected.add(game.units[8])
    Object.assign(v.center,{x:-351,z:42})
    v.rotate(.64)
  })
  await shot('blindado')
  await page.evaluate(()=>{
    v.selected.add(game.units[11])
    v.rotate(-v.yaw-.72)
    v.span=145
    Object.assign(v.center,{x:-370,z:39})
  })
  await shot('giro')
  await page.evaluate(()=>{
    for(let i=0;i<8;i++){
      v.rotate(Math.PI/4)
      const b=game.blocks[7]
      const pt=v.project(b)
      const roofY=pt.y-v.scale()*b.eave*Math.cos(.635)
      const hit=v.buildingAt(pt.x,roofY)
      if(hit!==b)throw Error('Building '+i+' '+hit?.id)
    }
  })
}finally{await browser.close()}
