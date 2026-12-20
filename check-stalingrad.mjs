import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('previews',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1520,height:940}})
  const errors=[]
  p.on('pageerror',e=>{console.log(e.message.slice(0,450));errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(-640));errors.push(m.text())}})
  const shot=async id=>{
    await p.waitForTimeout(850)
    assert.equal(errors.length,0)
    await p.screenshot({path:'previews/stalingrado-'+id+'.jpg',quality:95})
    console.log(id)
  }
  await p.goto(new URL('./index.html?frente=normandia',import.meta.url).href,{timeout:120000})
  await p.waitForTimeout(2500)
  assert.equal(await p.locator('h1').textContent(),'Stalingrado')
  assert.equal(await p.locator('#fronts,[data-front]').count(),0)
  await shot('inicio')
  for(const [i,id] of ['enero','estacion','caidos'].entries()){
    await p.locator('#sectors button').nth(i).click()
    await shot(id)
  }
  // Return to Bravo, pick the roof of the flats and follow the squad inside.
  await p.keyboard.press('2')
  await p.locator('#speed').click()
  await p.mouse.click(910,615,{button:'right'})
  await p.waitForFunction(()=>document.querySelector('#tip').textContent.includes('En edificio'),null,{timeout:40000})
  await p.keyboard.press('f')
  await p.mouse.move(760,470)
  for(let i=0;i<4;i++)await p.mouse.wheel(0,-180)
  await p.mouse.move(190,230)
  const clock=()=>document.querySelector('#clock').textContent
  const start=await p.evaluate(clock)
  const seconds=s=>s.split(':').map(Number).reduce((a,b)=>a*60+b,0)
  await p.waitForFunction(t=>{
    const [min,sec]=document.querySelector('#clock').textContent.split(':').map(Number)
    return min*60+sec>=t
  },seconds(start)+5,{timeout:40000})
  await shot('interior')
  await p.mouse.click(760,110,{button:'right'})
  await p.waitForFunction(()=>!document.querySelector('#tip').textContent.includes('En edificio'),null,{timeout:5000})
  await p.locator('#sectors button').nth(1).click()
  await p.mouse.move(760,470)
  for(let i=0;i<9;i++)await p.mouse.wheel(0,180)
  await p.mouse.move(190,230)
  await shot('barrios')
  await p.keyboard.press('t')
  await p.locator('#showMap').click()
  await p.locator('#params button').getByText('Volga').click()
  await shot('volga')
  await p.locator('#showHome').click()
  for(let j=0;j<17;j++){
    const name=await p.locator('#subject').textContent()
    await shot('modelo-'+j)
    for(let n=0;n<3;n++)await p.locator('#damage').click()
    assert.equal(await p.locator('#subject').textContent(),name)
    await p.locator('#nextHome').click()
  }
  assert.equal(errors.length,0)
}finally{await browser.close()}
