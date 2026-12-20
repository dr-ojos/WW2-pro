import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {seats} from './src/transport.js'
await mkdir('previews',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1580,height:950}})
  page.setDefaultTimeout(60000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,800))}})
  await page.goto(new URL(process.argv[2]||'./index.html',import.meta.url).href,{timeout:120000})
  const shot=async name=>{
    await page.waitForTimeout(300)
    await page.screenshot({path:'previews/transporte-'+name+'.jpg',quality:96})
    console.log(name,await page.textContent('#alert'))
    assert.equal(errors.length,0)
  }
  await page.keyboard.press('t')
  for(const kind of ['jeep','truck','zis5','pak','m2a1','qf25','zis3']){
    await page.selectOption('#tankModel',kind)
    await page.locator('#seatView').click()
    await shot(kind)
    await page.locator('#seatView').click()
  }
  await page.locator('#cancel').click()
  const label=async text=>page.waitForFunction(t=>document.querySelector('#rideLabel').textContent===t,text)
  for(const [kind,count] of Object.entries(seats)){
    await page.keyboard.press('b')
    await page.locator('[data-order="'+kind+'"]').click()
    await label('Bajar · '+count)
    if(kind==='jeep'){
      await page.mouse.move(790,475)
      for(let i=0;i<8;i++)await page.mouse.wheel(0,-220)
    }
    await shot(kind+'-bordo')
    await page.keyboard.press('e')
    await label('Bajando')
    await shot(kind+'-bajando')
    await label('Subir')
    await page.waitForTimeout(850)
    await shot(kind+'-pie')
    await page.locator('#ride').click()
    await label('Subiendo')
    await label('Bajar · '+count)
    await shot(kind+'-regreso')
  }
}finally{await browser.close()}
