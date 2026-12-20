import * as T from 'three'
import {wear} from './weather-map.js'

// Integrate a narrow, broken jet around the bore. Coordinates are in units
// of jet length, so the same material works in the workshop and the battle.
const material=new T.ShaderMaterial({
  uniforms:{field:{value:wear}},transparent:true,depthWrite:false,
  blending:T.AdditiveBlending,
  vertexShader:`
    attribute vec4 origin,barrel;
    attribute vec2 profile;
    varying vec2 screen;
    varying vec3 axis,phase;
    void main(){
      vec4 tip=modelViewMatrix*vec4(origin.xyz,1.);
      vec3 bore=mat3(modelViewMatrix)*barrel.xyz;
      float size=length(bore)*origin.w;
      axis=normalize(bore);
      phase=vec3(barrel.w,profile);
      screen=position.xy*vec2(1.72,1.56)+vec2(.39,0.);
      vec2 across=normalize(axis.xy+vec2(.00001,0.));
      screen.x*=max(.55,length(axis.xy));
      tip.xy+=mat2(across,vec2(-across.y,across.x))*screen*size;
      tip.z+=clamp(screen.x,0.,.84)*axis.z*size;
      gl_Position=projectionMatrix*tip;
    }`,
  fragmentShader:`
    uniform sampler2D field;
    varying vec2 screen;
    varying vec3 axis,phase;
    void main(){
      float age=phase.x,seed=phase.y,spread=phase.z;
      float side=length(axis.xy);
      float px=clamp(fwidth(screen.y),.002,.34);
      vec2 uv=screen*vec2(.82,1.38)+vec2(seed-.41*age,seed*.53);
      vec2 warp=texture2D(field,uv).rg-.5;
      float jitter=texture2D(field,uv*2.43).r-.5;
      // Large bores have room for a second turbulent envelope around
      // the narrow hot throat. Advect the noise towards the open end.
      bool cannon=spread>1.5;
      if(cannon){
        vec2 eddy=texture2D(field,uv*3.1+warp*.46-vec2(age*.27,0.)).rg-.5;
        warp=warp*.86+eddy*.37;
        jitter=jitter*.78+eddy.y*.49;
      }
      float base=screen.x*axis.z/max(side,.35);
      float glow=0.,heat=0.;
      // The constrained ray interval covers more depth when facing the barrel.
      float stepZ=.048/max(side,.32);
      for(int i=0;i<11;i++){
        float z=base+float(i-5)*stepZ;
        float u=screen.x*side+z*axis.z;
        if(u<-.025||u>1.06)continue;
        vec2 radial=vec2(screen.y,z*side-screen.x*axis.z);
        float x=max(0.,u);
        vec2 p=radial+warp*(.03+.24*x)+jitter*vec2(.16,-.12)*x;
        float angle=atan(p.y,p.x+.0001)+seed+age*.75;
        float petals=pow(.5+.5*cos(angle*3.+sin(angle*2.+seed)),4.);
        float edge=(.022+.097*sin(pow(x,.74)*3.14))*(.48+.84*petals)*spread;
        edge+=.063*petals*smoothstep(.04,.18,x)*(1.-smoothstep(.29,.65,x));
        if(cannon){
          float plume=smoothstep(.07,.35,x)*(1.-smoothstep(.46,.99,x));
          edge=edge*.76+plume*(.083+warp.x*.28+jitter*.18)*(.6+age);
        }
        edge*=1.+warp.y*1.32+jitter*.91;
        float r=length(p);
        float width=max(.012,edge+px*.31);
        float envelope=(1.-smoothstep(.36,1.03,x+warp.x*.38)) * smoothstep(-.025,.018,u);
        float density=exp(-1.6*r*r/(width*width))*envelope;
        if(cannon)density*=max(0.,1.+(jitter*2.5+warp.y*2.-age)*x);
        glow+=density;
        heat+=density*density*(1.-.74*x);
      }
      float radius=length((screen-vec2(.22*side,0.))*vec2(1.45,1.9));
      float halo=exp(-radius*5.)*(1.-smoothstep(.69,1.05,radius));
      float fade=(1.-smoothstep(.12,1.,age));
      vec3 rgb=vec3(1.,.205,.018)*(glow*.54+.36*halo)+vec3(.95,.81,.53)*heat*.69;
      if(cannon)rgb*=vec3(.87,.73,.62);
      rgb=1.-exp(-rgb*fade*vec3(1.45,1.12,.9));
      if(rgb.r<.007)discard;
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb*=smoothstep(0.,.16,rgb.r);
    }`
})

export function flashBatch(parent,capacity=128,name='Fogonazos'){
  const quad=new T.PlaneGeometry(),geometry=new T.InstancedBufferGeometry()
  geometry.index=quad.index
  geometry.setAttribute('position',quad.attributes.position)
  const data=new T.InstancedInterleavedBuffer(new Float32Array(capacity*10),10).setUsage(T.DynamicDrawUsage)
  for(const [key,n,i] of [['origin',4,0],['barrel',4,4],['profile',2,8]]){
    geometry.setAttribute(key,new T.InterleavedBufferAttribute(data,n,i))
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false;mesh.renderOrder=6;mesh.name=name
  geometry.instanceCount=0
  parent.add(mesh)
  let count=0
  return {
    emit(p,a,size,age,seed,spread){
      if(count===capacity||age>=1)return
      const i=count++*10,b=data.array
      p.toArray(b,i);b[i+3]=size
      a.toArray(b,i+4);b[i+7]=age
      b[i+8]=seed;b[i+9]=spread
    },
    flush(){
      geometry.instanceCount=count
      if(count){
        data.clearUpdateRanges();data.addUpdateRange(0,count*10);data.needsUpdate=true
      }
      count=0
    },
    dispose(){mesh.removeFromParent();geometry.dispose()}
  }
}
