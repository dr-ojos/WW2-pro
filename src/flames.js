import * as T from 'three'
import {sheet,flipbook} from './flipbook.js'
import blast from '../assets/vfx/Explosion00_5x5.png'
import secondary from '../assets/vfx/Explosion01_5x5.png'
import fuelBlast from '../assets/vfx/Explosion02HD_5x5.png'
import flame from '../assets/vfx/Flame03_16x4.png'
import {wear} from './weather-map.js'
import {random,clamp} from './world.js'
import {right,down,cos,sin} from './camera.js'

export const flameAtlas=sheet(flame)

// One instanced pass for explosions, burning surfaces and hot fragments.
// heat.w selects sparks (-1), looping flames (0) or a one-shot blast (1–3).
export function flameLayer(scene){
  const quad=new T.PlaneGeometry(),g=new T.InstancedBufferGeometry()
  g.index=quad.index
  g.setAttribute('position',quad.attributes.position)
  g.setAttribute('uv',quad.attributes.uv)
  const limit=3200
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(limit*12),12).setUsage(T.DynamicDrawUsage)
  for(const [i,key] of ['base','size','heat'].entries()){
    g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,4,4*i))
  }
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{
      grain:{value:wear},flame:{value:flameAtlas},
      blast:{value:sheet(blast)},secondary:{value:sheet(secondary)},fuelBlast:{value:sheet(fuelBlast)}
    },
    vertexShader:`
      attribute vec4 base,size,heat;
      varying vec2 st;
      varying vec4 fuel;
      void main(){
        vec4 p=viewMatrix*vec4(base.xyz,1.);
        vec2 axis=vec2(sin(size.z),cos(size.z));
        p.xy+=axis*(uv.y-size.w)*size.y+vec2(axis.y,-axis.x)*position.x*size.x;
        // Upright fires extend towards the viewer as they climb above the hull.
        if(heat.w==0.)p.z+=max(0.,uv.y-size.w)*size.y*.66;
        // Depth of the front of the expanding cloud, above the ground.
        if(heat.w>0.)p.z+=size.y*.125;
        st=vec2(heat.z<0.?1.-uv.x:uv.x,uv.y);
        fuel=heat;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D flame,blast,fuelBlast,secondary,grain;
      ${flipbook}
      varying vec2 st;
      varying vec4 fuel;
      void main(){
        vec2 q=st*2.-1.;
        if(fuel.w<0.){
          float d=length(q);
          float core=1.-smoothstep(.16,.55,d);
          vec3 hot=mix(vec3(1.,.015,.001),vec3(1.,.71,.18),core*fuel.z);
          gl_FragColor=vec4(hot,fuel.x*(core+.47*pow(max(0.,1.-d),2.)));
        }else{
          vec4 gas;
          // Break up the finest edges at close zoom. Advect detail vertically
          // on the flames, radially away from the origin on the blast.
          vec2 uv=st;
          vec2 flow=fuel.w==0.?st*vec2(.54,.92)-vec2(0.,fuel.y/64.)
            :(st-.5)*(2.3-.036*fuel.y);
          vec3 eddy=texture2D(grain,flow).rgb-.5;
          uv+=eddy.rg*.026;
          float detail=dot(eddy,vec3(.19,.38,.23));
          if(fuel.w==0.){
            gas=sequence(flame,vec2(16.,4.),uv,fuel.y);
            // Recover fine, translucent tongues, keeping the base incandescent.
            gas.a=1.-pow(max(0.,1.-gas.a),1.85);
            gas.rgb*=vec3(1.33,.97,.77)*abs(fuel.z);
          }else{
            if(fuel.w==1.)gas=sequence(blast,vec2(5.),uv,fuel.y);
            else if(fuel.w==3.)gas=sequence(secondary,vec2(5.),uv,fuel.y);
            else gas=sequence(fuelBlast,vec2(5.),uv,fuel.y);
            gas.rgb=gas.rgb*vec3(1.08,.98,.92)+vec3(.085,.076,.07)*(1.-gas.r);
          }
          gas.a=clamp(gas.a+detail*gas.a*(1.-gas.a)*3.,0.,1.);
          gas.rgb*=1.+detail;
          gl_FragColor=vec4(sRGBTransferEOTF(gas).rgb,gas.a*fuel.x);
        }
        if(gl_FragColor.a<.01)discard;
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.renderOrder=4;mesh.name='Llamas y brasas'
  scene.add(mesh)
  let count=0
  function draw(x,y,z,width,height,angle,pivot,opacity,frame,gain,shape){
    if(opacity<.01||count>=limit)return
    const i=count++*12,b=buffer.array
    b[i]=x;b[i+1]=y;b[i+2]=z
    b[i+4]=width;b[i+5]=height;b[i+6]=angle;b[i+7]=pivot
    b[i+8]=opacity;b[i+9]=frame;b[i+10]=gain;b[i+11]=shape
  }
  draw.flush=()=>{
    g.instanceCount=count
    if(count){
      buffer.clearUpdateRanges();buffer.addUpdateRange(0,count*12);buffer.needsUpdate=true
    }
    count=0
  }
  return draw
}

// Probe once per hit. The surviving slabs, beams and piles of masonry
// differ from house to house. A missing roof must not leave a fire in midair.
export function houseFires(b){
  const {root,eave,stage}=b
  const a=(b.w||32)/2,d=(b.h||28)/2
  const points=stage===1?
    [[.22,-.45,1],[.52,.05,.78],[-.32,-.39,.9],[-.16,.54,.45],[.38,.75,.34]]:
    [[-.58,.26,.8],[.06,-.21,1.14],[.47,.41,.9],[.73,-.44,.52],[-.35,.67,.45],[.33,.85,.29]]
  if(b.coals?.length){
    const fallen=[]
    for(const room of b.coals){
      const dx=room.x-b.x,dz=room.z-b.z,inward=.53+.34*Math.sin(room.phase)**2
      const u=(dx*b.c+dz*b.s)*inward/a,v=(dz*b.c-dx*b.s)*inward/d
      if(fallen.some(([x,z])=>Math.hypot(a*(u-x),d*(v-z))<5))continue
      fallen.push([u,v,.21+room.strength*.62])
      if(fallen.length===9)break
    }
    points.splice(0,points.length,...fallen)
    b.coals=null
  }
  root.updateWorldMatrix(true,true)
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  const fires=points.map(([u,v,power])=>{
    const p=new T.Vector3(a*u,eave+3,d*v).applyMatrix4(root.matrixWorld)
    ray.ray.origin.copy(p)
    const hit=ray.intersectObject(root)[0]
    const floor=root.position.y+1
    return {x:p.x,y:hit?.point.y??floor,z:p.z,power}
  })
  return fires.sort((p,q)=>q.y-p.y)
}

export function vehicleFires(e,yaw=0,kind){
  const c=Math.cos(yaw),s=Math.sin(yaw),scale=kind==='jeep'?.64:1
  return [[-4.6,0,-.6,1.05],[.35,1.6,.63,.74],[-2,-1.6,3,.42],[3,-1,-2,.31]]
    .map(([u,h,v,power])=>({x:e.x+scale*(u*c-v*s),y:e.y+h,z:e.z+scale*(u*s+v*c),power:power*scale}))
}

export function detonation(draw,glow,e,t){
  const {x,y,z,size:s}=e,r=random(e.seed+237)
  // A fuel tank sustains combustion. On bare ground most of the visible
  // mass is thrown soil, with just a brief flash at the point of impact.
  const fuel=e.burning
  const life=fuel?1.27:e.grenade?.47:e.shell?.84:.62
  const flash=Math.max(0,1-t/(fuel?.41:.31))**3
  glow(x,y+2*s,z,43*s,32*s,flash*.66,0xff8b35,0,1)
  glow(x,y+2*s,z,17*s,14*s,flash,0xffebae,0,.4)
  const u=t/life
  if(u>=1)return
  const width=s*(fuel?38:e.grenade?22:32)*(.9+.23*r())*(.43+.57*(1-Math.exp(-u*29)))
  const tilt=(r()-.5)*.42
  const flip=r()<.5?-1:1
  const opacity=(1-clamp((u-.44)/.56,0,1)**1.3)*(fuel?1:e.grenade?.68:.94)
  const frame=(fuel?2.2:0)+(fuel?21.8:24)*(1.5*u-.5*u*u)
  const height=width*(fuel?1:.85)
  draw(x+u*u*4*s,y+height*(fuel?.32:.21)+u*10*s,z+u*s,width,height,tilt,.5,
    opacity,frame,flip,fuel?2:1)
  if(fuel&&t>.065&&t<.83){
    const p=e.fires[0],v=(t-.065)/.765
    const w=24*s*(1-Math.exp(-v*16))
    draw(p.x,p.y+w*.37+v*6,p.z,w,w*1.25,-tilt,.5,
      Math.min(1,v*12)*(1-v*v),24*v,-flip,3)
  }
}

// Rising embers have drag and curl with the wind. Impact sparks are
// ballistic and their streaks follow the velocity projected on the screen.
function sparks(draw,e,t){
  const r=random(e.seed+341)
  for(let j=0;j<(e.burning?30:e.grenade?5:14);j++){
    const a=r()*6.28,v=(13+41*r())*e.size,vy=(17+34*r())*e.size
    const age=t-r()*.08,fade=1-age/(.34+r()*.81),w=(.28+r()*.5)*Math.sqrt(e.size)
    if(age<=0||fade<=0)continue
    const h=age*(vy-31*age)
    if(h<0)continue
    const vx=Math.sin(a)*v,vz=Math.cos(a)*v
    const px=vx*right.x+vz*right.z,py=(vy-62*age)*cos-(vx*down.x+vz*down.z)*sin
    draw(e.x+vx*age,e.y+h,e.z+vz*age,w,w+Math.hypot(px,py)*.059*fade,
      Math.atan2(px,py),.76,Math.min(1,fade*2),0,fade,-1)
  }
}

export function firelight(draw,glow,e,t,light){
  if(t<1.25&&!e.collapse)sparks(draw,e,t)
  if(!e.fires)return
  const r=random(e.seed+83),left=e.life-t
  const wind=.22*(right.x+.33*right.z)+.048*Math.sin(t*3.8+e.seed)
  let brightest=0,source
  for(const p of e.fires){
    const {x,y,z,power}=p,phase=r()*6.28
    const elapsed=t-(1-power)*r()*.87
    const fuel=clamp((left-1.5-r()*2.6)/3,0,1)*clamp(elapsed*(e.collapse?3:1.68),0,1)
    const pulse=.84+.2*Math.sin(t*6+phase)+.14*Math.sin(t*11.7+phase*3)+.1*Math.sin(t*19+phase)
    const scale=power*(e.collapse?1.24:1)
    const heat=fuel*scale*pulse
    if(heat>brightest){brightest=heat;source=p}
    const w=(2.6+5.7*scale)*Math.sqrt(fuel)
    glow(x,y+2,z,w*2.4,w*1.9,heat*.23,0xff751c,0,1)
    for(let i=0;i<3;i++){
      const k=r(),a=r()*6.28,d=scale*(i?1.6+r()*1.55:.24)
      const roll=Math.sin(t*(2+k*3)+a)
      const length=w*(i?.81+k*.87:2.31)*(.94+.08*roll+.07*Math.sin(phase+t*5))
      const frame=(k*64+Math.max(0,elapsed)*(24+k*11))%64
      draw(x+Math.sin(a)*d,y-.32,z+Math.cos(a)*d,w*(i?.71+k*.36:1.26),length,
        wind+.07*roll+.16*Math.cos(a),.115,fuel*(i?.83:1),frame,(i===1?-1:1)*(.93+.13*k),0)
    }
    // Flecks are released in short showers, with cooling coals in the bed.
    for(let j=0;j<13;j++){
      const k=r(),a=r()*6.28,period=.87+r()*1.67,side=r()-.5
      const u=(t/period+k)%1,age=u*period
      const coal=j<5
      const fade=clamp((left-1+age)*.68,0,1)*clamp((elapsed-(coal?0:age))*3,0,1)
      if(!fade)continue
      const d=coal?power*2.6:power*3.6+age*4.1
      const curl=coal?a:a+side*age*2.9
      const dx=d*Math.sin(curl)+(coal?0:age*(2+age*1.5))
      const dz=d*Math.cos(curl)-(coal?0:age*2)
      const size=(coal?.82:.34)+.39*k
      const flicker=.75+.23*Math.sin(phase+j+12*t)
      const h=coal?0:age*(7+power*6+k*6)
      draw(x+dx,y+h,z+dz,size,size+(coal?0:.96*k),wind+side*1.6,.5,
        fade*flicker*(coal?.87:1-u**4),0,coal?.08:(1-u)**1.6,-1)
    }
  }
  const intensity=brightest*324
  if(intensity>light.intensity){light.position.set(source.x,source.y+4,source.z);light.intensity=intensity}
}
