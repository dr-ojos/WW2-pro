import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1520,height:960}})
  const errors=[]
  page.on('pageerror',err=>{errors.push(err); console.log(err)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,460))})
  await page.goto(new URL('./index.html',import.meta.url).href)
  const shot=async name=>{await page.waitForTimeout(600);await page.screenshot({path:'previews/'+name+'.jpg',quality:95});console.log(name)}
  await page.waitForTimeout(2500)
  await shot('valle');assert.equal(errors.length,0)
  if(!process.env.SMOKE){
    await page.keyboard.press('t')
    for(const [id,name] of [['showGI','infanteria'],['showHeer','enemigos'],['showHome','edificio'],['showTree','arbol']]){
      await page.locator('#'+id).click()
      await shot(name)
      if(id==='showGI'||id==='showHeer'){await page.locator('#role0').click();await shot(name+'-mando')}
      if(id==='showTree'){await page.locator('#tree1').click();await shot('pino');await page.locator('#tree2').click();await shot('fresno')}
    }
    await page.locator('#showHome').click()
    await page.locator('#damage').click()
    await shot('danos')
    await page.locator('#damage').click()
    await shot('ruinas')
    await page.locator('#cancel').click()
  }
  await page.mouse.move(399,515)
  for(let i=0;i<6;i++)await page.mouse.wheel(0,-300)
  await shot('detalle-tropa')
  await page.reload()
  await page.waitForTimeout(2200)
  await page.mouse.move(723,291)
  for(let i=0;i<3;i++)await page.mouse.wheel(0,-300)
  await page.waitForTimeout(400)
  await page.keyboard.press("r")
  await page.mouse.click(723,291)
  await page.waitForTimeout(1980)
  await shot("impacto")
  await page.waitForTimeout(1900)
  await shot("incendio")
  await page.locator("#speed").click()
  await page.waitForFunction(()=>document.querySelector("#clock").textContent>="00:27",null,{timeout:60000})
  await shot("escombros")
  assert.equal(errors.length,0)
}finally{await browser.close()}
