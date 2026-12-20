import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {battle} from './src/battle.js'
import {vehicles,wheeled} from './src/operations.js'

// Fire in the simulation and check that the world-space muzzle is passed on
// once, separately from the generic explosion used for destroyed vehicles.
const calls=[],sim=battle(undefined,(...args)=>calls.push(args))
const gun=sim.units[8],target=sim.units[13]
const tip={x:gun.x+9,z:gun.z,y:5}
sim.fireStep=()=>({tip})
sim.step(1/30)
Object.assign(gun,{target,aim:Math.atan2(target.z-gun.z,target.x-gun.x),cd:0})
sim.step(1/30)
assert.deepEqual(calls.filter(([type,u])=>type==='cannon'&&gun===u),[['cannon',gun,tip]])

const app=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {cannonAudio} from './src/cannon-audio.js'
  window.cannonAudio=cannonAudio
`},bundle:true,minify:true,write:false,loader:{'.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  page.on('console',m=>console.log(m.text()))
  await page.addScriptTag({content:app.outputFiles[0].text})
  const kinds=Object.keys(vehicles).filter(k=>!wheeled.includes(k))
  const clips=await page.evaluate(async kinds=>{
    const check=(v,m)=>{if(!v)throw Error(m)}
    const hz=44100
    async function render(kind,d=15,pan=0,mute=false){
      const ctx=new OfflineAudioContext(2,4*hz,hz)
      const mix=cannonAudio(ctx)
      await mix.ready
      const view={center:{x:0,z:0},project:()=>({x:500*(1+pan)})}
      check(mix.fire({kind,id:8,firedAt:1},{x:d,z:0},view,1000),kind)
      if(mute)mix.stop()
      const data=await ctx.startRendering()
      const left=data.getChannelData(0),right=data.getChannelData(1)
      function rms(from,to,ch=left){
        const start=Math.round(from*hz),end=Math.round(to*hz)
        let power=0
        for(let i=start;i<end;i++)power+=ch[i]**2
        return Math.sqrt(power/(end-start))
      }
      const start=left.findIndex(v=>Math.abs(v)>.001)/hz
      const peak=left.reduce((p,s)=>Math.max(p,Math.abs(s)),0)
      const direct=rms(start,start+.12),late=rms(start+1.1,start+2.4)
      return {left,right,start,peak,direct,late,rms}
    }
    function encode(clip){
      const samples=new Int16Array(clip.left.length*2)
      for(let i=0;i<clip.left.length;i++){
        samples[i*2]=clip.left[i]*32767
        samples[i*2+1]=clip.right[i]*32767
      }
      const bytes=new Uint8Array(samples.buffer)
      let str=''
      for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
      return btoa(str)
    }
    const clips={}
    for(const kind of kinds){
      const near=await render(kind),far=await render(kind,560)
      check(near.peak>.1&&near.peak<1&&near.start<.045,kind+' ataque')
      check(far.start>near.start+.24&&far.direct<near.direct*.48,kind+' propagación')
      check(far.late>.00015&&far.late/far.direct>near.late/near.direct,kind+' eco')
      check(far.rms(3.96,4)<.00001,kind+' final')
      console.log(kind,'ms',Math.round(1000*near.start),Math.round(1000*far.start),'RMS',near.direct.toFixed(3),far.direct.toFixed(3),'eco',far.late.toFixed(4))
      if(['sherman','panther','t34','tiger','is2'].includes(kind))clips[kind]=encode(near)
      if(kind==='tiger')clips.far=encode(far)
    }
    const right=await render('tiger',70,.75)
    check(right.rms(0,.2,right.right)>right.rms(0,.2)*2,'panorámica')
    check((await render('tiger',560,0,true)).peak===0,'silenciar ecos pendientes')
    check((await render('tiger',1600)).peak===0,'límite de audición')
    return clips
  },kinds)
  if(process.argv.includes('--preview')){
    await mkdir('previews',{recursive:true})
    for(const [name,bytes] of Object.entries(clips)){
      const pcm=Buffer.from(bytes,'base64'),header=Buffer.alloc(44)
      header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8)
      header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
      header.writeUInt32LE(44100,24);header.writeUInt32LE(44100*4,28)
      header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
      header.write('data',36);header.writeUInt32LE(pcm.length,40)
      await writeFile('previews/cannon-'+name+'.wav',Buffer.concat([header,pcm]))
    }
  }
}finally{await browser.close()}
