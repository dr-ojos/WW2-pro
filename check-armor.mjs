import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {vehicles,orders,guns} from './src/operations.js'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1580,height:950}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,1500))}})
  await page.goto(new URL('./index.html',import.meta.url).href,{timeout:120000})
  await page.waitForTimeout(1400)
  assert.equal(errors.length,0)
  await page.keyboard.press('t')
  const shot=async kind=>{
    await page.waitForTimeout(450)
    await page.screenshot({path:'previews/blindado-'+kind+'.jpg',quality:96})
    console.log(kind)
    assert.equal(errors.length,0)
  }
  const kinds=await page.locator('#tankModel option').evaluateAll(os=>os.map(o=>o.value))
  assert.deepEqual([...kinds].sort(),Object.keys({...vehicles,...guns}).sort())
  for(const kind of kinds){
    await page.locator('#tankModel').selectOption(kind)
    assert.equal(await page.inputValue('#tankModel'),kind)
    await shot(kind)
    if(['sherman','truck','jeep','qf25'].includes(kind)){
      await page.locator('#crewView').click()
      await shot('tripulacion-'+kind)
      await page.locator('#crewView').click()
    }
  }
  // Verify independent settings, including switching from one side to the other.
  await page.locator('#art-wear').fill('0')
  await page.locator('#showUS').click()
  assert.notEqual(await page.inputValue('#art-wear'),'0')
  await page.locator('#showDE').click()
  assert.equal(await page.inputValue('#art-wear'),'0')
  await page.locator('#apply').click()
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('vado-art-v1')))
  assert.equal(saved.stug.wear,0)
  // An older export should load without losing its colours.
  const {sherman,panzer,...rest}=saved
  const old={...rest,sherman:{...sherman,paint:'#122334'},panzer}
  for(const k of kinds)if(!['sherman','panzer'].includes(k))delete old[k]
  await page.keyboard.press('t')
  await page.locator('#choose').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))})
  await page.waitForFunction(()=>document.querySelector('#feedback').textContent==='Diseño cargado.')
  await page.locator('#tankModel').selectOption('sherman')
  assert.equal(await page.inputValue('#art-paint'),'#122334')
  await page.locator('#cancel').click()
  await page.keyboard.press('Space')
  for(const [id,x,y] of [['m2a1',624,220],['zis3',457,220],['pak',723,624],['truck'],['zis5'],['jeep']]){
    await page.keyboard.press('b')
    await page.locator('[data-order="'+id+'"]').click()
    if(x)await page.mouse.click(x,y)
    assert.match(await page.textContent('#alert'),/construcción|posición/,id)
  }
  await page.mouse.move(790,475)
  for(let i=0;i<8;i++)await page.mouse.wheel(0,-220)
  await shot('despliegue')
  // Watch a battery finish construction on the actual battlefield.
  await page.reload({timeout:120000})
  await page.keyboard.press('Space')
  await page.keyboard.press('b')
  await page.locator('[data-order="m2a1"]').click()
  await page.mouse.click(624,220)
  assert.match(await page.textContent('#alert'),/construcción/)
  await page.locator('#speed').click()
  await page.keyboard.press('Space')
  await page.mouse.move(624,220)
  for(let i=0;i<10;i++)await page.mouse.wheel(0,-220)
  await page.waitForFunction(()=>document.querySelector('#clock').textContent>='00:12',null,{timeout:60000})
  await shot('dotacion')
  await page.close()

  const gallery=await browser.newPage({viewport:{width:1604,height:Math.ceil(kinds.length/2)*448}})
  const url=new URL('./previews/blindados.html',import.meta.url)
  const cards=kinds.map(kind=>`
    <figure><img src="blindado-${kind}.jpg" alt="">
      <figcaption>${orders[kind]?.[0]??vehicles[kind]?.[0]??'Sherman en Normandía'}</figcaption></figure>`).join('')
  await writeFile(url,`<!doctype html><html lang="es"><meta charset="utf-8"><title>Blindados · Frente del Río</title>
  <style>
    body{margin:0;background:#181f1c;display:grid;grid-template-columns:800px 800px;gap:4px}
    figure{margin:0;position:relative;width:800px;height:444px;overflow:hidden}
    img{width:1128px;position:absolute;left:-25px;top:-125px}
    figcaption{position:absolute;top:15px;left:22px;color:#f8eacb;font:bold 23px Georgia;text-shadow:0 1px 5px black}
  </style>${cards}</html>`)
  await gallery.goto(url.href)
  await gallery.screenshot({path:'previews/blindados.jpg',quality:96})
  await gallery.setViewportSize({width:1566,height:883})
  await gallery.evaluate(ids=>{
    const cards=[...document.querySelectorAll('figure')]
    document.body.replaceChildren(...ids.map(id=>cards.find(el=>el.querySelector('img').src.endsWith('-'+id+'.jpg'))))
    document.body.style.gridTemplateColumns='repeat(3,800px)'
    document.body.style.zoom=.65
    document.querySelectorAll('figcaption').forEach(c=>c.style.fontSize='31px')
  },['jeep','truck','zis5','cromwell','is2','pak','zis3','m2a1','qf25'])
  await gallery.screenshot({path:'previews/parque-movil.jpg',quality:97})
}finally{await browser.close()}
