import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('previews',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1520,height:940}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-600))}})
  await page.goto(new URL('./index.html',import.meta.url).href,{timeout:120000})
  const map=await page.locator('#map').boundingBox()
  await page.keyboard.press('Escape')
  for(const [name,x,z,zoom] of [
    ['avenida',-305,2,0],['derrumbe',-495,537,-3],['cascada',1041,540,0],['calzada',-1100,-17,0],['cables',-354,-16,0],['arboles',-411,-35,0],['camion',-266,22,-1],['blindado',-428,21,0],['cascotes',-208,-23,0],['paso',-45,0,1],['galeria',365,-79,1],['fachadas',465,-50,0],['ruinas',-155,70,-1],['muro',-248,80,-1],['patio',500,-82,2],['manzana',540,385,2],['torre',982,762,-2],['casco',625,575,0],['barrio',451,-253,6],['vias',-42,-60,-1]
  ]){
    await page.mouse.click(map.x+map.width*(x+1800)/3600,map.y+map.height*(z+1200)/2400)
    await page.mouse.move(760,470)
    for(let i=0;i<Math.abs(zoom);i++){
      await page.mouse.wheel(0,Math.sign(zoom)*180)
      await page.waitForTimeout(160)
    }
    await page.mouse.move(82,45)
    await page.waitForTimeout(580)
    assert.deepEqual(errors,[])
    await page.screenshot({path:'previews/stalingrado-'+name+'.jpg',quality:95})
    console.log(name)
  }
  await page.close()
}finally{await browser.close()}
