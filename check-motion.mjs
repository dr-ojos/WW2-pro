import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('previews',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:810}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e);console.error(e)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1600))}})
 await page.goto(new URL('./index.html',import.meta.url).href)
 const shot=async id=>{
   await page.waitForTimeout(530)
   await page.screenshot({path:'previews/motion-'+id+'.jpg',quality:95})
   assert.equal(errors.length,0)
   console.log(id)
 }
 await shot('start')
 await page.keyboard.press('t')
 for(const faction of ['showGI','showHeer']){
   await page.locator('#'+faction).click()
   for(const role of [2,0]){
     await page.locator('#role'+role).click()
     const id=faction+role
     await page.click('#portrait')
     await shot(id+'-uniforme')
     assert.equal(await page.innerText('#portrait'),'Cuerpo entero')
     const modes=role===2?['run','low','aim','crawl','prone','aid']:['sneak','aim','crawl','cover']
     for(const mode of modes){
       await page.selectOption('#soldierMotion',mode)
       await shot(id+'-'+mode)
     }
   }
 }
 await page.click('#pauseMotion')
 assert.equal(await page.innerText('#pauseMotion'),'Continuar')
 await page.click('#cancel')
 await page.mouse.move(390,507)
 for(let i=0;i<6;i++)await page.mouse.wheel(0,-265)
 await shot('field')
}finally{await browser.close()}
