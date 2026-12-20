import {impactClips,impacts} from './impact-audio.js'
import garand1 from '../sonidos/garand-1.mp3'
import garand2 from '../sonidos/garand-2.mp3'
import field1 from '../sonidos/fusil-campo-1.mp3'
import field2 from '../sonidos/fusil-campo-2.mp3'
import bolt from '../sonidos/cerrojo.mp3'
import light from '../sonidos/ligera.mp3'
import strafe from '../sonidos/rafaga.mp3'
import heavy1 from '../sonidos/pesada-1.mp3'
import heavy2 from '../sonidos/pesada-2.mp3'
import blast1 from '../sonidos/granada-1.mp3'
import blast2 from '../sonidos/granada-2.mp3'
import distant from '../sonidos/granada-lejos.mp3'
import charge from '../sonidos/asalto.mp3'
import shout from '../sonidos/soldado.mp3'
import pain from '../sonidos/herido.mp3'
import cries from '../sonidos/auxilio.mp3'
import wind from '../sonidos/viento.mp3'
import front from '../sonidos/frente.mp3'
import artillery from '../assets/gun-far.mp3'
import {clamp,dist,random} from './world.js'
import {wallDistance} from './stalingrad-map.js'

const clips={...impactClips,garand1,garand2,field1,field2,bolt,light,strafe,heavy1,heavy2,
  blast1,blast2,distant,charge,shout,pain,cries,wind,front,artillery}

