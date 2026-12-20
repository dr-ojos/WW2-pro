import * as T from 'three'
import bind from '../assets/bind.json' with {type:'json'}
import motion from '../assets/motion.json' with {type:'json'}
import {clamp,footing} from './world.js'
import {releaseTime,recoveryTime} from './grenades.js'
import {gait,soldierScale} from './posture.js'

const V=(...v)=>new T.Vector3(...v),M=()=>new T.Matrix4()
const turn=(x,y=0,z=0)=>M().makeRotationFromEuler(new T.Euler(x,y,z,'YXZ'))
const transform=(from,to,rot)=>rot.setPosition(to.clone().sub(from.clone().applyMatrix4(rot)))
const lerp=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep
const rigs=bind.map(b=>({
  pelvis:V(...b.pelvis),spine:V(...b.pelvis).lerp(V(...b.neck),.36),neck:V(...b.neck),gun:M().fromArray(b.gun).invert(),
  butt:V(...b.butt),muzzle:V(...b.muzzle),limbs:[b.l,b.r].map(l=>l.map(x=>V(...x)))
}))
export const bones=15
export const ground=footing
// Loose patrol, high port, resting on one knee, low guard and watch.
const stances=[
  {pitch:.54,yaw:1.09,height:-.08,lean:.04,bend:0,width:.04,step:-.04,scan:-.20},
  {pitch:-.97,yaw:.85,height:.13,lean:-.12,bend:0,width:.025,step:.06,scan:.32},
  {pitch:.12,yaw:1.24,height:.06,lean:.10,bend:0,width:0,step:0,scan:-.46},
  {pitch:.42,yaw:.23,height:.16,lean:.20,bend:.18,width:.095,step:.10,scan:.46},
  {pitch:-.38,yaw:.95,height:.18,lean:-.04,bend:.03,width:.02,step:-.17,scan:-.12}
]
const clips={}
for(const name of ['walk','run','sneak','low','crawl']){
  const frames=motion[name]
  const track=new T.VectorKeyframeTrack('.channels',frames.map((_,i)=>i/(frames.length-1)),frames.flat())
  clips[name]=new T.AnimationClip(name,1,[track])
}

// Two-bone IK with an explicit pole. Shoulders and hips are fixed by the
// trunk. Skin the two segments to the solved joint, never moving the grip.
export function chain(out,i,a,b,c,A,C,pole){
  const dir=C.clone().sub(A),d=Math.max(.001,dir.length())
  dir.divideScalar(d)
  const l=a.distanceTo(b),r=b.distanceTo(c)
  const along=clamp((d*d+l*l-r*r)/(2*d),0,l)
  const height=Math.sqrt(Math.max(.0001,l*l-along*along))
  const B=A.clone().addScaledVector(dir,along).addScaledVector(pole.addScaledVector(dir,-dir.dot(pole)).normalize(),height)
  function segment(j,from,end,to,tip){
    const axis=end.clone().sub(from),target=tip.clone().sub(to)
    const stretch=target.length()/axis.length()-1
    const q=new T.Quaternion().setFromUnitVectors(axis.normalize(),target.normalize())
    const mat=out[j].makeRotationFromQuaternion(q)
    // Keep the sleeve continuous if a target is just outside reach.
    if(Math.abs(stretch)>.001){
      const {x,y,z}=axis,k=stretch
      mat.multiply(M().set(1+k*x*x,k*x*y,k*x*z,0,k*x*y,1+k*y*y,k*y*z,0,k*x*z,k*y*z,1+k*z*z,0,0,0,0,1))
    }
    transform(from,to,mat)
  }
  segment(i,a,b,A,B);segment(i+1,b,c,B,C)
}

function sample(track,t){
  const f=clamp(t,0,1)*(track.length-1),i=Math.min(track.length-2,Math.floor(f))
  return track[i].map((x,j)=>lerp(x,track[i+1][j],f-i))
}

