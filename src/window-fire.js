import * as T from 'three'
import {clamp,random} from './world.js'
import {worldPoint} from './stalingrad-map.js'
import {down} from './camera.js'
import {wear} from './weather-map.js'
import {flameAtlas} from './flames.js'
import {flipbook} from './flipbook.js'

// Resolve once, in building coordinates. No dependence on the camera or on
// whether the player watched the initial impact. Hot gases climb a storey
// faster than a fire crosses a room, and reach the opposite facade later.
export function ignition(b,hit){
  const r=random(14375+b.id*731)
  const rooms=b.root.userData.vents.map(v=>{
    const {x,z}=worldPoint(b,v.x,v.z)
    const nx=b.c*v.nx-b.s*v.nz,nz=b.s*v.nx+b.c*v.nz
    return {...v,x,z,nx,nz,y:v.y+b.root.position.y,phase:r()*64,
      strength:.48+r()*.71,life:5+r()*4.9,
      distance:Math.hypot(x-(hit?.x??b.x),z-(hit?.z??b.z))+v.level*4+r()*2}
  })
  rooms.sort((a,b)=>a.distance-b.distance)
  if(!hit)return rooms.slice(0,2).map(p=>({...p,start:-10,life:Infinity,strength:p.strength*.52}))
  const origin=rooms[0]
  for(const p of rooms){
    const dx=p.x-origin.x,dz=p.z-origin.z
    const across=Math.abs(dx*origin.nx+dz*origin.nz)
    const along=Math.abs(dx*origin.nz-dz*origin.nx)
    const travel=along*.139+across*.093+p.level*.82
    p.start=hit.when+.12+(p===origin?0:travel*(.88+.22*r())+.18+r()*.62)
    // Some rooms smoulder without growing into a full jet.
    if(p!==origin&&r()<.26)p.strength*=.29
  }
  return rooms.sort((a,b)=>a.start-b.start)
}

