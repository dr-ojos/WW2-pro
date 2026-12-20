import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import {vehicles,guns,orders} from './src/operations.js'
import assert from 'node:assert/strict'
await mkdir('previews',{recursive:true})
const js=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {vehicle,finish} from './src/armor.js'
import {crewView} from './src/crew.js'
import {figure,demonstrate} from './src/infantry.js'
import {stature} from './src/scale.js'
import {seats} from './src/transport.js'
import {defaults} from './src/studio.js'
finish(defaults)
import {guns} from './src/operations.js'
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1.65,.03,100)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(990,600)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
document.body.append(renderer.domElement)
scene.background=new T.Color(0x363e3c)
const sun=new T.DirectionalLight(0xfff1d3,3.25)
sun.position.set(-3,7,4)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.0025;sun.shadow.bias=-.000035
sun.shadow.camera.far=20
sun.shadow.camera.updateProjectionMatrix()
const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshStandardMaterial({color:0x565a4e}))
floor.rotation.x=-Math.PI/2;floor.position.y=-.002;floor.receiveShadow=true
scene.add(sun,floor,new T.HemisphereLight(0xe5f0ff,0xb5a284,1.62))
window.unitScale=kind=>{
 const unit=vehicle(kind,0,true),soldier=figure(2,true)
 const jeep=kind==='jeep',truck=kind==='truck'||kind==='zis5'
 const width=jeep?5.42:truck?8.31:9.64
 const camera=new T.OrthographicCamera(-width/2,width/2,width/3.3,-width/3.3,.03,80)
 const point=new T.Vector3(0,jeep?1.12:1.23,.47)
 camera.position.set(-14,2.2,4.7).add(point)
 camera.lookAt(point)
 unit.scale.setScalar(1)
 unit.userData.crew(2.91)
 soldier.scale.setScalar(stature(0))
 demonstrate(soldier,'idle',.84)
 soldier.rotation.y=-.78
 soldier.position.set(-.74,0,jeep?2.155:truck?3.61:4.23)
 scene.add(unit,soldier)
 scene.updateMatrixWorld()
 renderer.render(scene,camera)
 const jpg=renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
 const measures={}
 function measure(mesh){
   const v=new T.Vector3()
   let max=-Infinity,min=Infinity
   const idx=mesh.geometry.index
   for(let j=0;j<idx.count;j++){
     const i=idx.getX(j),joint=mesh.geometry.attributes.skinIndex.getX(i)
     if(joint===16||joint===3)continue
     mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
     min=Math.min(min,v.y);max=Math.max(max,v.y)
   }
   measures[mesh.name]=[+min.toFixed(3),+max.toFixed(3)]
 }
 measure(soldier)
 unit.getObjectByName('Tripulación').traverse(o=>{if(o.isSkinnedMesh)measure(o)})
 unit.userData.dismiss();soldier.userData.dispose()
 scene.remove(unit,soldier)
 return {jpg,measures}
}
window.inspectCrew=(kind,id,cycle,reverse,wheels)=>{
 sun.position.z=guns[kind]&&!reverse?-4:4
 const unit=vehicle(kind,id,true)
 unit.scale.setScalar(1)
 scene.add(unit)
 const group=unit.getObjectByName('Tripulación'),men=group.children.filter(o=>o.isSkinnedMesh)
 const riders=unit.getObjectByName('Pasajeros')?.children||[]
 if(riders.length!==(seats[kind]||0))throw Error('Ocupación de '+kind)
 const t=guns[kind]?.reload||4
 let worst=1,joint=''
 for(let i=0;i<=30;i++){
   unit.userData.crew(i*t/30)
   for(const m of [...men,...riders])for(const j of [4,5,7,8,9,10,12,13]){const d=m.userData.pose.matrices[j].determinant();if(d>worst){worst=d;joint=m.name+' '+j+' frame '+i}}
 }
 unit.userData.crew(t*cycle)
 const point=new T.Vector3()
 crewView(unit,kind,point,cam.position,reverse)
 if(reverse&&unit.userData.hatch)cam.position.set(-1.55,.94,2.05).add(point)
 if(wheels){
   point.set(0,.58,0)
   cam.position.set(-5.1,1.42,2.96).multiplyScalar(kind==='jeep'?.89:kind==='truck'?1.53:1.81).add(point)
 }
 cam.lookAt(point)
 renderer.render(scene,cam)
 const jpg=renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
 unit.userData.dismiss()
 scene.remove(unit)
 const live=vehicle(kind,id),team=live.getObjectByName('Tripulación')
 const troops=team.children.filter(o=>o.isSkinnedMesh)
 if(team.visible||troops.some((m,i)=>m.skeleton===men[i].skeleton))throw Error('Tripulación compartida')
 live.userData.crew(t,{hp:100,left:1},2)
 if(team.visible)throw Error('Construcción')
 live.userData.crew(t,{hp:100,left:0,moving:true},2)
 const low=team.visible&&troops.every(m=>m.geometry.attributes.position.count<15000)
 if(guns[kind]){
   if(team.children.at(-1).visible)throw Error('Recarga sin disparo')
   live.userData.crew(1.45*t,{hp:100,firedAt:t},10)
   if(!team.children.at(-1).visible)throw Error('Sin proyectil')
 }
 if(riders.length){
   const seats=live.getObjectByName('Pasajeros')
   if(seats.visible)throw Error('Pasajeros fantasma')
   const mounts=Array.from({length:kind==='jeep'?1:riders.length},(_,i)=>({yaw:kind==='jeep'?.12:(i%2?-1:1)*1.57,pitch:.04,raised:1,shotAt:t+.21}))
   live.userData.crew(t+.22,{hp:100,passengers:riders.length,mounts},10)
   if(mounts.some(w=>!w.muzzle||!Number.isFinite(w.muzzle.y)||w.muzzle.y<4))throw Error('Boca de fuego sin alinear')
   live.userData.crew(t+.5,{hp:100,passengers:riders.length,transfer:{board:false,start:t}},10)
   if(!seats.visible)throw Error('Desembarque invisible')
 }
 live.userData.crew(t*2,{hp:0},2)
 if(team.visible)throw Error('Baja')
 live.userData.dismiss()
 if(team.parent)throw Error('Tripulación sin retirar')
 return {jpg,joint,count:men.length,worst,low}
}`},loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl','.mp3':'binary'},bundle:true,minify:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>{errors.push(e);console.error(e)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,600))}})
 await page.setContent('<style>body{margin:0}</style>')
 await page.addScriptTag({content:js.outputFiles[0].text})
 await page.waitForTimeout(450)
 const wheels=process.argv[2]==='wheels'
 if(wheels){
   for(const kind of ['jeep','truck','sherman']){
     const {jpg}=await page.evaluate(k=>inspectCrew(k,0,.43,false,true),kind)
     await writeFile('previews/wheels-'+kind+'.jpg',Buffer.from(jpg,'base64'))
   }
   assert.equal(errors.length,0)
 }
 const mounted=process.argv[2]==='mounted'
 if(mounted||!process.argv[2]){
   for(const k of ['jeep','truck','zis5','sherman']){
     const {jpg,measures}=await page.evaluate(k=>unitScale(k),k)
     console.log(k,measures)
     const [sole,helmet]=measures['Fusilero · EE. UU.']
     assert(Math.abs(sole)<.015&&helmet>1.68&&helmet<1.78)
     if(k==='jeep'){
       assert(measures.Conductor[1]<1.79)
       assert(measures['Artillero M2'][1]<2.24)
     }
     if(k==='truck'||k==='zis5'){
       assert(measures.Conductor[1]<2.09)
       for(const [name,[feet,head]] of Object.entries(measures))if(name.startsWith('Pasajero')){
         assert(Math.abs(feet-1.1)<.02&&head<2.65)
       }
     }
     await writeFile('previews/medidas-'+k+'.jpg',Buffer.from(jpg,'base64'))
   }
   assert.equal(errors.length,0)
 }
 const kinds=wheels?[]:mounted?['jeep','truck','zis5']:process.argv.length>2?process.argv.slice(2):['jeep','truck','zis5','m2a1','pak','zis3','qf25',...Object.keys(vehicles).filter(k=>vehicles[k][4])]
 for(const kind of kinds){
   for(const reverse of [false,true]){
     const {jpg,joint,count,worst,low}=await page.evaluate(([k,r])=>inspectCrew(k,r?1:0,r?(k==='jeep'?.759:k==='truck'||k==='zis5'?.79:.19):.43,r),[kind,reverse])
     await writeFile('previews/crew-'+kind+(reverse?'-b':'')+'.jpg',Buffer.from(jpg,'base64'))
     console.log(kind,reverse,count,worst.toFixed(3))
     assert.equal(count,guns[kind]?2:1);assert(low&&worst<1.08,joint);assert.equal(errors.length,0)
   }
 }
 if(!process.argv[2]||mounted){
   const {jpg}=await page.evaluate(()=>inspectCrew('jeep',0,.43,false,true))
   await writeFile('previews/wheels-jeep.jpg',Buffer.from(jpg,'base64'))
   const cards=['jeep','truck','zis5','sherman','pak','zis3','m2a1','qf25'].map(k=>`<figure><img src="crew-${k}.jpg"><figcaption>${(vehicles[k]??orders[k])[0]}</figcaption></figure>`).join('')
   const url=new URL('./previews/tripulacion.html',import.meta.url)
   await writeFile(url,`<!doctype html><meta charset="utf-8"><style>body{margin:0;display:grid;grid-template-columns:repeat(2,660px);gap:4px;background:#161b19}figure{position:relative;margin:0}img{width:660px;display:block}figcaption{position:absolute;bottom:0;width:100%;padding:40px 18px 15px;box-sizing:border-box;color:#ffe9c6;background:linear-gradient(transparent,#1119);font:bold 21px Georgia}</style>${cards}`)
   await page.setViewportSize({width:1324,height:1612})
   await page.goto(url.href)
   await page.screenshot({path:'previews/tripulacion.jpg',quality:97})
   await page.setViewportSize({width:1324,height:1208})
   await page.evaluate(async list=>{
     const cards=[...document.querySelectorAll('figure')]
     document.body.replaceChildren(...list.map(([file,title],i)=>{
       const card=cards[i]
       card.querySelector('img').src=file
       card.querySelector('figcaption').textContent=title
       return card
     }))
     await Promise.all([...document.images].map(im=>im.decode()))
   },[['crew-jeep-b.jpg','Willys MB · artillero de la M2'],['crew-truck-b.jpg','Opel Blitz · tiro desde la caja'],
       ['crew-zis5-b.jpg','ZiS-5V · cobertura lateral'],['crew-pak-b.jpg','PaK 40 · freno de boca'],
       ['crew-m2a1-b.jpg','M2A1 · tubo y escudo'],['crew-zis3.jpg','ZiS-3 · recámara y mandos']])
   await page.screenshot({path:'previews/transporte.jpg',quality:97})
   await page.setViewportSize({width:1324,height:804})
   await page.evaluate(async()=>{
     const cards=[...document.querySelectorAll('figure')]
     document.body.replaceChildren(...cards.slice(0,4))
     cards[3].querySelector('img').src='wheels-jeep.jpg'
     cards[3].querySelector('figcaption').textContent='Willys MB · ruedas y sombra de contacto'
     await Promise.all([...document.images].map(im=>im.decode()))
   })
   await page.screenshot({path:'previews/fuego-a-bordo.jpg',quality:97})
   await page.evaluate(async()=>{
     const cards=[...document.querySelectorAll('figure')]
     for(const [i,k] of ['jeep','truck','zis5','sherman'].entries()){
       cards[i].querySelector('img').src='medidas-'+k+'.jpg'
       cards[i].querySelector('figcaption').textContent=['Willys MB','Opel Blitz','ZiS-5V','M4 Sherman'][i]
     }
     await Promise.all([...document.images].map(im=>im.decode()))
   })
   await page.screenshot({path:'previews/proporcion.jpg',quality:97})
 }
}finally{await browser.close()}
