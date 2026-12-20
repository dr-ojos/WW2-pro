import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const app=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {combatAudio} from './src/combat-audio.js'
  window.combatAudio=combatAudio
`},bundle:true,write:false,loader:{'.mp3':'binary'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text())})
  await page.addScriptTag({content:app.outputFiles[0].text})
  const order=['pole','wall','lamp','gate','sacks','cart','barrel','tree','bench','fence','boards','crate','sign','marker','brush',
    'fast','right','far','outside','mute']
  const result=await page.evaluate(async order=>{
    const hz=44100,slot=4
    const ctx=new OfflineAudioContext(2,hz*slot*order.length,hz)
    const mix=combatAudio(ctx,[])
    await mix.ready
    const view={center:{x:0,z:0},project:p=>({x:p.pan?950:500})}
    const suspends=order.map((_,i)=>ctx.suspend(slot*i+.035))
    const rendered=ctx.startRendering()
    for(const [i,test] of order.entries()){
      await suspends[i]
      const kind=i<15?test:'lamp'
      const p={x:test==='far'?250:test==='outside'?450:8,z:0,kind,pan:test==='right',
        duration:kind==='pole'?.68:.56,lines:kind==='pole'?[1]:[]}
      mix.event('crush',p,20,view,1000,test==='fast'?2:1)
      if(test==='mute')mix.update(false)
      await ctx.resume()
    }
    const buffer=await rendered
    const channels=[buffer.getChannelData(0),buffer.getChannelData(1)]
    function peak(channel,i,from=0,to=slot){
      const samples=channels[channel].subarray((slot*i+from)*hz,(slot*i+to)*hz)
      return samples.reduce((m,s)=>Math.max(m,Math.abs(s)),0)
    }
    const metrics=order.map((kind,i)=>({kind,l:peak(0,i),r:peak(1,i),landing:peak(0,i,.45,.95),early:peak(0,i,.23,.42)}))
    const pcm=new Int16Array(hz*2.5*2*6)
    for(let i=0;i<pcm.length;i++)pcm[i]=Math.round(32767*channels[i%2][Math.floor(i/(hz*5))*hz*slot+((i>>1)%(hz*2.5))])
    let data=''
    const bytes=new Uint8Array(pcm.buffer)
    for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return {metrics,pcm:btoa(data)}
  },order)
  assert.deepEqual(errors,[])
  const m=Object.fromEntries(result.metrics.map(r=>[r.kind,r]))
  for(const kind of order.slice(0,-2))assert(m[kind].r>.001&&m[kind].r<1,kind)
  assert(m.lamp.landing>.05&&m.fast.early>.05&&m.lamp.early<m.fast.early*.4)
  assert(m.right.r>m.right.l*2&&m.far.l<m.lamp.l*.3)
  assert(m.outside.r===0&&m.mute.r===0)
  console.table(result.metrics)
  const pcm=Buffer.from(result.pcm,'base64'),header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
  header.writeUInt32LE(44100,24);header.writeUInt32LE(176400,28)
  header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
  header.write('data',36);header.writeUInt32LE(pcm.length,40)
  await mkdir('previews',{recursive:true})
  await writeFile('previews/derribos.wav',Buffer.concat([header,pcm]))
}finally{await browser.close()}
