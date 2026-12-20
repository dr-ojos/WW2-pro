import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1520,height:960}})
  const errors=[]
  page.on('pageerror',err=>{errors.push(err);console.log(err)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,360))})
  const shot=async name=>{await page.waitForTimeout(950);await page.screenshot({path:'previews/'+name+'.jpg',quality:94});console.log(name)}
  await page.goto(new URL('./index.html',import.meta.url).href)
  await page.waitForTimeout(3200)
  await shot('despliegue')
  assert.equal(errors.length,0)
  await page.keyboard.press('g')
  await page.waitForFunction(()=>document.querySelector('#dig').classList.contains('active'))
  await page.locator('#speed').click()
  await page.waitForFunction(()=>!document.querySelector('#dig').classList.contains('active'),null,{timeout:60000})
  await page.waitForTimeout(1400)
  await page.keyboard.press('Space')
  await shot('atrincherados')
  await page.mouse.move(398,516)
  for(let i=0;i<4;i++)await page.mouse.wheel(0,-250)
  await shot('posicion')
  await page.reload()
  await page.waitForTimeout(2000)
  await page.locator('#sectors button').nth(1).click()
  await shot('vado')
  await page.mouse.click(1080,370,{button:'right'})
  await page.locator('#speed').click()
  await page.waitForFunction(()=>document.querySelector('#clock').textContent>='00:17',null,{timeout:60000})
  await shot('asalto')
  assert.equal(errors.length,0)
}finally{await browser.close()}
