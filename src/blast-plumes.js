import {flameLayer,detonation,firelight} from './flames.js'
import * as T from 'three'
import {clamp,random} from './world.js'
import {desert,winter} from './theaters.js'
import {offset,cos,sin} from './camera.js'

const right=offset(1,0),down=offset(0,1)

// Bake a second row for soot. Warp a cluster of lobes, then sample its
// relief towards the sun. The folds behind a ridge stay in deep shadow.
function sootTile(data,n,tile,noise){
  const r=random(390+tile*128)
  const lobes=[[0,0,.244]]
  for(let j=0;j<13;j++){
    const a=j*2.4+r()*.66,d=.12+r()*.126
    lobes.push([d*Math.cos(a),d*Math.sin(a),.105+r()*.095])
  }
  const relief=new Float32Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=(i+.5)/n,v=(j+.5)/n
    const x=u-.5+.136*noise[0](u,v)+.06*noise[2](u,v)
    const y=v-.5+.136*noise[1](u,v)+.06*noise[2](v,u)
    let h=0
    for(const [cx,cy,radius] of lobes){
      h=Math.max(h,radius*radius-(x-cx)**2-(y-cy)**2)
    }
    const detail=noise[2](u,v)+.55*noise[3](u,v)+.29*noise[4](u,v)+.15*noise[5](u,v)
    const depth=Math.sqrt(h)+.066*detail
    relief[i+n*j]=depth
    const o=((n+j)*n*4+tile*n+i)*4
    data[o+1]=255*clamp(depth*5,0,1)
    data[o+2]=255*clamp(.49+detail*.86,0,1)
    data[o+3]=255*clamp((depth-.009)*7.6,0,1)*clamp(Math.min(i,j,n-1-i,n-1-j)/17,0,1)
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=i+n*j,h=relief[k]
    let exposure=0
    for(const step of [5,11,20,35]){
      const ahead=relief[Math.max(i-step,0)+n*Math.min(j+step,n-1)]
      exposure+=clamp(.32+(h-ahead)*n*.66/step,0,1)*.25
    }
    data[((n+j)*n*4+tile*n+i)*4]=255*clamp(exposure+.22*(j-i)/n,0,1)
  }
}

