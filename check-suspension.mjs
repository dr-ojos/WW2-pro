import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {vehicles,wheeled} from './src/operations.js'

// Load the same baked models, shaders and joints as the tactical renderer.
const app=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {vehicle} from './src/armor.js'
  import {discharge} from './src/muzzle.js'
  import {runningGear} from './src/running-gear.js'
  import {suspension,stepRide,fireTank} from './src/suspension.js'
  import {sites} from './src/world.js'
  import * as T from 'three'
  window.testRig={vehicle,runningGear,suspension,stepRide,fireTank,discharge,sites,T}
`},bundle:true,minify:true,write:false,loader:{'.bin':'binary','.jpg':'dataurl','.png':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:app.outputFiles[0].text})
  for(const kind of Object.keys(vehicles).filter(k=>!wheeled.includes(k))){
    const result=await page.evaluate(kind=>{
      const {T,vehicle,runningGear,stepRide,suspension,fireTank,discharge,sites}=window.testRig
      const check=(ok,msg)=>{if(!ok)throw Error(kind+' '+msg)}
      const tank=vehicle(kind),{rig,move}=runningGear(tank,kind)
      const {pins,sides,pitch}=rig
      const meshes=tank.children[0].children.filter(o=>o.isSkinnedMesh)
      const {bones}=meshes[0].skeleton,ids=new Set()
      for(const m of meshes){
        const a=m.geometry.attributes.skinIndex
        for(let j=0;j<a.count;j++)ids.add(a.getX(j))
      }
      check(ids.size===bones.length,'faltan piezas móviles')
      // One full loop returns each link to its exact starting position.
      for(const side of sides){
        const flat=new Float32Array(side.road.length)
        move(side,pins.length*pitch,flat)
        for(let i=0;i<pins.length;i++){
          const a=pins[i],b=pins[(i+1)%pins.length]
          check(Math.hypot(a[0]-b[0],a[1]-b[1])>.82*pitch,'pasadores solapados')
          const m=bones[side.start+i].matrixWorld.elements
          check(Math.abs(m[13])+Math.abs(m[14])+Math.abs(m[6])<1e-6,'cierre de cadena')
        }
        const d=pitch*.25
        move(side,d,flat)
        const bottom=pins.findIndex(([z,y])=>Math.abs(z)<.18&&y<.1)
        check(bottom>=0&&Math.abs(bones[side.start+bottom].matrixWorld.elements[14]+d)<.002,'dirección de cadena')
        for(const w of side.wheels){
          check(Math.abs(bones[w.id].matrixWorld.elements[6]-Math.sin(d/w.r))<1e-6,'giro de rueda')
        }
        flat.fill(.09)
        move(side,0,flat)
        const top=pins.findIndex(([z,y])=>Math.abs(z)<.2&&y>.6)
        const slack=['tiger','panther','cromwell','t34'].includes(kind)
        check(top>=0&&Math.abs(bones[side.start+top].matrixWorld.elements[13]-(slack?.09:0))<1e-5,'apoyo superior de la cadena')
      }
      // Climb the Volga bank, then stop on the flat plateau to fire.
      const u={kind,x:1392,z:252,yaw:Math.PI,travel:0}
      const root=new T.Group(),other=vehicle(kind,1)
      root.add(other)
      const draw=suspension(u,other)
      const sk=other.children[0].children.find(m=>m.isSkinnedMesh).skeleton
      check(sk!==meshes[0].skeleton,'esqueleto compartido')
      const matrix=w=>sk.bones[w.id].matrixWorld
      const axle=w=>new T.Vector3(0,w.y,w.z).applyMatrix4(matrix(w)).y-w.y
      const advance=()=>{stepRide(u,1/30);draw(root,1,true)}
      let range=0,tilt=0
      for(let i=0;i<65;i++){
        u.x-=.8;u.travel+=.8
        advance()
        const y=sides[0].road.map(axle)
        range=Math.max(range,Math.max(...y)-Math.min(...y))
        tilt=Math.max(tilt,Math.abs(other.rotation.x))
      }
      check(range>.025&&tilt>.08,'sin recorrido de suspensión')
      const [a,b]=sides.map(s=>s.road[0])
      u.yaw+=.15;advance()
      check(Math.abs(matrix(a).elements[6]-matrix(b).elements[6])>.01,'giro diferencial')
      for(let i=0;i<40;i++)advance()
      const stopped=matrix(a).clone()
      advance();check(matrix(a).equals(stopped),'ruedas en reposo')
      const mount=other.children[kind==='stug'?0:1]
      const barrel=mount.children.filter(o=>o.name==='gun-slide')
      const rest=other.rotation.clone()
      const muzzle=new T.Vector3().fromArray(other.userData.muzzle)
      check(barrel.length&&muzzle.z>2.7&&Math.abs(muzzle.x)<.13,'boca del cañón')
      for(const angle of kind==='stug'?[0]:[0,Math.PI/2]){
        u.aim=u.yaw+angle
        if(kind!=='stug')mount.rotation.y=-angle
        const shot=fireTank(u)
        check(shot.tip.distanceTo(mount.localToWorld(muzzle.clone()))<1e-5,'posición del disparo')
        check(Math.abs(shot.axis.length()-1)<1e-5,'dirección')
        u.firedAt=0
        for(let i=1;i<=45;i++){
          stepRide(u,1/30);draw(root,1,true,i/30)
          if(i===2){
            check(barrel.every(o=>o.position.z<-.3),'retroceso del tubo')
            const axis=angle?'z':'x'
            check(other.rotation[axis]<rest[axis]-.01,'impulso de suspensión')
            check(tank.getObjectByName('gun-slide').position.z===0,'retroceso compartido')
          }
        }
        check(barrel.every(o=>o.position.z===0)&&Math.abs(other.rotation.x-rest.x)+Math.abs(other.rotation.z-rest.z)<.001,'vuelta a reposo')
        check(shot.vent.length===7&&shot.vent[0].tip.distanceTo(shot.tip)>.35,'humo durante el retroceso')
        const sample=(t,tip=shot.tip)=>{
          let flash=0,smoke=0,dust=0
          discharge({...shot,tip,seed:42,total:2.5,life:2.5-t},0,(x,y,z,w,h,opacity)=>{
            check(Number.isFinite(x+y+z+w+h+opacity),'partículas inválidas')
            if(opacity>.015){if(h<w*.9)dust++;else smoke++}
          },()=>flash++,new T.PointLight())
          return {flash,smoke,dust}
        }
        const peak=sample(.02),cloud=sample(.22)
        check(peak.flash&&!peak.dust&&!cloud.flash&&cloud.smoke&&cloud.dust,'fases del disparo')
        check(!sample(.22,new T.Vector3(1650,24,sites[1].z)).dust,'polvo sobre el Volga')
        check(!sample(2.5).smoke,'humo persistente')
      }
      delete u.firedAt
      u.x=sites[1].x-82;u.z=sites[1].z;u.yaw=0
      for(let i=0;i<165;i++){
        u.x++;u.travel++;advance()
        check(Number.isFinite(root.position.y)&&Math.abs(other.rotation.x)<.65,'paso por la plaza')
      }
      return {kind,links:pins.length,wheels:sides[0].road.length,travel:range.toFixed(3),tip:muzzle.toArray().map(x=>x.toFixed(3))}
    },kind)
    console.log(result)
  }
  assert.deepEqual(errors,[])
  await page.close()
}finally{await browser.close()}
