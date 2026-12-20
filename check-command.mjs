import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1520,height:960}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.log('ERROR',e.message.slice(0,430))})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,480))}})
  const shot=async name=>{
    await page.waitForTimeout(1100)
    await page.screenshot({path:'previews/'+name+'.jpg',quality:95})
    console.log(name);assert.equal(errors.length,0)
  }
  const url=new URL('./index.html',import.meta.url)
  await page.goto(url.href)
  await page.waitForTimeout(2300)
  await shot('campana')
  const key=k=>page.keyboard.press(k)
  await key('i');await shot('personal');await key('b')
  await shot('mando')
  const order=async(id,x,y)=>{
    if(!await page.locator('#drawer').isVisible())await key('b')
    await page.locator('[data-order="'+id+'"]').click()
    if(x)await page.mouse.click(x,y)
    const message=await page.locator('#alert').textContent()
    console.log(id,message)
    assert.match(message,/construcción|posición|aproximación/)
  }
  await order('pak',600,235)
  await order('hospital',440,235)
  await order('workshop',696,623)
  await order('truck')
  await page.locator('#speed').click()
  await page.waitForTimeout(6200)
  await shot('logistica')
  await order('bomber',900,430)
  await page.waitForTimeout(1400)
  await shot('aviacion')
  if(!process.env.SHORT)for(const id of ['ardenas','este','africa']){
    await page.locator('#fronts').click()
    await page.locator('[data-front="'+id+'"]').click()
    await page.waitForURL(url=>url.searchParams.get('frente')===id)
    await page.waitForTimeout(2100)
    await shot(id)
  }
  assert.equal(errors.length,0)
}finally{await browser.close()}
