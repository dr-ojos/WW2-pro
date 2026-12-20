// Extract root-relative controls. Source files and attribution in MOTION.md.
import {AnimationMixer,LoopOnce,Vector3,MathUtils} from 'three'
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const [archive,run,walk]=process.argv.slice(2)
const out={},clamp=MathUtils.clamp
const round=x=>Math.round(x*1000)/1000
function extract(file,first,last,yaw){
  const style=file===run||file===walk
  const src=style?readFileSync(file,'utf8'):execFileSync('unzip',['-p',archive,'Male1_'+file+'.bvh'],{encoding:'utf8',maxBuffer:2e7})
  const {clip,skeleton}=new BVHLoader().parse(src)
  if(!clip.validate()||!clip.tracks.every(t=>t.values.every(Number.isFinite)))throw Error('Invalid '+file)
  const root=skeleton.bones[0],mixer=new AnimationMixer(root)
  const action=mixer.clipAction(clip)
  action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.play()
  const frames=[]
  for(let i=first;i<=last;i++){
    mixer.setTime(i/30)
    root.updateMatrixWorld(true)
    const pos=name=>skeleton.getBoneByName(name).getWorldPosition(new Vector3())
    const hip=pos('Hips'),s=Math.sin(yaw),c=Math.cos(yaw)
    function local(name){
      const {x,y,z}=pos(name).sub(hip)
      return {x:x*s-z*c,y:y+hip.y,z:x*c+z*s}
    }
    const legs=['Left','Right'].map(side=>({
      hip:local(side+(style?'Hip':'UpLeg')),shoulder:local(side+(style?'Shoulder':'Arm')),
      foot:local(side+(style?'Ankle':'Foot')),toe:local(side+(style?'Toe':'ToeBase')),
      knee:local(side+(style?'Knee':'Leg')),
      elbow:local(side+(style?'Elbow':'ForeArm'))
    }))
    frames.push({height:hip.y,neck:local('Neck'),legs})
  }
  return frames
}
// One stride per track. Remove capture-floor drift and close the last sample.
for(const [id,file,a,b,yaw,gain] of [
  ['run','C03_Run',1,21,.77,.91],['walk','B3_Walk',46,79,-.78,.89],
  ['low',run,249,271,1.4,1.19],['sneak',walk,333,369,1.57,1.1],
  ['crawl','A11_CrawlForward',123,184,Math.PI,1]
]){
  const frames=extract(file,a,b,yaw)
  const avg=fn=>frames.reduce((n,f)=>n+fn(f),0)/frames.length
  const center=avg(f=>f.height)
  const floor=[0,1].map(i=>Math.min(...frames.map(f=>f.legs[i].foot.y)))
  const mid=[0,1].map(i=>avg(f=>f.legs[i].foot.z))
  const controls=frames.map(f=>{
    const channels=[(f.height-center)/100,clamp(f.neck.x/100,-.1,.1)]
    for(const [i,{foot,toe,knee,elbow}] of f.legs.entries()){
      channels.push((foot.z-mid[i])*gain/100,(foot.y-floor[i])/100,
        clamp(Math.atan2(foot.y-toe.y,toe.z-foot.z)-.49,-.4,1.25),
        clamp(knee.z/100,-.5,.32),clamp(elbow.z/100,.15,.83))
    }
    return channels
  })
  // Preserve the upper-body motion in the same time base as the feet. The
  // source root can turn and accelerate across a take. Remove the change of
  // course over one stride and retain the oscillations about the local mean.
  if(id!=='crawl'){
    const angles=frames.map(({height,neck,legs:[l,r]})=>{
      const yaw=k=>Math.atan2(r[k].z-l[k].z,l[k].x-r[k].x)
      const roll=k=>Math.atan2(l[k].y-r[k].y,Math.hypot(l[k].x-r[k].x,l[k].z-r[k].z))
      return [yaw('hip'),roll('hip'),yaw('shoulder'),roll('shoulder'),
        Math.atan2(neck.z,neck.y-height),Math.atan2(-neck.x,neck.y-height),
        (r.elbow.z-l.elbow.z)/100,(l.knee.z-r.knee.z)/100]
    })
    const n=angles.length-1
    for(let j=0;j<angles[0].length;j++){
      const drift=angles[n][j]-angles[0][j]
      const values=angles.slice(0,n).map((row,i)=>row[j]-drift*i/n)
      const mean=values.reduce((sum,x)=>sum+x,0)/n
      const at=i=>values[(i+n)%n]-mean
      for(let i=0;i<=n;i++){
        // Circular low pass removes single-frame marker jitter across the seam.
        controls[i].push((at(i-2)+4*at(i-1)+6*at(i)+4*at(i+1)+at(i+2))/16)
      }
    }
  }else for(const row of controls)row.push(...Array(8).fill(0))
  // Match the end pose without a jump at the loop seam.
  const delta=controls[0].map((v,j)=>v-controls.at(-1)[j])
  out[id]=controls.map((f,i)=>f.map((v,j)=>round(v+delta[j]*MathUtils.smoothstep(i/(b-a),.72,1))))
}
for(const [id,file,a,b] of [['drop','A8_CrouchToLie',80,123],['rise','A10_LieToCrouch',82,130]]){
  const frames=extract(file,a,b,Math.PI/2)
  const min=Math.min(...frames.map(f=>f.height))
  out[id]=frames.map(({legs,height})=>[round(clamp((4-legs[0].foot.z)/94,0,1)),round((height-min)/100)])
}
writeFileSync('assets/motion.json',JSON.stringify(out)+'\n')