// A recess, a scorch mark and curved tongues share one instanced draw.
// The first vertices are inside the window. The flow clears the lintel
// before turning upward, so the root stays behind the real window bars.
export function windowFires(scene){
  const grid=new T.PlaneGeometry(1,1,6,12),geo=new T.InstancedBufferGeometry()
  geo.index=grid.index
  for(const key of ['position','uv'])geo.setAttribute(key,grid.attributes[key])
  const limit=4096,stride=12
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(limit*stride),stride).setUsage(T.DynamicDrawUsage)
  for(const [i,name] of ['sill','wall','burn'].entries()){
    geo.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4))
  }
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{flame:{value:flameAtlas},grain:{value:wear}},
    vertexShader:`
      attribute vec4 sill,wall,burn;
      varying vec2 st;
      varying vec4 fuel;
      varying float mode;
      void main(){
        float w=wall.z,h=wall.w,u=uv.x-.5,t=uv.y;
        vec3 normalOut=vec3(wall.x,0.,wall.y);
        vec3 tangent=vec3(wall.y,0.,-wall.x);
        vec3 p=sill.xyz;
        mode=sill.w;
        if(mode<0.){
          p+=tangent*u*w-normalOut*.54;
          p.y+=t*h;
        }else if(mode==0.){
          p+=tangent*u*(w+3.)+normalOut*.038;
          p.y+=h+t*3.32;
        }else{
          float second=mod(mode-1.,2.);
          float progress=smoothstep(.015,.48,t),tip=t*t;
          float heat=burn.x;
          float angle=burn.z+second*3.;
          float side=(second-.5)*.38+tip*(.36*sin(angle+t*4.)+.15*wall.y-.09*wall.x);
          side+=.12*sin(burn.w+angle*.63+t*7.)*progress;
          float width=w*(1.46-second*.46)*(.75+.5*progress);
          float outflow=min(w,5.)*(.42+heat*.55-second*.19);
          // Give the column a soft cross section at grazing angles.
          // It rises from the bend in the jet, just outside the reveal.
          if(mode==3.){
            vec3 across=vec3(viewMatrix[0].x,0.,viewMatrix[2].x);
            p+=tangent*w*(side*.6+.1);
            p+=normalOut*(outflow*(.43+.63*t)+.32*sin(t*8.+angle));
            p+=across*(u*w*(1.47+.68*progress));
            p.y+=h*.16+t*(7.+heat*12.);
          }else{
            p+=tangent*(u*width+w*side);
            p+=normalOut*(-.75+outflow*progress+progress*(1.-4.*u*u)+.4*tip);
            p.y+=h*(.19+.35*progress+second*.2)+t*(3.+heat*12.)*(1.-second*.29);
            p.y+=.61*sin(u*7.+angle+t*5.)*progress;
          }
          p.y+=u*.8*sin(angle*.84+burn.w)*progress;
        }
        st=uv;fuel=burn;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D flame,grain;
      varying vec2 st;
      varying vec4 fuel;
      varying float mode;
      ${flipbook}
      void main(){
        float heat=fuel.x;
        vec2 uv=st;
        if(mode==0.){
          vec2 q=vec2(uv.x*2.-1.,uv.y);
          vec3 dirt=texture2D(grain,uv*vec2(.7,.23)+fuel.w).rgb-.5;
          float soot=1.-smoothstep(.38,1.,length(q)+dirt.g*.76+dirt.r*.62);
          float reflected=heat*pow(1.-uv.y,2.)*(.83+dirt.g);
          gl_FragColor=vec4(mix(vec3(.009,.006,.005),vec3(1.,.143,.012),reflected),soot*fuel.y*.78);
        }else{
          vec2 flow=texture2D(grain,uv*.6-vec2(fuel.w,fuel.y/64.)).rg-.5;
          if(mode<0.)uv=vec2(.26+.41*uv.x,.14+.34*uv.y)+.23*flow;
          else if(mode>1.5)uv.x=1.-uv.x;
          if(mode==3.)uv.y=.84*uv.y;
          vec4 gas=sequence(flame,vec2(16.,4.),uv+flow*.066,fuel.y);
          float a=1.-pow(1.-clamp(gas.a,0.,1.),1.9);
          vec3 c=sRGBTransferEOTF(gas).rgb*vec3(1.73,.89,.55);
          if(mode<0.){
            vec4 rear=sequence(flame,vec2(16.,4.),vec2(1.-uv.x,uv.y+.095),mod(fuel.y+29.,64.));
            c=mix(vec3(.25,.009,.001),mix(c,sRGBTransferEOTF(rear).rgb,.55),max(a,rear.a));
            c*=vec3(.98,.58,.39)*(.73+.64*flow.g);
            gl_FragColor=vec4(c*heat,min(1.,heat*2.3));
          }else{
            a*=smoothstep(.035,.15,st.y)*min(1.,heat*1.53);
            if(mode==3.)a*=smoothstep(.04,.32,st.y+flow.g*.12)*(1.-smoothstep(.78,.99,st.y));
            else a*=.54+flow.r*.6;
            gl_FragColor=vec4(c*(.55+.59*heat),a);
          }
        }
        if(gl_FragColor.a<.012)discard;
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geo,material)
  mesh.name='Fuego en ventanas';mesh.frustumCulled=false;mesh.renderOrder=4
  scene.add(mesh)
  let count=0
  function put(p,mode,heat,frame,phase){
    if(count>=limit)return
    const i=count++*stride,a=buffer.array
    a[i]=p.x;a[i+1]=p.y;a[i+2]=p.z;a[i+3]=mode
    a[i+4]=p.nx;a[i+5]=p.nz;a[i+6]=p.width;a[i+7]=p.height
    a[i+8]=heat;a[i+9]=frame;a[i+10]=phase;a[i+11]=p.phase
  }
  function draw(rooms,time,smoke,flames,glow){
    for(const p of rooms){
      const t=time-p.start
      if(t<0)break
      const {x,y,z,nx,nz,phase,life}=p
      const pulse=phase+t*3.7,fade=clamp((life-t)/2.3,0,1)
      const heat=p.strength*fade*clamp(t/1.2,0,1)*(.78+.22*Math.sin(pulse)+.16*Math.sin(t*8.1+phase)+.16*Math.cos(t*1.8+phase))
      const facing=nx*down.x+nz*down.z
      if(facing>0)put(p,0,heat,clamp(t/3,0,1),0)
      if(t>life+2.6)continue
      const frame=(phase+t*(23+phase*.14))%64
      if(facing>0&&heat>.01)put(p,-1,heat,frame,pulse)
      if(facing>-.28&&heat>.09){
        const jet=heat*clamp((t-.31)/.67,0,1)
        put(p,1,jet,frame,pulse)
        put(p,2,jet*.87,(frame+19+4*Math.sin(t))%64,pulse)
        if(jet>.19)put(p,3,jet*1.08,(frame+36)%64,pulse+1.5)
        glow(x+nx*1.12,y+p.height*.78,z+nz*1.12,p.width*2.5,p.height*2.1,
          jet*.23,0xff6b1d,0,1)
      }
      for(let i=0;i<8;i++){
        const u=(t/2.6+i/8+phase)%1,age=u*2.6
        if(age>t)continue
        const trail=clamp((life-t+age)/2,0,1)*clamp((t-age)*2,0,1)
        const opacity=trail*.98*(1-u)**.94*Math.min(1,age*2.5)*p.strength
        const w=6+age*10.4
        const distance=2+Math.min(age*6,3.6)
        const px=x+nx*distance+age*age*1.25+nz*Math.sin(phase+i+age)*age
        const pz=z+nz*distance+age*age*.44-nx*Math.sin(phase+i+age)*age
        smoke(px,y+p.height+age*12,pz,w,w*1.37,opacity,i%2?0x332c28:0x49413b,
          .47*Math.sin(phase+i+u),-.045-u*.44,phase+i*13+age*9)
        if(i<2&&heat>.25&&age<1.7){
          flames(px,y+p.height*.75+age*8,pz,.48,.97,.24,.5,heat*(1-age/1.7),0,.6,-1)
        }
      }
    }
  }
  function flush(){
    geo.instanceCount=count
    if(count){
      buffer.clearUpdateRanges();buffer.addUpdateRange(0,count*stride);buffer.needsUpdate=true
    }
    count=0
  }
  return {draw,flush}
}