export function combatAudio(ctx,blocks){
  // Separate random stream and compressor. Engines and cannons keep their own mix.
  const rand=random(714),buffers={},voices=new Set()
  const ready=Promise.all(Object.entries(clips).map(async ([name,bytes])=>{
    try{buffers[name]=await ctx.decodeAudioData(bytes.slice().buffer)}
    catch(error){console.warn('No se pudo cargar el sonido',name,error)}
  }))
  const bus=ctx.createDynamicsCompressor()
  bus.threshold.value=-10;bus.knee.value=6;bus.ratio.value=9
  bus.attack.value=.002;bus.release.value=.16
  bus.connect(ctx.destination)
  let nextVoice=0,nextBlast=0,active=false
  const loops=new Map()

  function play(name,at,level,pan,rate=1,cutoff=18000,duration=Infinity,offset=0){
    const buffer=buffers[name]
    if(!buffer)return
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    const filter=ctx.createBiquadFilter(),balance=ctx.createStereoPanner()
    source.buffer=buffer;source.playbackRate.value=rate
    filter.frequency.value=Math.min(cutoff,ctx.sampleRate*.49);filter.Q.value=-3
    balance.pan.value=clamp(pan,-.92,.92)
    const end=at+Math.min(duration,(buffer.duration-offset)/rate)
    gain.gain.value=level
    gain.gain.setValueAtTime(level,Math.max(at,end-.064))
    gain.gain.linearRampToValueAtTime(0,end)
    source.connect(filter).connect(balance).connect(gain).connect(bus)
    const voice={source,gain,at}
    voices.add(voice)
    source.onended=()=>{gain.disconnect();voices.delete(voice)}
    source.start(at,offset)
    source.stop(end)
  }

  function stop({source,gain,at}){
    const t=ctx.currentTime
    if(at>=t){source.stop(t);return}
    gain.gain.cancelScheduledValues(t)
    gain.gain.setTargetAtTime(0,t,.006)
    source.stop(t+.04)
  }

  function update(enabled){
    const t=ctx.currentTime
    if(!enabled){
      if(active||voices.size){
        for(const v of voices)stop(v)
        for(const v of loops.values())stop(v)
        loops.clear();voices.clear()
      }
      active=false
      return
    }
    if(!active)nextBlast=t+4+rand()*4
    active=true
    // Different loop lengths and starting positions keep the two beds independent.
    for(const [name,level] of [['wind',.075],['front',.15]]){
      const buffer=buffers[name]
      if(!buffer||loops.has(name))continue
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      source.buffer=buffer;source.loop=true
      gain.gain.value=0;gain.gain.setTargetAtTime(level,t,.38)
      source.connect(gain).connect(bus)
      source.start(t,rand()*buffer.duration)
      source.onended=()=>gain.disconnect()
      loops.set(name,{source,gain})
    }
    if(t>=nextBlast){
      const side=rand()*1.4-.7
      play('artillery',t,.13,side,.78+rand()*.16,1050)
      if(rand()<.55)play('distant',t+1.2,.095,side,.71,820)
      nextBlast=t+9+rand()*13
    }
  }

  const impact=impacts(play)
  function event(type,p,detail,view,width,speed=1){
    const t=ctx.currentTime,d=dist(p,view.center)
    const explosive=type==='mine'||type==='grenade',hurt=type==='hurt',rifle=type==='shot'
    const radius=type==='crush'?390:explosive||type==='strafe'?1040:hurt?285:640
    if(d>=radius||hurt&&t<nextVoice)return
    // Limit overlapping rifle reports first, leaving room for bursts and impacts.
    if(voices.size>=(explosive?36:rifle?20:28))return
    const pan=clamp(view.project(p).x*2/width-1,-.88,.88)
    const level=(1-d/radius)/(1+d/164)
    const at=t+.65*d/(d+810),far=d/(d+170)
    const cutoff=850+14500/(1+(d/128)**2)
    if(type==='crush')return impact(p,detail,at,level,pan,cutoff,speed)
    const rate=.955+.09*rand()
    const urban=!!p.unit?.garrison||blocks.some(b=>b.hp&&Math.abs(b.x-p.x)<120&&
      Math.abs(b.z-p.z)<120&&wallDistance(b,p.x,p.z)<48)
    function report(name,volume,duration=Infinity,pitch=rate){
      play(name,at,level*volume,pan,pitch,cutoff,duration)
      const echo=(urban?.28:.085)+far*.18
      play(name,at+(urban?.084:.165)+.15*far,level*volume*echo,
        pan*.48+(pan<0?.37:-.37),pitch*.976,Math.min(3200,cutoff*.68),duration)
    }
    if(hurt){
      if(p.hp&&rand()>.25)return
      if(!p.hp&&p.state==='Herido')play('cries',at,.45*level,pan,rate,cutoff,1.86,rand()<.5?4.93:6.96)
      else play('pain',at,.55*level,pan,rate,cutoff)
      nextVoice=t+3+rand()*4
    }else if(rifle){
      const sniper=p.slot===3,field=sniper||(!p.unit?.garrison&&(p.team||rand()<.45))
      report(field?(rand()<.5?'field1':'field2'):(rand()<.5?'garand1':'garand2'),sniper?.35:.25)
      if(sniper&&d<160)play('bolt',at+.42/speed,.22*level,pan,rate,cutoff)
      if(p.unit&&p.slot===0&&d<230&&t>=nextVoice&&rand()<.32){
        play(rand()<.5?'charge':'shout',at+.13,.31*level,pan,rate,cutoff)
        nextVoice=t+6+rand()*5
      }
    }else if(type==='throw'||type==='bounce'){
      // Short metallic transients from the bolt recording, not a full reload.
      const toss=type==='throw'
      play('bolt',at,level*(toss?.24:.33),pan,toss?1.38:.76,Math.min(cutoff,toss?8500:2300),.17,toss?.024:.67)
    }else if(explosive){
      const name=rand()<.5?'blast1':'blast2'
      report(name,type==='mine'?.68:.58)
      play(name,at+.016,.38*level,pan,.68,220)
      play('distant',at+.21+.19*far,(.1+.55*far)*level,-pan*.4,.85,1600)
    }else if(type==='heavy'){
      report(detail>=6?'heavy2':'heavy1',.4,(detail*.133+.06)/speed)
    }else if(type==='burst'){
      report('light',.37,(.36+rand()*.24)/speed)
    }else if(type==='strafe'){
      report('strafe',.52,1.32/speed)
    }
  }
  return {ready,update,event}
}