// Mid-stance is phase .04 in the upright capture and .21 in the low one.
// Measure heel and toe relative to the ankle in the four original meshes.
const midStance=.04,lowShift=.21-midStance
const heel=-.067,toe=.219,ankleHeight=.104
const neutral={tempo:1,swing:1,lean:0,carry:0,lift:1,width:0}
function plant(lock,p,phase,side,width,low,yaw,x,z,size,h,preview){
  const t=(phase+1.5-midStance-side*.5)%1-.5
  const travel=t*p.cycleDistance
  const length=clamp(p.cycleDistance/2.52,.69,1)
  const landing=(.365+.08*low)*length,push=(.59+.06*low)*length
  if(t<lock.t||Math.abs(t)>.41)lock.active=false
  lock.t=t
  lock.weight=0
  if(!lock.active){
    if(travel < -landing-.27||travel>push+.27)return
    // Predict the sole centre from the distance still to be travelled.
    // Once the heel lands, keep the footprint even through speed changes.
    const c=lock.c=Math.cos(p.heading),s=lock.s=Math.sin(p.heading)
    lock.x=x+size*(width*s-travel*c)
    lock.z=z-size*(width*c+travel*s)
    lock.yaw=Math.PI/2-p.heading
    lock.active=travel>=-landing&&travel<=push
    const at=d=>preview?0:ground(lock.x+d*size*c,lock.z+d*size*s)
    const back=at(heel),front=at(toe)
    lock.slope=clamp(Math.atan2(back-front,(toe-heel)*size),-.37,.37)
    lock.level=lerp(back,front,-heel/(toe-heel))
  }
  const dx=(lock.x-x)/size,dz=(lock.z-z)/size
  const along=dx*lock.c+dz*lock.s,across=dx*lock.s-dz*lock.c
  const outside=Math.max(0,along-landing,-along-push,Math.abs(across-width)-.18)
  if(outside>=.27){lock.active=false;return}
  // Rotate about the loaded edge, not about the ankle. The sole is flat
  // between the two rolls. Only blend back into capture after lift-off.
  const pivot=along>0?heel:toe
  const pitch=lock.slope+length*(-(.19-.07*low)*smooth(along,.235,landing+.04)
    +(.99-.25*low)*smooth(-along,.235,push+.072))
  const rollZ=pivot*(Math.cos(lock.slope)-Math.cos(pitch))+ankleHeight*Math.sin(pitch)
  const rollY=pivot*(Math.sin(pitch)-Math.sin(lock.slope))+ankleHeight*Math.cos(pitch)
  const reach=lerp(clamp(along,-push-.055,landing+.055),along,.35)+rollZ
  const angle=lock.yaw-yaw
  lock.turn=Math.atan2(Math.sin(angle),Math.cos(angle))
  lock.pitch=pitch
  lock.foot.set(across*Math.cos(angle)+reach*Math.sin(angle),
    (lock.level-h)/size+rollY+.064*smooth(outside,0,.15),
    reach*Math.cos(angle)-across*Math.sin(angle))
  lock.weight=1-smooth(outside,.055,.27)
}

