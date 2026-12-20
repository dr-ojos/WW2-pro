import {buildingBlast} from './building-blast.js'
import dustBurst from '../assets/vfx/Explosion01-nofire_5x5.png'
import drift from '../assets/vfx/WispySmoke03_8x8.png'
import {shellImpact} from './shell-impact.js'
import {flameLayer,detonation,firelight} from './flames.js'
import * as T from 'three'
import {clamp,random} from './world.js'
import {desert,winter} from './theaters.js'
import {right,down,cos,sin} from './camera.js'
import {sheet,flipbook} from './flipbook.js'
import wisps from '../assets/vfx/WispySmoke01_8x8.png'

// Dust, water, muzzle flashes and exhaust still share the procedural atlas.
function billows(){
  const n=192,r=random(6581),data=new Uint8Array(4*n*n*4)
  for(let tile=0;tile<4;tile++){
    const layers=[5,10,21,42,84,166].map(size=>{
      const row=size+1,grid=Float32Array.from({length:row*row},r)
      return (u,v)=>{
        const x=u*size,y=v*size,i=Math.floor(x),j=Math.floor(y),k=i+j*row
        const a=x-i,b=y-j,s=a*a*(3-2*a),t=b*b*(3-2*b)
        return (grid[k]*(1-s)+grid[k+1]*s)*(1-t)+(grid[k+row]*(1-s)+grid[k+row+1]*s)*t-.5
      }
    })
    const density=new Float32Array(n*n)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const u=(i+.5)/n,v=(j+.5)/n
      let f=0
      for(let k=0;k<layers.length;k++)f+=layers[k](u,v)*.61**k
      density[j*n+i]=.79-2*Math.hypot(u-.5,v-.5)+.56*f
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i,o=(j*n*4+tile*n+i)*4
      const d=density[k],dv=d-density[Math.min(n-1,j+6)*n+Math.max(0,i-5)]
      const light=.52+.36*(j-i)/n+.98*dv+.26*Math.exp(-((d-.12)**2)*46)
      data[o]=255*clamp(light,.08,1)
      data[o+1]=255*clamp(d*1.85,0,1)
      data[o+2]=255*clamp((1-2*Math.hypot(i/n-.5,j/n-.5))*1.13,0,1)**2
      data[o+3]=255*clamp(d*3.5,0,1)*clamp(Math.min(i,j,n-1-i,n-1-j)/14,0,1)
    }
  }
  const tex=new T.DataTexture(data,n*4,n)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

// Use the same disintegrating outline in the colour and shadow passes.
const fieldShader=`
  varying vec2 stamp;
  varying vec4 pigment;
  varying float soft;
  uniform sampler2D atlas;
  uniform sampler2D wisps;
  varying float frame;
  ${flipbook}
  vec4 sampleCloud(){
    if(soft<0.){
      vec4 field=sequence(wisps,vec2(8.),stamp,frame);
      field.a*=smoothstep(-soft-.38,-soft+.28,field.a);
      return field;
    }
    #ifdef STRUCTURAL_DUST
      return sequence(atlas,vec2(5.),stamp,frame);
    #else
    vec4 field=texture2D(atlas,stamp);
    field.a=mix(field.a,field.b,soft);
    return field;
    #endif
  }`

