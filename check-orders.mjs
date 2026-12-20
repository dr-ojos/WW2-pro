import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

mkdirSync('previews',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.setDefaultTimeout(120000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message.slice(0,300));errors.push(e.message)})
  const key=k=>page.keyboard.press(k)
  const pressed=id=>page.waitForSelector('#'+id+'[aria-pressed=true]')
  const shot=name=>page.screenshot({path:'previews/orders-'+name+'.jpg',quality:90})
  await page.goto(new URL('./index.html',import.meta.url).href)
  await pressed('free')
  await key('Space')
  await page.click('#observe')
  await pressed('observe')
  await page.mouse.click(860,291,{button:'right'})
  await pressed('observe')
  await key('s')
  await pressed('observe')
  await shot('observe')
  await key('1')
  await pressed('free')
  await key('a')
  await page.waitForSelector('#tip:text("Modos distintos")')
  await key('v')
  await pressed('free')
  await key('2')
  await key('o')
  await page.click('#attack')
  await pressed('attack')
  await page.mouse.move(840,290)
  await shot('aim')
  await page.mouse.click(840,290)
  await pressed('free')
  await page.waitForSelector('#count:text("Avance de ataque")')
  await key('x')
  await key('Escape')
  await page.waitForSelector('#attack[aria-pressed=false]:enabled')
  await key('Escape')
  await page.waitForSelector('#attack:disabled')
  await key('2')
  for(const width of [1024,1141,1366,960]){
    await page.setViewportSize({width,height:720})
    const ok=await page.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect()
      return box('squads').right<box('commands').left&&box('observe').right<box('commands').right&&
        (box('board').right<box('squads').left||box('board').top>box('squads').bottom)
    })
    assert(ok,'Paneles a '+width)
  }
  assert.deepEqual(errors,[])
  console.log('Botones, teclas, modos mixtos, ataque, cancelación y tamaños de escritorio correctos')
}finally{await browser.close()}