export function animator(index){
  const rest=rigs[index],matrices=Array.from({length:bones},M)
  const palm=V(),hands=[M(),M()],transition={}
  const node=new T.Object3D()
  node.channels=Array(motion.run[0].length).fill(0)
  const mixer=new T.AnimationMixer(node),actions={}
  for(const [name,clip] of Object.entries(clips)){
    const a=actions[name]=mixer.clipAction(clip)
    a.paused=true;a.weight=0;a.play()
  }
  const weights={},muzzle=V(),bore=V(),locks=[{foot:V()},{foot:V()}]
  let last=-Infinity,phase=0,heading=0
  function update(time,p,preview=false,stride=p.stride,worldX=p.x,worldZ=p.z){
    const dt=time-last
    const reset=dt>.65||dt<0
    last=time
    const mode=p.motion,drift=p.drift,style=p.style??neutral
    const onTrack=p.moving&&p.cycleDistance>0&&(mode==='run'||mode==='low')
    const jog=onTrack?1-smooth(p.cycleDistance,1.8,2.8):0
    const blend=(key,target,speed=12)=>{
      const v=weights[key]??target
      return weights[key]=reset?target:lerp(v,target,1-Math.exp(-speed*dt))
    }
    const aiming=blend('aim',p.aiming?1:0,18),peek=blend('peek',mode==='peek'?1:0,16)
    const brace=blend('brace',p.reacting?1:0,17)
    const limp=blend('limp',mode==='limp'?1:0)
    const hauling=mode==='drag',drag=blend('drag',hauling?1:0,10)
    const pulled=blend('pulled',p.pulled?1:0,9)
    const w=p.watch,stance=w?.stance??style.stance
    const progress=w?clamp((time-w.changed)/w.duration,0,1):1
    const weight=smooth(progress,0,1)
    let pose=stances[stance]||stances[0]
    let knee=stance===2?1:0
    if(weight<1){
      const start=stances[w.previous]
      for(const key in pose)transition[key]=lerp(start[key],pose[key],weight)
      pose=transition
      knee=lerp(w.previous===2?1:0,knee,weight)
    }
    const resting=mode==='idle'&&!preview&&style.stance!=null
    const quiet=mode==='cover'&&!p.target&&!p.reacting&&!(p.underFire>time)
    const idle=blend('idleWeight',resting ? 1 : quiet ? .5 : 0,6)
    const scan=idle*(pose.scan+.18*Math.sin(time*(.41+style.tempo*.17)+drift*2))
    const aid=blend('aid',mode==='aid'||mode==='dig'?1:0)
    const cover=blend('cover',mode==='cover'||mode==='peek'?1:0)
    const tuck=cover*(1-peek)*Math.max(0,1-idle*2)
    // At a quiet parapet vary the height without standing fully exposed.
    const guarded=quiet&&!p.unit?.target&&!p.covering ? .62+.38*knee : 1
    const kneel=blend('kneel',resting?knee:mode==='cover'?guarded:['aid','dig','kneel','peek'].includes(mode)?1:0)
    const low=blend('lower',['low','sneak','flinch'].includes(mode)||mode==='limp'&&p.duck?1:0)
    const running=blend('running',mode==='run'||mode==='low'?1:0)
    const move=blend('move',gait[mode]?1:0)
    const lean=blend('lean',p.corner||0,9)
    const since=Math.max(0,time-(p.struckAt??-Infinity))
    const jolt=since<.27?Math.sin(since*11.6)*Math.exp(-since*8):0
    const bearing=(p.struckFrom??p.aim)-p.aim
    const hit=(p.flinchSide||1)*brace+jolt*(Math.sin(bearing)+.29*(p.id%2?1:-1))
    const turnTo=p.moving&&!hauling&&!p.aiming?p.heading:p.aim+(resting?pose.scan*2.5:0)
    const delta=Math.atan2(Math.sin(turnTo-heading),Math.cos(turnTo-heading))
    heading=reset?turnTo:heading+clamp(delta,-dt*10,dt*10)
    const yaw=Math.PI/2-heading
    const cycle=mode==='limp'||hauling?'walk':mode
    if(gait[mode])phase=hauling?1-stride:stride
    for(const [key,a] of Object.entries(actions)){
      a.time=key==='low'?(phase+lowShift)%1:phase
      a.weight=blend(key,key===cycle?1:0)
    }
    mixer.update(0)
    const ch=node.channels
    // The rise and dive follow separate captured curves. Fade the extra hip
    // lift out at both ends so the soldier can settle into a stationary pose.
    let prone=p.prone?1:0,lift=0
    const fall=Math.max(0,time-p.downAt),rise=Math.max(0,time-p.riseAt)
    if(p.prone&&fall<.48||!p.prone&&rise<.56){
      const f=p.prone?fall/.48:rise/.56
      const [amount,height]=sample(p.prone?motion.drop:motion.rise,f)
      prone=lerp(smooth(p.prone?f:1-f,0,1),amount,.62)
      lift=(height-.3*(1-prone))*Math.sin(Math.PI*f)*.33
    }
    const wave=Math.sin(phase*Math.PI*2),breath=Math.sin(time*2.5+drift)
    // Brief shoulder compression and a damped return through the sight line.
    const elapsed=Math.max(0,time-p.fired)
    const recoil=elapsed<.32?(1-Math.exp(-elapsed*125))*Math.exp(-elapsed*14)*Math.cos(elapsed*23):0
    const kick=elapsed<.32?Math.sin(elapsed*16)*Math.exp(-elapsed*12)*(1-prone*.65):0
    // The pelvis turns with the advancing thigh. The other shoulder leads.
    // Capture channels are zero-centred and already cross-faded with the gait.
    const hipYaw=ch[12],hipRoll=ch[13],chestYaw=ch[14],chestRoll=ch[15]
    const flex=ch[16],sideBend=ch[17],elbows=ch[18],knees=ch[19]
    const crawl=prone*move,free=(1-.79*aiming)*(1-prone)
    const effort=running*(1+.075*Math.sin(drift))
    const variation=running*free
    const drive=clamp(elbows*(3.4+low*3.7),-1,1)
    const lead=clamp(knees*(1.65+low*2.8),-1,1)
    const load=clamp(-ch[0]*(17+low*15),-1,1)
    const compression=load*effort
    const bank=blend('bank',clamp(delta,-.65,.65)*running,8)
    const launch=running-blend('settle',running,4)
    const swingScale=1+variation*(style.swing-1)
    const sway=ch[1]*(1-prone)*(1-.52*low)*swingScale
    // At rest, put the weight on one leg. The ankle targets stay planted
    // while the pelvis shifts and the shoulders counterbalance the load.
    const restWeight=blend('atRest',mode==='idle'?1:0,7)*free
    const support=restWeight*(.7*Math.sin(drift*3)+.3*Math.sin(.85*time+drift))
    const ease=restWeight*(.55+.35*Math.cos(drift*2)+.1*breath)
    // Shift over the weight-bearing leg, with the head lagging the impact.
    // Wind up over the rear foot, lead with the chest and let the arm follow through.
    const toss=p.throwing?time-p.throwing.start:-1
    const freeHands=smooth(toss,0,.27)*(1-smooth(toss,1.02,recoveryTime))
    const cock=smooth(toss,.25,.63),swingArm=smooth(toss,.61,.98)
    const windUp=cock*(1-smooth(toss,.59,.79)),follow=smooth(toss,.61,.89)*freeHands
    const hipHeight=.896-.08*windUp-.054*follow-drag*(.242+.025*Math.sin(phase*Math.PI*4))-idle*pose.bend+ch[0]*(1-.53*prone-.2*running)-running*.058-low*.17-kneel*.406-.09*tuck+peek*.29-brace*.105-limp*.07*(1+wave)
    const hips=V(sway*.64-hipRoll*.085+lean*peek*.11+.049*support,
      lerp(hipHeight,.177+ch[0]*.26,prone)+lift-.029*ease,-.086*kneel-.05*low-.014*compression-.04*ease-.09*drag-.072*windUp+.091*follow)
    const angle=.04+.41*tuck+.67*drag+idle*pose.lean+running*.218+low*.303+kneel*.16+aid*.45+brace*.27+limp*.22-aiming*.07+.115*ease
    const pitch=-.16*windUp+.34*follow+lerp(angle,1.26-.27*pulled+ch[0]*.32,prone)+variation*(style.lean-.056*jog)
    const roll=limp*.125*wave+hit*.18-lean*(.075*cover+.29*peek)+bank*.29
    const twist=-.79*windUp+.62*follow+(-aiming*.47+lean*cover*.31*(1-peek))*(1-.80*prone)
    const legYaw=p.moving&&!hauling?clamp(Math.atan2(Math.sin(heading-p.heading),Math.cos(heading-p.heading)),-1.12,1.12):0
    const legTurn=blend('legturn',legYaw,14)
    const hipTurn=legTurn*.72+hipYaw*(.8-.67*low)-lead*(.037+.085*low)
    const h=preview?0:ground(worldX,worldZ),size=preview?1:soldierScale(p)
    const width=.132+idle*pose.width+.075*drag+low*.045-running*.057+running*style.width
    const rotation=turn(.14*kneel+1.32*prone+.075*running+.022*compression,hipTurn,roll*.36+hipRoll*.65)
    // Let the supporting leg compress the pelvis on touchdown, including
    // downhill. Solve before the spine so hands and weapon follow together.
    for(let side=0;side<2;side++){
      const lock=locks[side]
      if(!onTrack||dt>.15||dt<0)lock.active=false
      if(!onTrack){lock.weight=0;continue}
      plant(lock,p,phase,side,side?-width:width,low,yaw,worldX,worldZ,size,h,preview)
      if(!lock.weight)continue
      const [hip,knee,ankle]=rest.limbs[side]
      const joint=hip.clone().sub(rest.pelvis).applyMatrix4(rotation).add(hips)
      const span=hip.distanceTo(knee)+knee.distanceTo(ankle)-.009
      const horizontal=(joint.x-lock.foot.x)**2+(joint.z-lock.foot.z)**2
      const drop=joint.y-lock.foot.y-Math.sqrt(Math.max(0,span*span-horizontal))
      hips.y-=clamp(drop,0,.145)*lock.weight
    }
    const pelvis=matrices[0].copy(transform(rest.pelvis,hips,rotation))

    // Separate lumbar and ribcage rotations about anatomical pivots. In a
    // crouched run the spine also carries the side-to-side weight transfer.
    const shoulderTurn=free*(chestYaw*1.05+drive*.096+lead*.048)*swingScale+.16*support+scan*.58
    const shoulderRoll=free*(chestRoll*.91+sideBend*.43)*swingScale+.065*support
    const bend=free*(flex*1.14+.039*compression+.19*launch)
    const waist=matrices[14].copy(transform(rest.pelvis,hips,turn(
      pitch-.093*running+.32*bend,twist*.58+hipTurn*.39+shoulderTurn*.18,
      roll*.76+hipRoll*.18+sideBend*.64)))
    const spine=rest.spine.clone().applyMatrix4(waist)
    const chest=turn(pitch+.043*running+bend-.09*kick-.21*jolt*Math.cos(bearing)*(1-.84*prone),twist+.057*crawl*wave,roll+shoulderRoll)
    // Twist around the leaning spine, not the world vertical.
    chest.multiply(M().makeRotationY(shoulderTurn))
    const body=matrices[1].copy(transform(rest.spine,spine,chest))
    const neck=rest.neck.clone().applyMatrix4(body)
    neck.y-=running*(.019+.008*load)
    neck.z+=running*.024
    const look=scan+.45*windUp-.35*follow+(1-aiming)*(1-.71*running)*(.22*Math.sin(time*1.43+drift)+.095*Math.sin(time*.62+drift))
    const headTurn=turn(-.261+.39*tuck+.43*drag+aid*.67+brace*.49+prone*.19+.106*low-recoil*.045+.111*running+.38*bend+.088*ease,
      look+lean*.14+.21*shoulderTurn-.30*bank,roll*.56+.34*aiming+.22*shoulderRoll)
    matrices[2].copy(transform(rest.neck,neck,headTurn))

    // Mount each original weapon from its own butt plate. Both authored hands
    // stay on the weapon, including the sling, during aim and recoil.
    const right=rest.limbs[1][3].clone().applyMatrix4(body)
    const sweep=(ch[6]-ch[11])*crawl
    // The forearms absorb the two foot strikes while the stock follows the
    // alternating shoulders. Damping is time-based, including at low FPS.
    const swing=blend('swing',shoulderTurn,24)
    const bounce=blend('bounce',compression,28)
    const pump=blend('pump',drive*free,25)
    const carry=turn(.11+idle*pose.pitch-.056*running+brace*.28+.062*bounce-.051*pump+.19*ease,
      .78+idle*(pose.yaw-.78)+.28*running+swing*.85,-.06-.12*low+.76*shoulderRoll-.064*pump)
    const sight=turn(-recoil*.078,.009*recoil,0)
    const rot=new T.Quaternion().setFromRotationMatrix(carry).slerp(new T.Quaternion().setFromRotationMatrix(sight),aiming)
    rot.slerp(new T.Quaternion().setFromEuler(new T.Euler(.025-recoil*.05,.73*(1-aiming)+sweep*.37,-.22*(1-aiming),'YXZ')),prone)
    const gun=M().makeRotationFromQuaternion(rot)
    const shoulder=right.clone().add(V(.072,.017,-.017-recoil*.03)).sub(rest.butt.clone().applyMatrix4(gun))
    const grip=hips.clone().add(V(-.128+.037*pump-.12*shoulderRoll,
      .135+idle*(pose.height+.028*Math.sin(.92*time+drift)) +low*.057+running*.107+.01*breath+.026*bounce+.034*pump+variation*style.carry,
      .226+pitch*.41+.042*pump+.024*bend))
    grip.y=Math.min(grip.y,right.y-.145)
    grip.z=Math.max(grip.z,right.z+.163)
    if(aid){
      grip.y-=.096*aid
      grip.x-=.084*aid
    }
    grip.lerp(V(-.149,.24+.032*breath*move,.65+sweep*.107),prone)
    grip.lerp(shoulder,aiming)
    grip.y+=.006*breath-.03*aid
    // Respect the shorter reach of each support arm. Translate the whole
    // weapon instead of pulling either hand away from its stock.
    const weapon=matrices[3]
    for(const [, , , shoulder,elbow,wrist] of rest.limbs){
      weapon.multiplyMatrices(gun.setPosition(grip),rest.gun)
      const span=wrist.clone().applyMatrix4(weapon).sub(shoulder.clone().applyMatrix4(body))
      const reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)-.012
      if(span.length()>reach)grip.addScaledVector(span,reach/span.length()-1)
    }
    weapon.multiplyMatrices(gun.setPosition(grip),rest.gun)
    muzzle.copy(rest.muzzle).applyMatrix4(gun)
    bore.set(0,0,1).transformDirection(gun)
    // Free both hands for the shoulder straps. The rifle hangs along
    // the pack while the hands transfer from the stock to the casualty.
    const assist=blend('assist',hauling||mode==='aid'&&p.aid?1:0,10)
    const slingWeight=Math.max(assist,freeHands)
    const held=slingWeight>.001?weapon.clone():weapon
    if(slingWeight>.001){
      const sling=body.clone().multiply(turn(-1.24,-.4,.08).setPosition(-.27,1.12,-.24)).multiply(rest.gun)
      const rotation=new T.Quaternion().setFromRotationMatrix(held).slerp(new T.Quaternion().setFromRotationMatrix(sling),slingWeight)
      const position=V().setFromMatrixPosition(held).lerp(V().setFromMatrixPosition(sling),slingWeight)
      weapon.makeRotationFromQuaternion(rotation).setPosition(position)
    }
    for(let side=0;side<2;side++){
      const sign=side?-1:1,i=4+5*side,k=2+side*5
      const [hip,knee,ankle,shoulder,elbow,wrist]=rest.limbs[side]
      const A=hip.clone().applyMatrix4(pelvis)
      const reach=ch[k]*(1-.24*limp-.2*jog)
      const riseY=ch[k+1]*(1+running*(style.lift-1)-.34*jog),angle=ch[k+2]*.8
      // The BVH measures ankle height, not toe clearance. Roll from heel to
      // forefoot in stance, then clear the entire boot during recovery.
      const swingY=smooth(riseY,.015,.14)
      const rock=.53*smooth(-reach,.025,.39)-.115*smooth(reach,.1,.34)
      const footAngle=lerp(angle,lerp(rock,ch[k+2]*.88,swingY),running)
      const sole=.104*Math.cos(footAngle)+Math.sin(footAngle)*(footAngle>0?.209:-.079)
      const clearance=swingY*(.054+.046*low)
      const flying=Math.max(sole+clearance,.104+.74*riseY)
      const height=lerp(.104+Math.max(0,riseY*.87,Math.sin(angle)*.143),flying,running)
      const foot=V(sign*width,height,
        reach*(1-.13*running+.48*running*low-.32*drag)+(.09+idle*pose.step)*sign*(1-move))
      // The low capture skims the ground on its forward swing. Keep both
      // ends of the actual mesh clear until the landing roll takes over.
      if(onTrack)foot.y=Math.max(foot.y,sole+.061)
      foot.lerp(side?V(-.15,.19+.05*cover,-.44):V(.18,.104,.28),kneel)
      // Transfer weight one foot at a time during a change of guard.
      if(resting&&progress<1){
        const step=clamp(progress*2-side,0,1)
        foot.y+=.065*Math.sin(step*Math.PI)
      }
      const bend=clamp((ch[k+3]+.49)*1.7,0,1)*move
      foot.lerp(V(sign*(.19+bend*.26),.167+ch[k+1]*.45,-.79+(.18*bend+.1*ch[k])*move),prone)
      const lock=locks[side],weight=lock.weight
      foot.applyAxisAngle(V(0,1,0),legTurn)
      if(!preview){
        const x=worldX+size*(foot.x*Math.cos(yaw)+foot.z*Math.sin(yaw))
        const z=worldZ+size*(foot.z*Math.cos(yaw)-foot.x*Math.sin(yaw))
        foot.y+=clamp((ground(x,z)-h)/size,-.16,.16)
      }
      if(weight)foot.lerp(lock.foot,weight)
      // Keep the planted ankle in place and lift a swinging foot only enough
      // to stay within the original leg length.
      const maxLeg=hip.distanceTo(knee)+knee.distanceTo(ankle)
      const horizontal=(A.x-foot.x)**2+(A.z-foot.z)**2
      if(move>.1&&(onTrack||foot.y>.116)&&prone<.05&&weight<1)foot.y=Math.max(foot.y,A.y-Math.sqrt(Math.max(0,maxLeg**2-horizontal)))
      const pole=V(sign*(.12+low*.23+prone*1.42),-prone*.67-kneel*.36,1-prone*.85).applyAxisAngle(V(0,1,0),legTurn)
      // The trailing knee drops onto the ground while assisting or hiding.
      if(side) pole.lerp(V(-.14,-1,.36),kneel*(1-peek))
      chain(matrices,i,hip,knee,ankle,A,foot,pole)
      const swingPitch=lerp(lerp(footAngle,side?1.16:0,kneel),1.38,prone)
      const boot=weight?lerp(swingPitch,lock.pitch,weight):swingPitch
      const bootYaw=weight?legTurn+weight*Math.atan2(Math.sin(lock.turn-legTurn),Math.cos(lock.turn-legTurn)):legTurn
      matrices[i+2].copy(transform(ankle,foot,turn(boot,bootYaw,.17*sign*prone)))
      const S=shoulder.clone().applyMatrix4(body),W=wrist.clone().applyMatrix4(held)
      const hand=hands[side].copy(held)
      if(assist>.001){
        const pull=V(sign*.18,.428+.022*wave,.65)
        const dress=V(sign*.14,.24+.055*Math.sin(5*time+side),.79)
        W.lerp(dress.lerp(pull,drag),assist)
        const span=W.clone().sub(S),max=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)-.008
        if(span.length()>max)W.copy(S).addScaledVector(span,max/span.length())
        const rotation=new T.Quaternion().setFromRotationMatrix(held)
          .slerp(new T.Quaternion().setFromRotationMatrix(turn(.72,-.19*sign)),assist)
        transform(wrist,W,hand.makeRotationFromQuaternion(rotation))
      }
      const armPole=V(sign*(.48+prone*.26+.092*running)+.13*pump,-1+.11*sign*pump,-.97+prone*1.08-.28*sign*pump)
      if(freeHands){
        const a=-1.04+2.99*swingArm
        const arc=V(-.14+.23*swingArm,.54*Math.cos(a),.54*Math.sin(a))
        const handTarget=side?V(.11,-.24,.27).lerp(arc,cock):
          V(-.12,-.215,.27).lerp(V(.08,.02,.49),windUp).lerp(V(.15,-.37,.06),follow)
        const reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)-.008
        W.lerp(handTarget.clampLength(0,reach).add(S),freeHands)
        if(side)armPole.lerp(V(-1,-.23,.42),cock*freeHands)
        const q=new T.Quaternion().setFromRotationMatrix(hand)
          .slerp(new T.Quaternion().setFromRotationMatrix(turn(side?-.7+1.7*swingArm:.1,.2*sign)),freeHands)
        transform(wrist,W,hand.makeRotationFromQuaternion(q))
        if(side)palm.copy(W).add(V(0,.05*cock,.055))
      }
      chain(matrices,i+3,shoulder,elbow,wrist,S,W,armPole)
    }
    return yaw
  }
  return {matrices,hands,palm,update,muzzle,bore,
    get packSwing(){return .025+.055*weights.move+.083*weights.bounce}
  }
}

export {rigs,transform,turn}
