import {windowFires,ignition} from './window-fire.js'
import {architecture,facadeDetail,skyline} from './quarters.js'
import {masonry,brokenStone} from './masonry.js'
import * as T from 'three'
import {surfaces} from './shot-contact.js'
import {dimensions,labels,windowCount,storeys,worldPoint,facadeLimits,wallDistance} from './stalingrad-map.js'
import {random,altitude} from './world.js'
import {wear} from './weather-map.js'
import {deepenShade} from './shade.js'
import brick from '../assets/brick.jpg'
import plaster from '../assets/plaster.jpg'

// Coordinates in game units. Project the same courses across neighbouring
// wall sections, including the returns inside the bombed-out rooms.
function map(url){
  const t=new T.TextureLoader().load(url)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}
const brickMap=map(brick),plasterMap=map(plaster)
const material=new T.MeshStandardMaterial({roughness:.94})
material.onBeforeCompile=s=>{
  deepenShade(s,.67)
  Object.assign(s.uniforms,{mortar:{value:brickMap},stucco:{value:plasterMap},weather:{value:wear}})
  s.vertexShader='varying vec3 blockP,blockN,cityP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    blockP=(instanceMatrix*vec4(position,1.)).xyz;
    blockN=mat3(instanceMatrix)*normal;
    cityP=(modelMatrix*vec4(blockP,1.)).xyz;
  `)
  s.fragmentShader='varying vec3 blockP,blockN,cityP; uniform sampler2D mortar,stucco,weather;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 n=abs(normalize(blockN));
    vec2 p=n.y>.7?blockP.xz:n.x>.7?blockP.zy:blockP.xy;
    vec3 noise=texture2D(weather,p*.031).rgb;
    vec4 grit=texture2D(weather,p*.16).rgba;
    float drip=texture2D(weather,p*vec2(.15,.016)).r;
    float soot=smoothstep(.45,.67,.58*noise.r+.27*drip+.15*grit.g);
    vec3 tile=texture2D(mortar,p*vec2(.088,.157)).rgb;
    vec3 coat=texture2D(stucco,p*.052).rgb;
    vec3 paint=diffuseColor.rgb;
    bool red=paint.r>paint.g*1.75;
    vec3 wall=red?tile*3.45:coat*2.94;
    if(!red && paint.g>.19)wall=mix(wall,tile*vec3(2.45,1.28,.93),smoothstep(.54,.65,noise.g+.23*(grit.r-.5)));
    float base=smoothstep(-1.,5.,blockP.y+3.*(noise.g-.5));
    float blast=smoothstep(.69,.77,grit.g+.26*(noise.r-.5));
    diffuseColor.rgb*=wall*(.49+.54*grit.b+.44*noise.g)*(.55+.45*base)
      *(1.-.62*soot)*(1.-.74*blast)*(.82+.18*grit.a);
    // Wind breaks the powder into ribbons on the sloping metal sheets.
    float drift=texture2D(weather,cityP.xz*.009+blockP.y*.037).r;
    float plume=texture2D(weather,cityP.xz*.007+cityP.y*.001).r;
    float fireScar=smoothstep(.566,.69,plume+.23*(drip-.5)+.17*(grit.g-.5));
    diffuseColor.rgb*=1.-vec3(.79,.84,.86)*fireScar;
    float dust=smoothstep(.471,.617,.56*drift+.3*noise.g+.14*grit.b);
    float snow=smoothstep(.59,.93,n.y)*smoothstep(8.,11.,blockP.y)*dust*(1.-fireScar*.86);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.73,.81)*(.7+.6*grit.b),snow*.77);
  `)
}
const cutMaterial=material.clone()
cutMaterial.vertexColors=true
cutMaterial.side=T.DoubleSide
cutMaterial.onBeforeCompile=material.onBeforeCompile
const shard=brokenStone(2.72)
const cube=new T.BoxGeometry(),stack=new T.CylinderGeometry(.46,.5,1,24),drum=new T.CylinderGeometry(.5,.5,1,24)
const cache=new Map()
const titles={...labels,factory:'Acería · Octubre Rojo',elevator:'Elevador de grano'}
export const buildingCount=Object.keys(titles).length
const inscriptions={soviet:'ДОМ СОВЕТОВ',post:'ПОЧТА',station:'СТАЛИНГРАД',store:'УНИВЕРМАГ'}
const steel=0x493d36,coal=0x302a28,brickRed=0xbd6542,cement=0xada594
const palette=[brickRed,0x874931,0x60493c,0x59504b,0x897966,0xc0b19a,0x4b403a]
function build(kind,stage,variant,open,shared,trim,style){
  const root=new T.Group(),r=random(8373+variant*3751+kind.length*17)
  const [w,d]=dimensions[kind],a=w/2,b=d/2
  const [minX,maxX,minZ,maxZ]=facadeLimits(kind,trim)
  // Store the actual openings on the cached model, including truncated storeys.
  const vents=root.userData.vents=[]
  function vent(side,x,y,z,width,height,level=0){
    if(stage!==1||shared&1<<side)return
    const sign=side<2?1:-1
    vents.push({side,x,y,z,width,height,level,nx:side%2?sign:0,nz:side%2?0:sign})
  }
  const damage=random(8101+variant*19+kind.length*113)
  const brickwork=masonry(w,d,damage)
  const parts=new Map(),dummy=new T.Object3D()
  function put(x,y,z,width,height,depth,color,rz=0,ry=0,rx=0,geo=cube){
    if(!parts.has(geo))parts.set(geo,[])
    dummy.position.set(x,y,z);dummy.scale.set(width,height,depth)
    dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    // Clip the extent of rotated parts to the available lot on each axis.
    // This includes tilted roof sheets and projecting balcony railings.
    const e=dummy.matrix.elements
    function fit(i,min,max){
      const span=(Math.abs(e[i])+Math.abs(e[i+4])+Math.abs(e[i+8]))/2
      if(e[i+12]-span>=min&&e[i+12]+span<=max)return true
      const left=Math.max(min,e[i+12]-span),right=Math.min(max,e[i+12]+span)
      if(right-left<.012)return false
      const factor=(right-left)/(span*2)
      for(const j of [i,i+4,i+8])e[j]*=factor
      e[i+12]=(left+right)/2
      return true
    }
    if(!fit(0,minX,maxX)||!fit(2,minZ,maxZ))return
    parts.get(geo).push([dummy.matrix.clone(),new T.Color(color).multiplyScalar(.8+r()*.38)])
  }
  function pile(x,y,z,radius,count){
    for(let j=0;j<count;j++){
      const t=r()*6.283,f=r(),s=(.24+1.91*r()**2)*(1-.55*f)
      const u=x+radius*Math.cos(t)*f,v=z+radius*Math.sin(t)*f
      const size=j%13===0?s*2.05:s*1.13
      put(u,y+(1-f)*radius*.18-.19,v,size,s*(.18+r()*.47),s*.77,palette[j%7],r()-.5,r()*6,r()-.5,shard)
    }
  }
  put(0,.12,0,w+1.2,1.9,d+1.2,0x675c52)
  put(0,1.06,0,w,.24,d,0x433930)
  const low=stage===2
  const mill=kind==='mill',hall=kind==='factory'||kind==='warehouse',hut=kind==='hut'
  const civic=inscriptions[kind]
  const shop=kind==='shop',court=kind==='court',tower=kind==='tower',school=kind==='school',terrace=kind==='terrace'
  const decor=style!==kind
  const facadePaint={
    merchant:[0xb35737,0xd39758,0xe2b973,0xba7052,0x98ac95],
    rotunda:[0xeed5a1],stair:[0xb66a49,0xd6b078,0x95a8ac],
    lantern:[0xad583a,0x96452e],bay:[0x86a49c,0xdca361,0xb18679],
    gallery:[0xf2d59e,0xd7c585,0xb2bbb2],attic:[0x8ea59d,0xb67053,0xe5bb8b]
  }[style]
  const wall=facadePaint?facadePaint[variant%facadePaint.length]:mill||hall||kind==='station'?brickRed:kind==='soviet'?0xe1cba4:
    tower?[0xc8bda1,0xd5ac78,0xb27051,0xafa796,0xd6ccb9][variant]:
    school?0xc38358:terrace?[0xcb966b,0xe3c190,0xb7aba1,0xb45e3e,0x83918d][variant]:
    shop?[0x779087,0xdbb06e,0xb55339,0xe8c58a,0x9caaa0][variant]:
    court&&variant%2?0x9d5236:
    [0xe0d4ba,0xb6ad99,0xbb9270,0xa9b0a2,0xc9b086][variant]
  const floors=open||hall?1:style==='rotunda'?6:storeys(kind)+(style==='stair'||style==='gallery'?1:0)
  // Sides share one construction routine. Window openings are actual gaps.
  function face(side){
    const end=side%2===1,sign=side<2?1:-1
    const part=(x,y,z,l,h,t,c,roll=0)=>end?
      put(sign*(a+z),y,-sign*x,l,h,t,c,roll,sign*Math.PI/2):
      put(sign*x,y,sign*(b+z),l,h,t,c,roll,sign===1?0:Math.PI)
    const span=end?d:w
    // The shared end is a solid fire wall, exposed if its neighbour falls.
    if(shared&1<<side){
      const h=low?1:1+8.45*(stage&&!open?Math.max(1,floors-1):floors)
      if(stage&&!open)brickwork.tear(side,-span/2,span/2,h,damage()*5+.5,damage()*3+.25,wall)
      part(0,h/2,-.56,span,h,1.12,variant%2?brickRed:wall)
      for(let y=9;y<h;y+=8.45)part(0,y,-.38,span,.37,1.36,cement)
      return
    }
    const n=windowCount(kind,span),step=span/n
    const gap=step*(hall?.76:mill?.49:shop?.69:style==='stair'||style==='lantern'?.72:style==='merchant'?.53:tower?.61:terrace?.42:.48),pier=(step-gap)/2
    const high=hall?(kind==='factory'?23:15):8.45
    const breach=n*(-.12+1.24*damage())
    const radius=n*(.2+damage()*.57)
    const slope=.65+damage()*1.47,ledge=damage()*.32
    const heights=Array.from({length:n+1},(_,j)=>{
      const f=Math.min(1,Math.abs(j-breach)/radius)**slope
      return low?.19+f*(1.4+damage()*7.4):
        Math.min(floors*high,high+(floors-1)*high*(ledge+(1-ledge)*f)+damage()*1.25)
    })
    for(let j=0;j<n;j++){
      const x=(j+.5)*step-span/2
      const top=low?0:!stage||open?floors:Math.max(1,Math.floor(Math.min(heights[j],heights[j+1])/high))
      for(let k=0;k<top;k++){
        const y=1+k*high,door=k===0&&j===Math.floor(n/2)
        const sill=door?0:hall?4.3:1.95,cap=hall?2.2:1.6
        const opening=high-sill-cap
        if(!door)vent(side,end?sign*a:sign*x,y+sill,end?-sign*x:sign*b,gap,opening,k)
        const shade=stage&&k===top-1&&r()<.33?0x705548:wall
        for(const side of [-1,1])part(x+side*(step-pier)/2,y+high/2,-.6,pier,high,1.21,shade)
        if(sill)part(x,y+sill/2,-.59,gap,sill,1.18,wall)
        part(x,y+high-cap/2,-.59,gap,cap,1.18,shade)
        if(mill||hall)part(x-step*.5+.34,y+high*.5,.14,.85,high,.53,0xa55032)
        part(x,y+sill,.1,gap+.78,.32,.69,mill?0x934628:cement)
        if(k===0||k===floors-1||mill)part(x,y+high-.25,.12,step,.44,.62,mill?0xc37045:cement)
        if(!stage&&k>0&&r()<.78)part(x,y+sill+opening/2,-.83,gap,opening,.12,r()<.4?0x344045:0x485252)
        if(!door&&(r()<.52||hall)){
          const bars=hall?4:1
          for(let i=1;i<=bars;i++)if(r()>.22)part(x+gap*(i/(bars+1)-.5),y+sill+opening*.5,-.51,.16,opening,.17,coal)
          for(let h=2;h<opening;h+=hall?2.9:6)if(r()>.2)part(x,y+sill+h,-.51,gap,.16,.17,steel)
        }
        if(!end&&decor&&!open)facadeDetail(style,part,x,y,step,gap,k,j,n,stage)
        if(!end&&k>0&&terrace&&style==='hip'){
          part(x,y+high-1.4,.22,gap+1.56,.58,.77,0xe8d2af)
          for(const s of [-1,1])part(x+s*(gap/2+.28),y+4.4,.1,.45,5.5,.42,cement)
        }
        if(!end&&tower&&['hip','parapet','gable'].includes(style)){
          part(x,y+high-.4,.28,step,.81,.87,0xe6d6af)
          if(k>0&&(j===0||j===n-1)){
            part(x,y+.19,1.37,step,.58,3.5,cement)
            part(x,y+1.5,2.97,step,2.26,.41,0xb56346)
            part(x,y+2.66,2.97,step,.22,.68,cement)
          }
        }
        if(court&&style==='hip'&&k>0&&!end&&!stage){
          for(const s of [-1,1])part(x+s*(gap/2+.88),y+4.33,.27,1.63,4.9,.32,variant%2?0x48605b:0x76553c)
        }
        if(shop&&k===0&&!end&&!open&&(!stage||j<2)){
          part(x,8.25,1.64,step, .34,3.62,variant%2?0x526358:0x963e2f)
          for(let i=0;i<4;i++)part(x+step*(i/4-.375),7.59,3.3,step/4,1.22,.19,i%2?0xe2cea0:variant%2?0x43594d:0x962d20)
        }
        if((style==='hip'||style==='parapet')&&k>0&&j%4===1&&r()<.63){
          part(x,y,-.04+1,5.6,.53,2.7,cement)
          part(x,y+2.27,2.19,5.5,.19,.19,steel)
          for(let p=-2.6;p<2.7;p+=.65)part(x+p,y+1.14,2.2,.13,2.3,.13,steel)
        }
      }
      if(top<floors){
        brickwork.tear(side,x-step/2,x+step/2,1+top*high,
          heights[j]-top*high,heights[j+1]-top*high,wall)
      }
    }
  }
  if(kind==='elevator'){
    // Two banks of cells with a raised machinery house and a conveyor gallery.
    for(let j=0;j<6;j++)for(const s of [-1,1]){
      const x=-13+j*11.7,z=s*6,top=low?5+r()*12:54-(stage&&j<2?r()*24:0)
      put(x,top/2,z,12,top,12,0xc7bdab,0,0,0,drum)
      put(x,top,z,12.3,1,12.3,0x847b6d,0,0,0,drum)
      put(x,top+.56,z,10.8,.3,10.8,coal,0,0,0,drum)
    }
    const h=low?14:stage?54:74
    put(-34,h/2,0,29,h,40,0xc2baa9)
    for(let i=0;i<5;i++){
      const x=-46+i*6
      put(x,h*.5,20.3,.82,h,.87,cement)
      for(let y=6;y<h-3;y+=7){
        put(x+2.7,y,20.1,3,3,.39,coal)
        put(-48.6,y,i*7-14,.37,3,4,coal)
        vent(0,x+2.7,y-1.5,20.31,3,3,(y-6)/7)
        vent(3,-48.81,y-1.5,i*7-14,4,3,(y-6)/7)
      }
    }
    put(-34,h,0,31,1.7,42,cement)
    if(!low){
      put(14,57,0,72,6,9,cement)
      put(14,60,0,73,.64,11,steel)
      for(let x=-17;x<50;x+=6)put(x,57,4.55,4.7,2.85,.23,coal)
      for(let s of [-1,1])for(let i=0;i<9;i++)put(i*8-19,4,s*15,.83,8,.84,steel)
      put(14,8,0,74,.6,33,steel)
    }
  }else if(kind==='workshop'){
    // Gabled brick sheds with a repair bay, corrugated roof and vent.
    const h=low?3.2:9.5
    put(0,h/2,-b,w,h,1,variant%2?brickRed:cement)
    for(const s of [-1,1]){
      put(s*(a-.55),h/2,0,1.1,h,d,brickRed)
      put(s*11.6,h/2,b,10.8,h,.98,brickRed)
      if(low)continue
      if(!stage)put(s*11.6,5.82,b+.53,6.6,3.43,.31,coal)
      vent(0,s*11.6,4.1,b+.5,6.6,3.43)
      for(let j=-2;j<=2;j++)put(s*11.6+j*1.25,5.82,b+.75,.19,3.59,.23,cement)
      put(s*11.6,5.74,b+.75,6.67,.18,.23,cement)
      brickwork.gable(s===1?1:3,h,4,brickRed)
      for(let i=0;i<18;i++){
        if(stage&&i>8&&i<15&&s>0)continue
        const x=(i-8.5)*w/18
        put(x,h+2.3,s*b/2,1.96,.39,12.6,i%3?0x525757:0x75503a,0,0,s*.35)
        put(x,h+2.55,s*b/2,.17,.18,12.5,steel,0,0,s*.35)
      }
      if(!stage||s<0){
        for(let j=0;j<6;j++)put(s*(j+.5),4.64,b+.02,.96,7.58,.37,variant%2?0x526257:0x76543d)
        for(const y of [2.1,7.2])put(s*3,y,b+.37,6,.5,.45,steel)
        put(s*3,4.6,b+.21,7.56,.58,.55,0x423b30,s*.72)
      }
    }
    if(!low){
      put(0,9,b,12.6,1.9,1,cement)
      put(0,11.5,b,12.4,3.4,.81,steel)
      put(10,13,-6,2.15,9,2.15,steel,0,0,0,drum)
      put(10,17.48,-6,3.1,.56,3.1,coal,0,0,0,drum)
    }
  }else if(hut){
    for(const sign of [-1,1]){
      for(let i=0;i<(low?5:18);i++){
        const wood=i%3?0x574033:0x7b533b
        put(sign*(a-.4),1+i*.5,0,1,.47,d,wood)
        for(const j of [-1,0,1])put(j*12,1+i*.5,sign*b,i<5||i>13?11.95:7,.47,.91,wood)
      }
      if(!low&&(!stage||sign===1))for(let x=-16;x<17;x+=1.4)if(r()>.12)put(x,12.3,sign*5.8,1.37,.41,14,steel,0,0,sign*.44)
    }
    if(!low){
      const frame=[0x929e9b,0xb9986a,0x6f9089,0x977052,0xe1c097][variant]
      for(const side of [-1,1]){
        brickwork.gable(side===1?1:3,9.6,5.3,0x74543b)
        for(const x of [-12,0,12]){
          vent(side===1?0:2,x,3.41,side*(b+.46),4.5,4.2)
          for(const j of [-1,1])put(x+j*2.53,5.45,side*(b+.58),.56,4.89,.62,frame)
          for(const h of [3.12,7.91])put(x,h,side*(b+.66),6.3,.58,.89,frame)
          if(variant%2)for(const j of [-1,1])put(x+j*3.61,5.56,side*(b+.4),1.69,4.31,.43,0x49645e)
        }
      }
      if(variant===2||variant===4){
        put(0,14,0,8,3.41,5.8,frame)
        put(0,15.85,0,9,.59,7,steel)
        for(const side of [-1,1])put(0,14,side*3,5.3,1.75,.39,coal)
      }
    }
    put(9,8,-3,2,16,2,brickRed)
  }else{
    for(let side=0;side<4;side++)face(side)
    if(hall){
      const h=kind==='factory'?24:16
      for(let x=-a+2;x<a;x+=12){
        const broken=low||r()<(stage?.42:.11),rise=broken?3+r()*8:h
        for(const s of [-1,1]){
          put(x,rise/2,s*(b-2),.82,rise,1.05,steel)
          if(broken)continue
          const pitch=Math.atan(6/b)
          put(x,rise+3,s*b*.5,.64,.76,Math.hypot(b,6),steel,0,0,s*pitch)
          for(let j=0;j<5;j++){
            const height=6*(1-j/5)
            put(x,rise+height*.5,s*(j+.5)*b/5,.34,.36,Math.hypot(height,b/5),steel,0,0,(j%2?1:-1)*s*Math.atan(height*5/b))
          }
          if(x+12<a&&r()>.45+stage*.21)put(x+6,h+3.55,s*b/2,12,.38,Math.hypot(b,6),0x595755,0,0,s*pitch)
        }
        if(!broken)put(x,rise,0,.55,.58,d,steel)
        else put(x,4,0,.71,.84,d*.7,steel,0,.2,.32)
      }
      if(kind==='factory'){
        const height=low?12:stage?35:62
        put(a-10,height/2,-b+10,8,height,8,0x934c36,0,0,0,stack)
        for(let y=4;y<height;y+=5)put(a-10,y,-b+10,8.3-y*.012,.42,8.3-y*.012,steel,0,0,0,drum)
        put(a-10,height,-b+10,7,.15,7,coal,0,0,0,drum)
      }
    }else if(!low&&!open&&stage){
      const height=floors
      for(let k=1;k<=height;k++)for(let x=-a+8;x<a;x+=16){
        const y=k*8.45+1
        if(r()>.64-stage*.21||k===height)continue
        const len=(d-2)*(.4+.47*r()),width=Math.min(16,2*(a-x))
        const fall=brickwork.slab(x,y,width,len)
        // The rear beam and piers support the surviving floor sections.
        put(x,y-.88,-b+2,width,.81,1.11,steel)
        for(const s of [-1,1]){
          const u=x+s*width*.36,h=y-.56-fall*.58
          put(u,h/2,-b+1+len*.58,.82,h,.83,cement)
          put(u,y-.85-fall/2,-b+1+len/2,.61,.58,len+2,steel,0,0,Math.atan(fall/len))
        }
        if(r()<.5)put(x,y-4.1-fall,-b+len+2.5,width*.76,.48,8.5,0x5f5851,0,0,1.08)
      }
      for(let x=-a+14;x<a-4;x+=16){
        const h=8.45*Math.max(1,height-Math.floor(r()*3))
        put(x,h/2,0,1.21,h,1.21,cement)
        for(let y=9;y<h;y+=8.45)put(x,y,0,.81,.86,d-2,steel)
      }
    }
  }
  if(open){
    // Leave the central aisles and the entire window line clear. Keep
    // broken partitions and furnishings in the corners of the cutaway.
    const boards=[0x815f45,0x78593e,0x795d48,0x6e533f,0x74523f]
    for(let j=0;j<Math.floor((d-2)/1.16);j++){
      const z=1.58-b+j*1.16
      let x=1-a
      while(x<a-1){
        const length=Math.min(a-1-x,9+14*r())
        if(length>.16)put(x+length/2,1.2,z,length-.06,.08,1.095,boards[Math.floor(r()*5)])
        x+=length
      }
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=sx*(a-12),z=sz*(b-6)
      put(x,2.55,z,.76,2.8,8.7,wall)
      put(x,4,z,.92,.18,8.8,0xdfc498)
      put(x-sx*2,1.74,z-sz*4,4.4,1,.74,brickRed)
      for(let j=0;j<8;j++)put(x-sx*(.6+j*.42),2.3+r()*.24,z-sz*4,.41,.4+r()*.75,.78,wall)
      if(sx===sz){
        // Tables with scattered papers and a bench.
        for(const u of [3,8])for(const v of [-1.3,1.3])put(x+sx*u,2.13,z+v,.32,1.84,.32,steel)
        put(x+sx*5.5,3.16,z,6.46,.29,3.64,0xa67850)
        put(x+sx*5.5,2.25,z+sz*2.9,5.4,.41,1.43,0x795538)
        for(const u of [4,7])put(x+sx*u,1.67,z+sz*2.9,.34,1.18,1.31,steel)
        for(let j=0;j<5;j++)put(x+sx*(3.4+r()*4),3.32+j*.023,z+r()-.5,1.1,.03,.76,0xd6c6a0,0,r())
      }else{
        for(let j=0;j<3;j++){
          const cx=x+sx*(j===1?7:3.1),y=j===2?4.4:2.29
          put(cx,y,z,3.8,2.05,3,0x91744d)
          for(const off of [-1.26,1.26])put(cx+off,y,z,.29,2.16,3.09,0x413b2e)
        }
      }
      for(let j=0;j<22;j++)put(x-sx*r()*8,1.27,z+(r()-.5)*7,.25+r(),.09+r()*.4,.45,palette[j%7],r()*.15,r()*4)
    }
  }
  if(!hall&&!low&&!hut&&kind!=='elevator'&&kind!=='workshop'){
    const gutter=variant%2?0x504338:0x555957
    for(const s of [-1,1]){
      if(shared&(s===1?1:4))continue
      const h=stage?8:floors*8.45
      put(a-1.4,h/2+.91,s*(b+.55),.51,h,.51,gutter)
      for(let k=2;k<h;k+=8)put(a-1.4,k,s*(b+.55),.78,.32,.78,steel)
      put(a-1.4,.79,s*(b+1.12),.54,.51,1.63,gutter,0,0,s*.32)
    }
  }
  if(!open&&!low&&!hall&&!hut&&kind!=='elevator'&&kind!=='workshop'){
    const y=1+floors*8.45
    if(!stage){
      const roof=[0x495254,0x7b4836,0x665b4e,0x4c5851,0x554947][variant]
      if(school||terrace&&style==='hip'){
        for(const s of [-1,1])for(const k of [-1,1])put(s*(a-1.33),y/2,k*(b+.49),2.48,y,1.32,cement)
        if(school)for(const s of [-1,1]){
          put(0,10,s*(b+1.5),26,1.76,5,0xe5cc9f)
          for(const j of [-10,-5,5,10])put(j,5,s*(b+3),1.5,9,1.5,0xdbc9aa)
          for(let j=0;j<3;j++)put(0,.19+j*.32,s*(b+1.7),28-j*2,.38,7-j,cement)
        }
      }
      skyline({style:mill?'gable':style,w,d,y,put,wall,roof,variant,brickwork,drum})
    }
    if(shop&&!stage&&(trim&1)){
      const c=document.createElement('canvas');c.width=512;c.height=80
      const ctx=c.getContext('2d')
      ctx.fillStyle=['#633225','#273830','#61462b','#2a3b40','#6f382a'][variant]
      ctx.fillRect(0,0,512,80);ctx.strokeStyle='#b69962';ctx.lineWidth=4;ctx.strokeRect(5,5,502,70)
      ctx.fillStyle='#f6e8be';ctx.font='bold 55px Georgia';ctx.textAlign='center'
      ctx.fillText(['ХЛЕБ','АПТЕКА','КНИГИ','ПОЧТА','МОЛОКО'][variant].split('').join(' '),256,59,482)
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
      const sign=new T.Mesh(new T.BoxGeometry(21.5,3.38,.56),new T.MeshStandardMaterial({map:tex}))
      sign.position.set(0,9.85,b+.72);root.add(sign)
    }
    if(civic){
      const palace=kind==='soviet',station=kind==='station'
      const h=palace?25:station?19:10
      const len=palace?56:42
      for(let j=0;j<3;j++)put(0,.23+j*.38,b+3,len+6-j*2,.42,11-j*2,cement)
      for(const side of [-1,1])for(let i=0;i<(palace?4:2);i++){
        const x=side*(6+i*(palace?6.4:11))
        put(x,h/2+.65,b+4,2.18,h,2.18,0xddd4bf,0,0,0,palace?drum:cube)
        for(const v of [1.7,h+.5])put(x,v,b+4,3.2,1.31,3.2,cement)
      }
      put(0,h+1.6,b+2,len,1.52,8,cement)
      put(0,h+5.9,b+2,len+.9,.66,8.4,0xccc3af)
      if(station){
        put(0,y+4,0,24,9,d,brickRed)
        put(0,y+8.5,0,25,1,d+1,cement)
        for(const side of [-1,1])put(6.1*side,y+10.6,0,14,.88,d+1,steel,-side*.3)
        for(const side of [-1,1]){
          put(0,y+3.6,side*(b+.3),8,1,8,coal,0,0,Math.PI/2,drum)
          put(0,y+3.6,side*(b+.9),7,.43,7,0xe7d5af,0,0,Math.PI/2,drum)
          put(.92,y+4.52,side*(b+1.3),.36,3,.27,coal,-.785)
          put(-.65,y+4.12,side*(b+1.3),.38,2,.27,coal,.96)
          for(let j=-5;j<=5;j++)put(j*9,y/2,side*(b+.3),1.45,y,1,0xb06c4b)
        }
      }
      if(kind==='store')for(let i=1;i<4;i++)put(0,i*8.45+1,b+.53,w,1.1,1.8,cement)
      const c=document.createElement('canvas');c.width=768;c.height=80
      const ctx=c.getContext('2d')
      ctx.fillStyle=palace?'#753129':'#433b30';ctx.fillRect(0,0,768,80)
      ctx.fillStyle='#f9e9bd';ctx.font='bold 62px Georgia';ctx.textAlign='center'
      ctx.fillText(civic.split('').join(' '),384,62,724)
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
      const sign=new T.Mesh(new T.BoxGeometry(len-1,3.8,1),new T.MeshStandardMaterial({map:tex}))
      sign.position.set(0,h+3.87,b+5.52);root.add(sign)
      if(station){
        const reverse=sign.clone();reverse.rotation.y=Math.PI;reverse.position.set(0,19,-b-1.45);root.add(reverse)
        put(0,11,-b-3,62,.62,7,steel)
        for(const x of [-30,-16,16,30])put(x,5.5,-b-5.6,.54,11,.54,steel)
      }
    }
  }
  if(stage&&!open)for(let j=0;j<12;j++){
    const x=(r()-.5)*w,z=(r()-.5)*d
    put(x,1.7+r()*1.3,z,5+r()*12,.48+r(),.83+r()*2,j%2?steel:cement,r()-.5,r()*3)
  }
  if(stage&&!open)for(let j=0;j<(low?12:5);j++){
    const length=j%3?1:-1,edge=j%4===0
    const x=edge?-a:(r()-.5)*w,z=edge?(r()-.5)*d:length*b
    pile(x,.35,z,6+r()*6,32)
    if(low||j<3)pile((r()-.5)*w,1.47,(r()-.5)*d,11,42)
  }
  const edges=brickwork.geometry()
  if(edges){
    const mesh=new T.InstancedMesh(edges,cutMaterial,1)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
  for(const [geo,list] of parts){
    const mesh=new T.InstancedMesh(geo,material,list.length)
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
  if(mill&&!open&&stage===0){
    // The inscription survives on the end wall of the Grudinin mill.
    const c=document.createElement('canvas')
    c.width=768;c.height=88
    const ctx=c.getContext('2d')
    ctx.fillStyle='#643929';ctx.fillRect(0,0,c.width,c.height)
    ctx.font='bold 74px Georgia';ctx.textAlign='center'
    ctx.fillStyle='#ddae81';ctx.fillText('Г Е Р Г А Р Д Т Ъ',384,69,718)
    for(let i=0;i<11000;i++){
      ctx.fillStyle=i%2?'#30160d40':'#a6674144'
      ctx.fillRect(r()*768,r()*88,r()*6,r()*4)
    }
    const tex=new T.CanvasTexture(c)
    tex.colorSpace=T.SRGBColorSpace
    const sign=new T.Mesh(new T.BoxGeometry(35,3.9,1.2),
      new T.MeshStandardMaterial({map:tex,roughness:1}))
    sign.rotation.y=-Math.PI/2;sign.position.set(-a-.58,42.4,0)
    sign.receiveShadow=true;root.add(sign)
  }
  // Check the real mesh, including pieces that bypass put(), once per model.
  const bounds=new T.Box3().setFromObject(root)
  if(bounds.min.x<minX-.001||bounds.max.x>maxX+.001||bounds.min.z<minZ-.001||bounds.max.z>maxZ+.001){
    console.error('Building exceeds lot',kind,stage,variant,trim,JSON.stringify(bounds))
  }
  root.userData.eave=bounds.max.y
  root.name=titles[kind]
  return root
}
function building(kind,stage,variant,open=false,shared=0,trim=15,style=architecture({kind,x:430,z:0,variant,id:0})){
  const key=[kind,stage,variant,open,shared,trim,style].join()
  if(!cache.has(key))cache.set(key,build(kind,stage,variant,open,shared,trim,style))
  return cache.get(key).clone()
}
export function specimenBlock(i,stage=0){
  const group=building(Object.keys(titles)[i],stage,2)
  group.scale.setScalar(35/dimensions[Object.keys(titles)[i]][0])
  return group
}
export function cityScene(scene,game,fallout){
  const windows=windowFires(scene)
  // Sample the intact roof before sync swaps it for the damaged model.
  // Splash damage alone doesn't mean that the round struck a building.
  const contacts=new WeakMap(),ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  function surfaceHeight(b,e){
    const base=b.root.position.y
    b.root.updateWorldMatrix(true,true)
    ray.ray.origin.set(e.x,base+b.eave+2,e.z)
    return ray.intersectObject(b.root)[0]?.point.y??base+1
  }
  function shellContact(e){
    for(const b of buildings){
      if(b.stage===2||wallDistance(b,e.x,e.z)>0)continue
      return {id:b.id,y:surfaceHeight(b,e)}
    }
    return null
  }
  function sync(b){
    const data=game.blocks[b.id],open=!!data.occupant
    if(b.root&&b.stage===data.stage&&b.open===open)return
    if(b.root){
      // Carry burning rooms down with the fallen floors. Reconstruct the
      // same ignition times if the camera was elsewhere during the fire.
      if(data.stage===2&&b.stage===1&&b.ignited){
        const rooms=b.front??ignition(b,b.ignited)
        b.coals=rooms.filter(p=>game.time>p.start+.4&&game.time<p.start+p.life)
      }
      if(data.stage>b.stage)fallout?.fall({...b,stage:data.stage},game.time)
      scene.remove(b.root);b.root.children.forEach(m=>m.dispose?.())
    }
    b.open=open;b.stage=data.stage
    b.root=building(b.kind,b.stage,b.variant,open,b.shared,b.trim,architecture(b))
    b.root.position.set(b.x,altitude(b.x,b.z),b.z)
    b.root.rotation.y=-b.angle
    scene.add(b.root)
    surfaces.set(data,b.root)
    b.eave=b.root.userData.eave
    data.eave=b.eave
    b.front=null
  }
  const buildings=game.blocks.map(data=>{
    const b={...data};sync(b);return b
  })
  return {
    tint(c){material.color.set(c);cutMaterial.color.set(c)},
    smoulder(time,center,width,depth,smoke,flames,glow){
      for(const b of buildings){
        if(!b.stage||(!b.ignited&&b.variant%3!==0))continue
        if(Math.abs(b.x-center.x)>width/2+72||Math.abs(b.z-center.z)>depth/2+72)continue
        if(b.root.userData.vents.length){
          b.front??=ignition(b,b.ignited)
          windows.draw(b.front,time,smoke,flames,glow)
          continue
        }
        if(b.variant%3!==0||b.ignited&&time-b.ignited.when<16)continue
        const {x,z}=worldPoint(b,-b.w*.34,b.h*.46),y=b.root.position.y+2
        const phase=time+b.x
        for(let j=0;j<18;j++){
          const t=(time*.124+j/18)%1
          const size=10+36*t
          smoke(x+t*23+Math.sin(phase*.61-j)*t*7,y+54*t,z+t*6,size,size*1.24,
            .37*(1-t)**1.5,j%2?0x302c29:0x615952,t+j,-.03-t*.43,j*17+t*57)
        }
        for(let j=0;j<2;j++){
          const frame=(time*(24+5*j)+Math.abs(b.x)+31*j)%64
          flames(x+j*2-1,y-.5,z,5.7,8+1.4*Math.sin(phase*3+j),.12,.1,.86,frame,j?-1:1,0)
        }
      }
      windows.flush()
    },
    impact({damage=[],when,x,z}){
      for(const id of damage){
        const b=buildings[id]
        sync(b)
        b.ignited={x,z,when}
        b.front=null
      }
      return buildings[damage[0]]
    },
    shellContact(e){
      const hit=contacts.get(e)
      // The dust starts at the original roof. Feed the smoke from the
      // remaining slab or debris below it, even after a total collapse.
      if(hit)hit.source=surfaceHeight(buildings[hit.id],e)
      return hit
    },
    update(t){
      for(const e of game.effects||[]){
        if(e.type==='shell'&&!contacts.has(e))contacts.set(e,shellContact(e))
      }
      fallout?.update(t)
      for(const b of buildings)sync(b)
    }
  }
}
