import start from '../assets/tank-start.mp3'
import run from '../assets/tank-run.mp3'
import {clamp,dist} from './world.js'

// Shared recordings, with a slower register for the heavier vehicles.
const pitch={cromwell:1.1,is2:.69,sherman:.96,churchill:.77,t34:1.04,panzer:.99,panther:.86,tiger:.72,stug:.92}
export function tankAudio(ctx){
  const voices=new Map(),heard=new WeakMap()
  let ignition,rolling
  Promise.all([start,run].map(bytes=>ctx.decodeAudioData(bytes.slice().buffer)))
    .then(buffers=>{[ignition,rolling]=buffers})
    .catch(error=>console.warn('No se pudo cargar el sonido de los blindados',error))

  function begin(u,age){
    const filter=ctx.createBiquadFilter(),volume=ctx.createGain(),pan=ctx.createStereoPanner()
    filter.type='lowpass'
    volume.gain.value=0
    filter.connect(volume).connect(pan).connect(ctx.destination)
    const sources=[]
    function play(buffer,loop,rate,level,offset){
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      source.buffer=buffer;source.loop=loop;source.playbackRate.value=rate
      gain.gain.value=level
      source.connect(gain).connect(filter)
      source.start(0,offset)
      sources.push(source)
      return source
    }
    const rate=pitch[u.kind]*(.98+.01*(u.id%5))
    // Returning from pause or crossing the audible radius isn't a new start.
    const fresh=age<.5&&heard.get(u)!==u.driveSince
    heard.set(u,u.driveSince)
    const motor=play(rolling,true,rate*(fresh?.74:1),.84,(u.id*.717+age*rate)%rolling.duration)
    if(fresh)play(ignition,false,rate,.65,0)
    return {pan,filter,volume,rate,motor,since:u.driveSince,stop(coast){
      const t=ctx.currentTime
      if(coast){
        motor.playbackRate.setTargetAtTime(rate*.58,t,.11)
        filter.frequency.setTargetAtTime(620,t,.105)
      }
      volume.gain.setTargetAtTime(0,t,coast?.102:.025)
      for(const s of sources)s.stop(t+(coast?.52:.15))
      motor.onended=()=>pan.disconnect()
    }}
  }
  return (game,view,active)=>{
    if(!rolling)return
    const close=[]
    if(active)for(const u of game.units){
      if(!u.tank||u.truck||!u.hp||!u.visible||!u.moving||!u.fuel||!u.throttle)continue
      const d=dist(u,view.center)
      if(d<390)close.push({u,d})
    }
    close.sort((a,b)=>a.d-b.d)
    const audible=close.slice(0,4)
    for(const [u,voice] of voices){
      if(voice.since!==u.driveSince||!audible.some(a=>a.u===u)){
        voice.stop(active&&u.visible&&u.hp>0&&!u.moving);voices.delete(u)
      }
    }
    const t=ctx.currentTime
    for(const {u,d} of audible){
      const age=game.time-u.driveSince
      if(!voices.has(u))voices.set(u,begin(u,age))
      const voice=voices.get(u)
      const range=(1-d/390)/(1+d/124)
      const level=.42*range*clamp(360/view.span,.27,1)/Math.sqrt(audible.length)
      const x=view.project(u).x/innerWidth*2-1
      voice.pan.pan.setTargetAtTime(clamp(x,-.88,.88),t,.09)
      voice.filter.frequency.setTargetAtTime(780+range*4950,t,.1)
      voice.volume.gain.setTargetAtTime(level*(.67+.33*u.throttle),t,.07)
      voice.motor.playbackRate.setTargetAtTime(voice.rate*(.68+.23*u.throttle+.09*Math.exp(-age*2)),t,.17)
    }
  }
}
