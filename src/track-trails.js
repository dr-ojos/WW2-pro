import * as T from 'three'
import {wear} from './patina.js'
import {metre} from './scale.js'
import {trackSurface,onBridge,river,road} from './world.js'
import {desert,winter} from './theaters.js'

// Centre from hull axis, shoe width and link pitch in model metres.
const shoes={
  cromwell:[1.255,.356,.1016],is2:[1.21,.65,.162],
  sherman:[1.054,.421,.1524],churchill:[1.345,.559,.2021],t34:[1.225,.50,.172],
  panzer:[1.22,.40,.12],panther:[1.305,.66,.15],tiger:[1.411,.725,.13],stug:[1.255,.40,.12]
}

// A single bounded pair of ribbons for the whole battle. Independent travel
// on both sides keeps the spacing of the cleats constant through a turn.
export function trackTrails(scene){
  const capacity=16384,history=new WeakMap(),geo=new T.BufferGeometry()
  const data=new T.InterleavedBuffer(new Float32Array(capacity*8*8),8).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
  geo.setAttribute('printData',new T.InterleavedBufferAttribute(data,4,3))
  geo.setAttribute('firmness',new T.InterleavedBufferAttribute(data,1,7))
  const indices=new Uint32Array(capacity*12)
  for(let i=0;i<capacity*2;i++){
    const v=i*4
    indices.set([v,v+1,v+2,v+2,v+1,v+3],6*i)
  }
  geo.setIndex(new T.BufferAttribute(indices,1))
  geo.setDrawRange(0,0)
  const now={value:0}
  const mat=new T.ShaderMaterial({
    uniforms:{now,grain:{value:wear},soil:{value:new T.Color(desert?0x795735:winter?0x60594d:0x2b1b10)}},
    vertexShader:`
      attribute vec4 printData;
      attribute float firmness;
      varying vec4 stamp;
      varying vec2 at;
      varying float pressure;
      void main(){
        stamp=printData;
        pressure=firmness;
        at=position.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float now;
      uniform sampler2D grain;
      uniform vec3 soil;
      varying vec4 stamp;
      varying vec2 at;
      varying float pressure;
      void main(){
        vec3 soilNoise=texture2D(grain,at*.026).rgb;
        vec3 grit=texture2D(grain,at*.119).rgb;
        float side=abs(stamp.x+(soilNoise.g-.5)*.64)+(grit.g-.5)*.67;
        float edge=1.-smoothstep(.61,1.22,side);
        float phase=stamp.y-stamp.w*side*.62+.42*(grit.r-.5)+.18*(grit.b-.5);
        float detail=1.-smoothstep(.18,.92,fwidth(phase));
        float link=mix(.38,1.-smoothstep(.04,.36,abs(fract(phase)-.5)),detail);
        float contact=smoothstep(.31,.66,soilNoise.r*.55+soilNoise.g*.25+grit.b*.20);
        float imprint=mix(.20,.82,contact)*pressure;
        float fade=1.-smoothstep(70.,150.,now-stamp.z);
        float alpha=edge*fade*imprint*(.58+link*.44+.66*(grit.g-.5));
        vec3 earth=soil*(.58+soilNoise.b+.52*(grit.r-.5))*(1.-.67*link);
        float scuff=1.-smoothstep(.04,.24,abs(fract(phase)-.23));
        earth+=vec3(.056,.037,.018)*scuff*detail*grit.g;
        // Broken ridges of mud squeezed out beside fresh track shoes.
        float spill=smoothstep(1.,1.15,pressure)*smoothstep(.8,1.08,side)*(1.-smoothstep(1.11,1.64,side));
        float chunks=smoothstep(.38,.67,grit.b+.42*(soilNoise.r-.5)+.15*link);
        float ridge=spill*chunks;
        earth=mix(earth,soil*(1.12+2.5*grit.g),ridge);
        gl_FragColor=vec4(earth,min(1.,alpha+.76*fade*ridge));
        #include <colorspace_fragment>
      }`,
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.name='track-trails';mesh.frustumCulled=false;mesh.renderOrder=-3
  scene.add(mesh)
  let count=0,uploaded=0
  function step(u,distance,time){
    const {x,z,yaw,kind}=u
    const bridge=onBridge(x,z)
    if(!bridge&&Math.abs(x-river(z))<57){history.delete(u);return}
    const [half,width,pitch]=shoes[kind]
    const px=x-distance*Math.cos(yaw),pz=z-distance*Math.sin(yaw)
    let last=history.get(u)
    if(!last||Math.hypot(px-last.x,pz-last.z)>.01||last.bridge!==bridge){
      last={x:px,z:pz,yaw,bridge,phase:[0,0]}
      history.set(u,last)
    }
    const angle=Math.atan2(Math.sin(yaw-last.yaw),Math.cos(yaw-last.yaw))
    const n=Math.ceil(Math.max(Math.abs(angle)/.24,distance/1.1))
    const initial=last.yaw
    for(let j=1;j<=n;j++){
      const a=initial+angle*j/n,dx=px+(x-px)*j/n,dz=pz+(z-pz)*j/n
      let k=(count++%capacity)*64
      for(let i=0;i<2;i++){
        const offset=(i?1:-1)*metre*half
        const cx=dx-offset*Math.sin(a),cz=dz+offset*Math.cos(a)
        const lx=last.x-offset*Math.sin(last.yaw),lz=last.z+offset*Math.cos(last.yaw)
        const travel=Math.hypot(cx-lx,cz-lz,trackSurface(cx,cz)-trackSurface(lx,lz))/(pitch*metre)
        for(let end=0;end<2;end++)for(const side of [-1.72,1.72]){
          const b=end?a:last.yaw,r=width*metre*.5*side
          const sx=(end?cx:lx)-r*Math.sin(b),sz=(end?cz:lz)+r*Math.cos(b)
          const buf=data.array
          buf[k++]=sx;buf[k++]=trackSurface(sx,sz)+.038;buf[k++]=sz
          buf[k++]=side;buf[k++]=last.phase[i]+end*travel;buf[k++]=time
          buf[k++]=kind==='sherman'?1:0
          buf[k++]=bridge?.26:road(sx,sz)?1.16:1
        }
        last.phase[i]=(last.phase[i]+travel)%1
      }
      last.x=dx;last.z=dz;last.yaw=a
    }
  }
  function update(time){
    now.value=time
    if(count===uploaded)return
    const size=Math.min(count-uploaded,capacity),start=(count-size)%capacity
    const first=Math.min(size,capacity-start)
    data.addUpdateRange(start*64,first*64)
    if(size>first)data.addUpdateRange(0,(size-first)*64)
    data.needsUpdate=true
    geo.setDrawRange(0,12*Math.min(count,capacity))
    uploaded=count
  }
  return {step,update}
}
