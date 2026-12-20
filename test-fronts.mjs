import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
if(!process.argv[2]){
  for(const id of ['normandia','ardenas','este','africa']){
    const run=spawnSync(process.execPath,[process.argv[1],id],{stdio:'inherit'})
    assert.equal(run.status,0,id)
  }
}else{
  const id=process.argv[2]
  globalThis.location={search:'?frente='+id}
  const {battle}=await import('./src/battle.js')
  const {front}=await import('./src/theaters.js')
  assert.equal(front.id,id)
  const {Scene,Vector3}=await import('three')
  const {daylight}=await import('./src/daylight.js')
  const {frame}=await import('./src/camera.js')
  const {altitude,river,houses,sites}=await import('./src/world.js')
  // The ridge field must leave both quiet areas and distinct breaks of slope.
  let flat=0,steep=0,count=0
  const camera=frame({x:0,z:0},330,1440,900)
  for(let z=-1170;z<1200;z+=30)for(let x=-1770;x<1800;x+=30){
    if(Math.abs(x-river(z))<190)continue
    const h=altitude(x,z),east=altitude(x+6,z),south=altitude(x,z+6)
    const slope=Math.hypot(h-east,h-south)/6
    if(slope<.06)flat++
    if(slope>.38)steep++
    count++
    assert(Math.abs(altitude(x+2,z+2)-(h+east+south)/3)<1e-5)
    const q=camera.project({x,z}),picked=camera.ground(q.x,q.y)
    assert(Math.hypot(picked.x-x,picked.z-z)<.01)
  }
  assert(flat>count*.08&&steep>count*.04)
  for(const {x,z,w,h} of houses)for(const dx of [-.45,.45])for(const dz of [-.45,.45]){
    assert(Math.abs(altitude(x+w*dx,z+h*dz)-altitude(x,z))<1)
  }
  for(const site of sites)for(const dx of [-95,0,95])for(const dz of [-25,0,25]){
    assert.equal(altitude(site.bridge+dx,site.z+dz),0)
  }
  const scene=new Scene(),light=daylight(scene),{sun}=light
  light.apply({light:'#fff2de',power:3,ambient:1.4,fog:1})
  for(const span of [46,330,1800]){
    const center={x:-305,z:2}
    const layout=frame(center,span,1440,900)
    function projectShadow(){
      light.update(center,layout)
      scene.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
      return new Vector3(-305,0,2).applyMatrix4(sun.shadow.matrix).multiplyScalar(sun.shadow.mapSize.x)
    }
    const before=projectShadow()
    for(const x of [0,1440])for(const y of [0,900]){
      const p=layout.ground(x,y)
      assert(sun.shadow.getFrustum().containsPoint(new Vector3(p.x,altitude(p.x,p.z),p.z)))
    }
    // Panning by a fraction of a world unit must move the shadow map by
    // whole texels, even when the focus rises on a slope.
    center.x+=.47;center.z+=.31
    layout.elevation=altitude(center.x,center.z)
    const delta=projectShadow().sub(before)
    for(const v of [delta.x,delta.y])assert(Math.abs(v-Math.round(v))<1e-6)
  }
  const g=battle()
  g.bases.forEach((b,i)=>g.order(g.units.filter(u=>!u.team&&u.group===i),b))
  for(let j=0;j<7500&&!g.result;j++)g.step(1/30)
  console.log(front.name,g.result,g.time.toFixed(1))
  assert.equal(g.result,'Victoria')
}
