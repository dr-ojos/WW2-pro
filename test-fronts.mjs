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
  const g=battle()
  g.bases.forEach((b,i)=>g.order(g.units.filter(u=>!u.team&&u.group===i),b))
  for(let j=0;j<7500&&!g.result;j++)g.step(1/30)
  console.log(front.name,g.result,g.time.toFixed(1))
  assert.equal(g.result,'Victoria')
}