function layer(scene,atlas,fire,structure=false){
  const quad=new T.PlaneGeometry(),g=new T.InstancedBufferGeometry()
  g.index=quad.index;g.setAttribute('position',quad.attributes.position);g.setAttribute('uv',quad.attributes.uv)
  const capacity=fire?640:structure?1024:2400
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(capacity*12),12).setUsage(T.DynamicDrawUsage)
  for(const [i,key] of ['origin','shape','tint'].entries())g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,4,i*4))
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:fire?T.AdditiveBlending:T.NormalBlending,
    defines:structure?{STRUCTURAL_DUST:1}:{},
    uniforms:{atlas:{value:atlas},wisps:{value:fire?null:sheet(structure?drift:wisps)}},
    vertexShader:`
      attribute vec4 origin,shape,tint;
      varying vec2 stamp;
      varying vec4 pigment;
      varying float soft,frame;
      void main(){
        vec4 center=viewMatrix*vec4(origin.xyz,1.);
        float c=cos(shape.z),s=sin(shape.z);
        center.xy+=mat2(c,s,-s,c)*(position.xy*shape.xy);
        #ifdef STRUCTURAL_DUST
          stamp=uv;
        #else
          stamp=shape.w<0.?uv:vec2((origin.w+uv.x)*.25,uv.y);
        #endif
        frame=origin.w;
        pigment=tint;
        soft=shape.w;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      ${fieldShader}
      void main(){
        vec4 field=sampleCloud();
        float alpha=field.a*pigment.a;
        if(alpha<.004)discard;
        ${fire?`
          vec3 hot=mix(vec3(.98,.16,.018),vec3(1.,.96,.72),field.g);
          gl_FragColor=vec4(pigment.rgb*mix(hot,vec3(1.),soft),alpha);
        `:`
          if(soft<0.){
            float light=.21+3.6*field.r*field.r;
            gl_FragColor=vec4(pigment.rgb*light,alpha);
          }else{
            #ifdef STRUCTURAL_DUST
              gl_FragColor=vec4(pigment.rgb*(.25+1.65*field.r),alpha);
            #else
              gl_FragColor=vec4(pigment.rgb*(.15+1.74*field.r*field.r),alpha);
            #endif
          }
        `}
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,m)
  mesh.name=fire?'Fuego':structure?'Columna de artillería':'Humo y polvo'
  mesh.frustumCulled=false;mesh.renderOrder=fire?5:structure?3.5:3
  if(!fire){
    // Face the same billows to the sun during the depth pass. Dithered
    // coverage lets light filter through the thinning plume onto any surface.
    mesh.castShadow=true
    m.shadowSide=T.FrontSide
    mesh.customDepthMaterial=new T.ShaderMaterial({
      defines:m.defines,uniforms:m.uniforms,vertexShader:m.vertexShader,
      fragmentShader:`
        ${fieldShader}
        void main(){
          float coverage=sampleCloud().a*max(0.,pigment.a-.12)*.63;
          float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))+stamp.x*.13));
          if(coverage<=threshold)discard;
          gl_FragColor=vec4(1.);
        }`
    })
  }
  scene.add(mesh)
  const color=new T.Color()
  let count=0
  function puff(x,y,z,w,h,opacity,tint,angle,soft=0,tile=0){
    if(opacity<.009||count>=capacity)return
    const o=count++*12,a=buffer.array
    a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=soft<0.?tile%64:structure?Math.min(24,tile):tile%4
    a[o+4]=w;a[o+5]=h;a[o+6]=angle;a[o+7]=soft
    color.set(tint).toArray(a,o+8);a[o+11]=opacity
  }
  puff.flush=()=>{
    g.instanceCount=count
    if(count){
      buffer.clearUpdateRanges();buffer.addUpdateRange(0,count*12);buffer.needsUpdate=true
    }
    count=0
  }
  return puff
}

export function blastPlumes(scene){
  const flames=flameLayer(scene)
  const atlas=billows(),smoke=layer(scene,atlas,false),fire=layer(scene,atlas,true)
  // Keep a separate budget for long-lived columns during a full barrage.
  const roof=layer(scene,sheet(dustBurst),false,true)
  const dust=desert?0xdcb386:winter?0xe4e6e7:0xb89c7a
  // Negative softness selects animated soot. Each parcel erodes and
  // rolls through the simulation at its own rate, including in shadows.
  function soot(x,y,z,w,h,opacity,tint,angle,erosion,tile){
    smoke(x,y,z,w,h,opacity,tint,angle,-.015-erosion,tile*17+erosion*21)
  }
  function column(e,t,fade){
    const {x,y,z,seed,burning,life,size:s}=e
    const r=random(seed+387)
    const lean=(r()-.5)*12,stretch=.79+r()*.45,spreadScale=.76+r()*.56
    const breeze=1.7+r()*1.4
    const period=burning?5.6:life
    const source=e.fires?.[0]
    // Early hot gases surge upwards. Heavier, slower trails connect the
    // head to the impact, then settle and uncover the crater.
    for(let j=0;j<(burning?27:19);j++){
      const phase=r(),speed=r(),reach=r(),a=r()*6.28,roll=r()-.5
      const head=j<9,stem=j>=16
      const age=burning?(t+(j+phase)*period/27)%period:t-phase*(head?.16:stem?.66:.36)
      if(age<0||age>t+.025)continue
      const f=age/period
      const lift=1-Math.exp(-age*1.8)
      const rise=burning?age*(10+speed*4):
        s*stretch*(lift*(head?16:stem?2:8)+age*3.3)*(speed*.73+.6)
      const spread=s*spreadScale*(burning?.53:1)*(head?9:stem?7:8)*(.36+reach)*(lift+age*.19)
      const angle=a+roll*age*.86
      const drift=age*(breeze+age*(.42+speed*.43))
      const px=(source?.x??x)+Math.cos(angle)*spread+drift+lean*lift*s
      const pz=(source?.z??z)+Math.sin(angle)*spread+drift*.33
      const w=s*(burning?1.26:1)*(5+lift*(head?11:stem?6:8)+age*3.4)*(.75+speed*.53)
      const shade=burning?(head?0x3c3b3a:0x29282a):
        head?(speed>.54?0x554e46:0x393639):stem?0x39312a:0x262425
      const density=burning?1-f:Math.max(0,1-f*(stem?1.55:head?.93:1.14))
      const opacity=Math.min(age*6,1)*fade*density**(burning?.83:1.17)
      soot(px,(source?.y??y)+rise+2,pz,w,w*(1.05+reach*.32),opacity,shade,roll*.78+Math.sin(angle)*.26,
        f*f*(.77+reach*.44)+.13*phase,j+age*(.41+.17*speed))
      // Wisps peel away from the rising column. Lower eddies lag behind
      // in the lee of the crater and merge with the dust.
      if(j%4===0){
        const trail=stem?.24:.82
        smoke(px-drift*(1-trail),(source?.y??y)+rise*trail+2,pz,w*1.72,w*1.43,
          opacity*.31,stem?0x55453a:0x423f3b,angle,.04,j/4)
      }
    }
  }
  function burst(e,t,light){
    const {x,y,z,size:s,water,seed,life}=e
    const fade=clamp((life-t)/1.65,0,1)
    if(e.small){
      const width=e.tracked?5+t*4:6+t*7
      smoke(x+t,y+t,z,width,width*(e.tracked?.41:.65),fade*.4,dust,.2+t,.42)
      return
    }
    if(e.structure){
      buildingBlast(e,t,roof,fire,flames,light)
      return
    }
    if(e.ordnance){
      shellImpact(e,t,smoke,fire,flames,light,dust)
      if(!water&&!e.face)column(e,t,fade)
      return
    }
    if(t<1.27&&!water&&!e.collapse){
      detonation(flames,fire,e,t)
      const intensity=(e.burning?2350:1440)*Math.max(0,1-t/(e.burning?.43:.26))**3*s*s
      if(intensity>light.intensity){light.position.set(x,y+6,z);light.intensity=intensity}
    }
    // Dust travels out low and fast. Above it the erupting soil separates
    // into fingers. Their tips lose momentum and begin to fall.
    if(t<2.7){
      const spread=random(seed+531)
      for(let j=0;j<18;j++){
        const a=j*2.4+spread()*.6,d=(10+spread()*17)*s*(1-Math.exp(-t*4))
        const w=s*(4+t*11)*(1+spread()*.6)
        smoke(x+d*Math.cos(a)+t*2,y+1+t*2,z+d*Math.sin(a),w,w*.56,
          (water?.61:.39)*(1-t/2.7)**1.6,water?0xd4e3e7:winter?0xbcb4a5:dust,spread()-.5,.23,j)
      }
    }
    if(t<1.32){
      const jets=random(seed+941)
      for(let j=0;j<(water?13:e.burning?6:e.grenade?7:11);j++){
        const angle=j*2.4+jets()*.9,v=(12+jets()*42)*s,vy=(26+jets()*59)*s
        const flight=(1-Math.exp(-t*2.7))*.47
        const dx=Math.cos(angle)*flight*v,dz=Math.sin(angle)*flight*v
        const px=dx*right.x+dz*right.z,py=flight*vy*cos-(dx*down.x+dz*down.z)*sin
        const lean=-Math.atan2(px,py),len=Math.hypot(px,py)
        const decay=Math.max(0,1-t/.78)
        if(!water&&decay>0){
          soot(x+dx*.58,y+flight*vy*.58,z+dz*.58,s*(2.2+t*7),len*1.3,
            decay,0x29211b,lean,t*.42,j)
        }
        for(let k=0;k<6;k++){
          const f=.16+k*.164,d=flight*v*f
          const h=flight*vy*f-14*t*t
          const w=s*(3.7+jets()*4.3)*(1.33-.53*f+t)
          if(h<-.5)continue
          const px=x+Math.cos(angle)*d,pz=z+Math.sin(angle)*d
          if(water)smoke(px,y+h,pz,w,w*1.22,(1-t/1.32)**1.25,0xe2f3ff,angle+.7*k,.04,k+j)
          else soot(px,y+h,pz,w,w*1.22,(1-t/1.32)**.84,j%3?0x352a23:0x584333,
            .38*Math.sin(angle+.7*k),t*.47,k+j)
        }
      }
    }
    if(water||e.collapse&&!e.fires)return
    column(e,t,fade)
    firelight(flames,fire,e,t,light)
  }
  return {smoke,fire,flames,burst,flush(){smoke.flush();roof.flush();flames.flush();fire.flush()}}
}
