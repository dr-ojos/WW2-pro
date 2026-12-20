import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1520,height:960}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.log(e.message.slice(0,240))})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,320))}})
  const shot=async name=>{
    await page.waitForTimeout(1200)
    await page.screenshot({path:'previews/'+name+'.jpg',quality:96})
    console.log(name);assert.equal(errors.length,0)
  }
  await page.goto(new URL('./index.html',import.meta.url).href)
  await page.waitForTimeout(2400)
  await page.keyboard.press('Escape')
  await page.mouse.move(420,410)
  for(let i=0;i<3;i++)await page.mouse.wheel(0,-250)
  await page.mouse.move(480,470);await page.mouse.down({button:'middle'})
  await page.mouse.move(827,436);await page.mouse.up({button:'middle'})
  await shot('escala')
  await page.reload()
  await page.waitForTimeout(2400)
  await page.keyboard.press('Escape')
  await page.mouse.move(724,221)
  for(let i=0;i<5;i++)await page.mouse.wheel(0,-250)
  await page.mouse.move(760,615);await page.mouse.down({button:'middle'})
  await page.mouse.move(766,544);await page.mouse.up({button:'middle'})
  await shot('aldea')
  await page.keyboard.press('t')
  await page.locator('#showHome').click()
  await shot('casona')
  await page.locator('#damage').click()
  await shot('casona-danada')
}finally{await browser.close()}