// Keep dust, water, muzzle flashes and exhaust on the first row.
function billows(){
  const n=192,r=random(6581),data=new Uint8Array(4*n*2*n*4)
  for(let tile=0;tile<4;tile++){
    const layers=[5,10,21,42,84,166].map(size=>{
      const row=size+1,grid=Float32Array.from({length:row*row},r)
      return (u,v)=>{
        const x=u*size,y=v*size,i=Math.floor(x),j=Math.floor(y),k=i+j*row
        const a=x-i,b=y-j,s=a*a*(3-2*a),t=b*b*(3-2*b)
        return (grid[k]*(1-s)+grid[k+1]*s)*(1-t)+(grid[k+row]*(1-s)+grid[k+row+1]*s)*t-.5
      }
    })
    sootTile(data,n,tile,layers)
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
  const tex=new T.DataTexture(data,n*4,n*2)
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
  vec4 sampleCloud(){
    vec4 field=texture2D(atlas,stamp);
    if(soft<0.){
      float density=.56*field.g+.44*field.b;
      field.a*=smoothstep(-soft-.34,-soft+.12,density);
    }else{
      field.a=mix(field.a,field.b,soft);
    }
    return field;
  }`

function layer(scene,atlas,fire){
  const quad=new T.PlaneGeometry(),g=new T.InstancedBufferGeometry()
  g.index=quad.index;g.setAttribute('position',quad.attributes.position);g.setAttribute('uv',quad.attributes.uv)
  const capacity=fire?640:2400
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(capacity*12),12).setUsage(T.DynamicDrawUsage)
  for(const [i,key] of ['origin','shape','tint'].entries())g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,4,i*4))
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:fire?T.AdditiveBlending:T.NormalBlending,
    uniforms:{atlas:{value:atlas}},
    vertexShader:`
      attribute vec4 origin,shape,tint;
      varying vec2 stamp;
      varying vec4 pigment;
      varying float soft;
      void main(){
        vec4 center=viewMatrix*vec4(origin.xyz,1.);
        float c=cos(shape.z),s=sin(shape.z);
        center.xy+=mat2(c,s,-s,c)*(position.xy*shape.xy);
        stamp=vec2((origin.w+uv.x)*.25,(uv.y+float(shape.w<0.))*.5);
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
            float light=.105+2.58*pow(field.r,2.5);
            gl_FragColor=vec4(pigment.rgb*light,alpha);
          }else{
            gl_FragColor=vec4(pigment.rgb*(.15+1.74*field.r*field.r),alpha);
          }
        `}
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,m)
  mesh.name=fire?'Fuego':'Humo y polvo'
  mesh.frustumCulled=false;mesh.renderOrder=fire?5:3
  if(!fire){
    // Face the same billows to the sun during the depth pass. Dithered
    // coverage lets light filter through the thinning plume onto any surface.
    mesh.castShadow=true
    m.shadowSide=T.FrontSide
    mesh.customDepthMaterial=new T.ShaderMaterial({
      uniforms:m.uniforms,vertexShader:m.vertexShader,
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
    a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=tile%4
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
  const dust=desert?0xdcb386:winter?0xe4e6e7:0xb89c7a
  // Negative softness selects the soot row. As each parcel thins, its
  // least dense portions break up before the heavier folds.
  function soot(x,y,z,w,h,opacity,tint,angle,erosion,tile){
    smoke(x,y,z,w,h,opacity,tint,angle,-.015-erosion,tile)
  }
  function column(e,t,fade){
    const {x,y,z,seed,burning,life,size:s}=e
    const r=random(seed+387)
    const lean=(r()-.5)*12,stretch=.79+r()*.45,spreadScale=.76+r()*.56
    const breeze=1.7+r()*1.4
    const period=burning?5.6:life
    // Early hot gases surge upwards. Heavier, slower trails connect the
    // head to the impact, then settle and uncover the crater.
    for(let j=0;j<(burning?36:24);j++){
      const phase=r(),speed=r(),reach=r(),a=r()*6.28,roll=r()-.5
      const head=j<9,stem=j>=16
      const age=burning?(t+phase*period)%period:t-phase*(head?.16:stem?.66:.36)
      if(age<0||age>t+.025)continue
      const f=age/period
      const lift=1-Math.exp(-age*1.8)
      const rise=burning?age*(10+speed*5):
        s*stretch*(lift*(head?16:stem?2:8)+age*3.3)*(speed*.73+.6)
      const spread=s*spreadScale*(head?9:stem?7:8)*(.36+reach)*(lift+age*.19)
      const angle=a+roll*age*.86
      const drift=age*(breeze+age*(.54+speed*.78))
      const px=x+Math.cos(angle)*spread+drift+lean*lift*s
      const pz=z+Math.sin(angle)*spread-age*(1.1+reach*2.4)
      const w=s*(5+lift*(head?11:stem?6:8)+age*3.4)*(.75+speed*.53)
      const shade=burning?(head?0x3c3b3a:0x29282a):
        head?(speed>.54?0x554e46:0x393639):stem?0x39312a:0x262425
      const density=burning?1-f:Math.max(0,1-f*(stem?1.55:head?.93:1.14))
      const opacity=Math.min(age*6,1)*fade*density**1.17
      soot(px,y+rise+2,pz,w,w*(1.05+reach*.32),opacity,shade,roll*.78+Math.sin(angle)*.26,
        f*f*(.77+reach*.44)+.13*phase,j)
      // Wisps peel away from the rising column. Lower eddies lag behind
      // in the lee of the crater and merge with the dust.
      if(j%4===0){
        const trail=stem?.24:.82
        smoke(px-drift*(1-trail),y+rise*trail+2,pz,w*1.72,w*1.43,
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
    if(t<.64&&!water){
      detonation(flames,fire,e,t)
      const intensity=3200*(1-t/.64)**2*s*s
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
          .61*(1-t/2.7)**1.6,water?0xd4e3e7:dust,spread()-.5,.23,j)
      }
    }
    if(t<1.32){
      const jets=random(seed+941)
      for(let j=0;j<13;j++){
        const angle=j*2.4+jets()*.9,v=(12+jets()*42)*s,vy=(26+jets()*59)*s
        const flight=(1-Math.exp(-t*2.7))*.47
        const dx=Math.cos(angle)*flight*v,dz=Math.sin(angle)*flight*v
        const px=dx*right.x+dz*right.z,py=flight*vy*cos-(dx*down.x+dz*down.z)*sin
        const lean=-Math.atan2(px,py),len=Math.hypot(px,py)
        const decay=Math.max(0,1-t/.78)
        if(!water&&decay>0){
          soot(x+dx*.58,y+flight*vy*.58,z+dz*.58,s*(2.2+t*7),len*1.3,
            decay,0x29211b,lean,t*.42,j)
          fire(x+dx*.78,y+flight*vy*.78,z+dz*.78,.85*s,len*.93,
            decay**2*(.6+.55*(j%3)),0xffc778,lean,.27,j)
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
    if(water)return
    column(e,t,fade)
    firelight(flames,fire,e,t,light)
  }
  return {smoke,fire,burst,flush(){smoke.flush();flames.flush();fire.flush()}}
}
