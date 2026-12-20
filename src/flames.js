import * as T from 'three'
import {wear} from './patina.js'
import {random,clamp} from './world.js'
import {offset,cos,sin} from './camera.js'

const right=offset(1,0),down=offset(0,1)

// Flames share an instanced pass with the hot fragments. Wind tilts the
// column around its foot. Two fields moving upwards at different speeds
// tear holes in the tips while the base stays on the burning surface.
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
    transparent:true,depthWrite:false,uniforms:{grain:{value:wear}},
    vertexShader:`
      attribute vec4 base,size,heat;
      varying vec2 st;
      varying vec4 fuel;
      void main(){
        vec4 p=viewMatrix*vec4(base.xyz,1.);
        vec2 axis=vec2(sin(size.z),cos(size.z));
        p.xy+=axis*(uv.y-size.w)*size.y+vec2(axis.y,-axis.x)*position.x*size.x;
        st=uv;
        fuel=heat;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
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
          float t=fuel.y,h=st.y;
          vec2 p=vec2(st.x*.49+fuel.z,h*.84-t);
          vec2 flow=texture2D(grain,p).rg-.5;
          vec3 curl=texture2D(grain,p*vec2(1.46,1.12)+.14*flow-vec2(.13,t*.57)).rgb-.5;
          float wave=.29*sin(9.*h-11.*t+fuel.z*27.)+.13*sin(h*15.-t*21.);
          float warp=wave+flow.r*1.6+curl.r*.66+flow.g*.19;
          float side=abs(q.x+warp*(.21+.85*h));
          float pulse=mix(.97-h,1.-abs(h-.43)*1.94,fuel.w);
          float density=pulse-side*1.18+curl.r*1.48+flow.g*.44+curl.g*.26;
          float edge=smoothstep(0.,.21,1.-abs(q.x))*smoothstep(0.,.15,1.-abs(q.y));
          float opacity=smoothstep(-.15,.27,density)*edge*fuel.x;
          float k=clamp(density+.12+curl.b*.42,0.,1.);
          vec3 hot=mix(vec3(.79,.008,.001),vec3(1.,.21,.004),smoothstep(.11,.51,k));
          hot=mix(hot,vec3(1.,.98,.63),smoothstep(.42,.92,k));
          gl_FragColor=vec4(hot,opacity);
        }
        if(gl_FragColor.a<.01)discard;
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false;mesh.renderOrder=4;mesh.name='Llamas y brasas'
  scene.add(mesh)
  let count=0
  function draw(x,y,z,width,height,angle,pivot,opacity,time,phase,shape){
    if(opacity<.01||count>=limit)return
    const i=count++*12,b=buffer.array
    b[i]=x;b[i+1]=y;b[i+2]=z
    b[i+4]=width;b[i+5]=height;b[i+6]=angle;b[i+7]=pivot
    b[i+8]=opacity;b[i+9]=time;b[i+10]=phase;b[i+11]=shape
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

// Anchor house fires in the missing quadrant of the roof and the broken
// front wall. When a second hit drops the roof, move the fire down with it.
export function houseFires(b){
  const points=b.stage===1?
    [[4,b.eave+1,2,1],[10,b.eave-1,5,.78],[8,3,8,.9],[13,4,9,.45],[4,1.6,12,.34]]:
    [[-10,2,4,.8],[1,1,-3,1.14],[8,2,6,.9],[13,1,-6,.52],[-6,1,10,.45],[6,.7,13,.29]]
  return points.map(([x,y,z,power])=>{
    const p=new T.Vector3(x,y,z).multiply(b.root.scale).applyAxisAngle(new T.Vector3(0,1,0),b.root.rotation.y)
    p.add(b.root.position)
    return {x:p.x,y:p.y,z:p.z,power}
  })
}

export function vehicleFires(e,yaw=0,kind){
  const c=Math.cos(yaw),s=Math.sin(yaw),scale=kind==='jeep'?.64:1
  return [[-4.6,0,-.6,1.05],[.35,1.6,.63,.74],[-2,-1.6,3,.42],[3,-1,-2,.31]]
    .map(([u,h,v,power])=>({x:e.x+scale*(u*c-v*s),y:e.y+h,z:e.z+scale*(u*s+v*c),power:power*scale}))
}

export function detonation(draw,glow,e,t){
  const {x,y,z,size:s}=e,r=random(e.seed+237)
  const f=1-t/.64,flash=f**4,R=s*(7+Math.sqrt(t)*24)
  glow(x,y+4,z,R*2.9,R*1.8,flash*.96,0xff842b,0,1)
  glow(x,y+4,z,R*.95,R*.83,flash*1.38,0xffd364,0,.18)
  // Offset ignition times and velocities break the perimeter into jets.
  for(let i=0;i<12;i++){
    const a=i*2.4+r(),speed=r(),phase=r(),age=t-phase*.073
    if(age<=0)continue
    const travel=s*(1-Math.exp(-age*7))
    const dx=Math.cos(a)*travel*(4+speed*12),dz=Math.sin(a)*travel*(4+speed*12)
    const rise=travel*(5+r()*15)
    const u=age/(.25+speed*.29),opacity=clamp((1-u)*2,0,1)*Math.min(1,age*28)
    if(!opacity)continue
    const px=dx*right.x+dz*right.z,py=rise*cos-(dx*down.x+dz*down.z)*sin
    const tilt=Math.atan2(px,py)
    const width=s*(6+9*r())*(1-u*.45)
    draw(x+dx*.55,y+rise*.55+2,z+dz*.55,width,width+Math.hypot(px,py),tilt,.42,
      opacity,t*1.45+phase,phase,i%3?.84:.17)
    glow(x+dx*.51,y+rise*.52+2,z+dz*.51,width*1.8,width*1.5,opacity*.23,0xff761d,-tilt,1)
  }
}

// Rising embers have drag and curl with the wind. Impact sparks are
// ballistic and their streaks follow the velocity projected on the screen.
function sparks(draw,e,t){
  const r=random(e.seed+341)
  for(let j=0;j<46;j++){
    const a=r()*6.28,v=(13+41*r())*e.size,vy=(17+34*r())*e.size
    const age=t-r()*.08,fade=1-age/(.34+r()*.81),w=.45+r()*.78
    if(age<=0||fade<=0)continue
    const h=age*(vy-31*age)
    if(h<0)continue
    const vx=Math.sin(a)*v,vz=Math.cos(a)*v
    const px=vx*right.x+vz*right.z,py=(vy-62*age)*cos-(vx*down.x+vz*down.z)*sin
    draw(e.x+vx*age,e.y+h,e.z+vz*age,w,w+Math.hypot(px,py)*.125*fade,
      Math.atan2(px,py),.76,Math.min(1,fade*2),0,fade,-1)
  }
}

export function firelight(draw,glow,e,t,light){
  if(t<1.25)sparks(draw,e,t)
  if(!e.fires)return
  const r=random(e.seed+83),left=e.life-t
  const wind=.21+.12*Math.sin(t*3.8+e.seed)+.07*Math.sin(t*7)
  let brightest=0,source
  for(const p of e.fires){
    const {x,y,z,power}=p,phase=r()*6.28
    const elapsed=t-(1-power)*r()*.87
    const fuel=clamp((left-1.5-r()*2.6)/3,0,1)*clamp(elapsed*3,0,1)
    const pulse=.84+.2*Math.sin(t*6+phase)+.14*Math.sin(t*11.7+phase*3)+.1*Math.sin(t*19+phase)
    const scale=power*(e.collapse?1.24:1)
    const heat=fuel*scale*pulse
    if(heat>brightest){brightest=heat;source=p}
    const w=(2.6+5.7*scale)*Math.sqrt(fuel)
    glow(x,y+2,z,w*2.4,w*1.9,heat*.41,0xff751c,0,1)
    for(let i=0;i<4;i++){
      const k=r(),a=r()*6.28,d=scale*(i?1.6+r()*1.3:.36)
      const roll=Math.sin(t*(4+k*6)+a)
      const length=w*(i?.88+k*1.35:2.15)*(.86+.23*roll+.21*Math.sin(phase+t*5))
      draw(x+Math.sin(a)*d,y-.54,z+Math.cos(a)*d,w*(i?.51+k*.52:1.21),length,
        wind+.16*roll+.23*Math.cos(a),.09,fuel*(i?.77:1),k+elapsed*(.69+k*.6),k,0)
    }
    // Flecks are released in short showers, with cooling coals in the bed.
    for(let j=0;j<20;j++){
      const k=r(),a=r()*6.28,period=.87+r()*1.67,side=r()-.5
      const u=(t/period+k)%1,age=u*period
      const coal=j<5
      const fade=clamp((left-1+age)*.68,0,1)*clamp((elapsed-(coal?0:age))*3,0,1)
      if(!fade)continue
      const d=coal?power*2.6:power*3.6+age*4.1
      const curl=coal?a:a+side*age*2.9
      const dx=d*Math.sin(curl)+(coal?0:age*(2+age*1.5))
      const dz=d*Math.cos(curl)-(coal?0:age*2)
      const size=(coal?1.1:.64)+.61*k
      const flicker=.75+.23*Math.sin(phase+j+12*t)
      const h=coal?0:age*(7+power*6+k*6)
      draw(x+dx,y+h,z+dz,size,size+(coal?0:1.9*k),wind+side*1.6,.5,
        fade*flicker*(coal?.87:1-u**4),0,coal?.08:(1-u)**1.6,-1)
    }
  }
  const intensity=brightest*235
  if(intensity>light.intensity){light.position.set(source.x,source.y+4,source.z);light.intensity=intensity}
}
