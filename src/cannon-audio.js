import short75 from '../assets/gun-75.mp3'
import long75 from '../assets/gun-75-long.mp3'
import soviet85 from '../assets/gun-85.mp3'
import heavy88 from '../assets/gun-88.mp3'
import heavy122 from '../assets/gun-122.mp3'
import distant from '../assets/gun-far.mp3'
import {clamp,dist} from './world.js'

// Recording, tuning and level per gun. The two 75 mm mixes distinguish
// the shorter Allied guns from the longer German barrels.
const profiles={
  sherman:[0,1,.82],churchill:[0,.96,.82],cromwell:[0,1.04,.81],
  panzer:[1,1.03,.84],stug:[1,.98,.84],panther:[1,.94,.9],
  t34:[2,1,.87],tiger:[3,1,.91],is2:[4,1,.97]
}
export function cannonAudio(ctx){
  const bus=ctx.createDynamicsCompressor()
  bus.threshold.value=-9;bus.knee.value=7;bus.ratio.value=8
  bus.attack.value=.002;bus.release.value=.21
  bus.connect(ctx.destination)
  const voices=new Set()
  let buffers,serial=0
  const ready=Promise.all([short75,long75,soviet85,heavy88,heavy122,distant]
    .map(bytes=>ctx.decodeAudioData(bytes.slice().buffer)))
    .then(decoded=>{buffers=decoded})
    .catch(error=>{buffers=null;console.warn('No se pudo cargar el sonido de los cañones',error)})

  function play(profile,d,pan,seed){
    // Preserve the closest reports if multiple fronts fire simultaneously.
    if(voices.size>=14){
      let farthest
      for(const v of voices)if(!farthest||v.d>farthest.d)farthest=v
      if(d>farthest.d)return
      farthest.stop()
    }
    const [index,pitch,level]=profile
    const far=d/(d+280),air=1/(1+(d/220)**1.6)
    const rate=pitch*(1+.023*Math.sin(seed*1.84))
    const gain=level*(1-d/1600)/(1+d/325)
    // Compress propagation time to the tactical scale, in audio seconds.
    const arrival=ctx.currentTime+.76*d/(d+820)
    const output=ctx.createGain(),sources=[]
    output.gain.value=gain
    output.connect(bus)
    const voice={d,stop(){
      voices.delete(voice)
      const now=ctx.currentTime
      output.gain.setTargetAtTime(0,now,.006)
      for(const source of sources)source.stop(now+.035)
    }}
    voices.add(voice)
    let remaining=0
    function layer(buffer,delay,tuning,volume,cutoff,x){
      const sound=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
      const trim=ctx.createGain(),balance=ctx.createStereoPanner()
      sound.buffer=buffer;sound.playbackRate.value=tuning
      filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=-3
      trim.gain.value=volume;balance.pan.value=clamp(x,-.94,.94)
      sound.connect(filter).connect(trim).connect(balance).connect(output)
      sources.push(sound);remaining++
      sound.onended=()=>{
        if(--remaining===0){output.disconnect();voices.delete(voice)}
      }
      sound.start(arrival+delay)
    }
    const gun=buffers[index]
    layer(gun,0,rate,1-.38*far,610+air*14600,pan)
    // A real range recording fills the space between the two softer,
    // offset reflections. Its contribution grows relative to the direct hit.
    layer(buffers[5],.041+.09*far,.9*rate,.115+.51*far,1750+air*2350,pan*.64)
    const wall=Math.sin(seed*.61),side=wall>0?1:-1
    layer(gun,.169+.17*far+.026*wall,rate*.965,.19+.22*far,940+air*2050,pan*.42-side*.48)
    layer(gun,.41+.29*far-.048*wall,rate*.924,.09+.18*far,510+air*1070,pan*.32+side*.61)
  }
  function fire(unit,origin,view,width){
    const profile=profiles[unit.kind]
    if(!profile||buffers===null)return false
    const d=dist(origin,view.center)
    if(d>=1600)return true
    const pan=clamp(view.project(origin).x*2/width-1,-.88,.88)
    const seed=unit.id*13+unit.firedAt*17
    if(buffers)play(profile,d,pan,seed)
    else{
      const ticket=serial
      ready.then(()=>{if(buffers&&ticket===serial)play(profile,d,pan,seed)})
    }
    return true
  }
  function stop(){
    serial++
    for(const voice of voices)voice.stop()
  }
  return {ready,fire,stop}
}
