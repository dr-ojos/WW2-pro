import {deepenShade} from './shade.js'
import {well} from './well.js'
import * as T from 'three'
import {random,altitude,lane,trackSurface} from './world.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import barkColor from '../assets/Bark001_1K-JPG_Color.jpg'
import barkNormal from '../assets/Bark001_1K-JPG_NormalGL.jpg'
import weave from '../assets/dirt.jpg'
import boards from '../assets/wood.jpg'
import ridges from '../assets/wood-normal.jpg'
import rough from '../assets/wood-rough.jpg'
import rust from '../assets/metal.jpg'
import pits from '../assets/metal-normal.jpg'
import limestone from '../assets/brick.jpg'
import relief from '../assets/worn_brick_wall-normal.jpg'
import {wear} from './patina.js'

const texture=(url,color=false)=>{
  const map=new T.TextureLoader().load(url)
  if(color)map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
  return map
}
export const timberMaps={map:texture(boards,true),normalMap:texture(ridges),roughnessMap:texture(rough),normalScale:new T.Vector2(.85,.85)}
export const lumber=new T.MeshStandardMaterial({...timberMaps,roughness:.96})
// Each board samples a single strip from the scan. Orient the grain along
// the long dimension and sample a different strip for each piece.
lumber.onBeforeCompile=s=>{
  s.uniforms.wearMap={value:wear}
  s.vertexShader='varying vec3 ageP;\n'+s.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 lp=position*extent;
    float run=extent.x>extent.y&&extent.x>extent.z?lp.x:extent.z>extent.y?lp.z:lp.y;
    float selector=fract(dot(instanceMatrix[3].xz,vec2(.7123,.8542))+instanceMatrix[3].y*.46);
    float crossGrain=extent.x>extent.y&&extent.x>extent.z?position.z+position.y:position.x+(extent.z>extent.y?position.y:position.z);
    vec2 grainUV=vec2(.117+.111*floor(selector*8.)+.091*crossGrain,run*.128+selector);
    vMapUv=grainUV; vNormalMapUv=grainUV; vRoughnessMapUv=grainUV;
    ageP=vec3(grainUV,position.y);
  `)
  s.fragmentShader='uniform sampler2D wearMap; varying vec3 ageP;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 grit=texture2D(wearMap,ageP.xy*vec2(4.,.57)).rgb;
    float exposed=smoothstep(.39,.74,grit.g+ageP.z*.07);
    diffuseColor.rgb*=.81+grit.b*.58;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.184,.158,.123),exposed*.28);
    diffuseColor.rgb*=.58+.42*smoothstep(-.5,.16,ageP.z);
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=max(.79,roughnessFactor);
  `)
}
export const oxide=new T.MeshStandardMaterial({map:texture(rust,true),normalMap:texture(pits),metalness:.28,roughness:.65})
const stone=new T.MeshStandardMaterial({map:texture(limestone,true),normalMap:texture(relief),roughness:.98})
stone.onBeforeCompile=s=>deepenShade(s,.64)
const glaze=new T.MeshStandardMaterial({roughness:.23,metalness:.12})
const canvas=new T.MeshStandardMaterial({map:texture(weave,true),roughness:1})
// Firewood keeps its own bark, sapwood and rings through every rotation.
// The cap mask follows the irregular polygon, including the split faces.
function billet(split){
  const g=new T.CylinderGeometry(.46,.5,1,11,2),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const k=1+.09*Math.sin(19*x+7*z)+.038*Math.sin(15*z+2*y)
    p.setXYZ(i,x*k+.026*Math.cos(5*y),y+.031*x+.013*Math.sin(z*12),split?Math.max(-.13,z*k)-.155:z*k)
  }
  g.computeVertexNormals()
  return g
}
const firewood=[billet(false),billet(true)]
export const barkMaps={map:texture(barkColor,true),normalMap:texture(barkNormal)}
const bark=new T.MeshStandardMaterial({...barkMaps,roughness:1})
bark.onBeforeCompile=s=>{
  s.uniforms.knots={value:wear}
  s.vertexShader='varying vec3 cutP;varying float cut;varying vec2 shiftUV;\n'+s.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    cutP=position;cut=step(.85,abs(normal.y));
    shiftUV=fract(instanceMatrix[3].xz*.474);
    vMapUv=uv*vec2(.44,.84)+shiftUV;
    vNormalMapUv=vMapUv;
  `)
  s.fragmentShader='uniform sampler2D knots; varying vec3 cutP; varying float cut; varying vec2 shiftUV;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 fleck=texture2D(knots,cutP.xz*.46+shiftUV).rgb;
    float radius=length(cutP.xz+(shiftUV-.5)*.135)+fleck.r*.06;
    float ring=.78+.14*sin(radius*93.)+.21*fleck.g;
    vec3 end=mix(vec3(.33,.181,.092),vec3(.61,.407,.235),smoothstep(.16,.41,radius));
    diffuseColor.rgb=mix(diffuseColor.rgb*.73,end*ring*vColor.rgb,cut*(1.-smoothstep(.413,.478,radius)));
  `)
}

function turned(profile,segments=16){
  return new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments)
}
const pot=turned([[0,0],[.32,0],[.33,.08],[.315,.12],[.445,.78],[.475,.8],[.48,.84],[.505,.87],[.5,.99],[.49,1],[.417,1],[.406,.85],[.31,.27],[0,.26]],24)
const rim=pot.attributes.position
for(let j=0;j<rim.count;j++){
  const x=rim.getX(j),y=rim.getY(j),z=rim.getZ(j)
  rim.setY(j,y+y*(.013*Math.sin(x*19+z*7)-(x<-.3&&z>.24&&y>.98?.075:0)))
}
pot.computeVertexNormals()
const clay=new T.MeshStandardMaterial({roughness:1,bumpMap:wear,bumpScale:.05})
clay.onBeforeCompile=s=>{
  deepenShade(s,.56)
  s.vertexShader='varying vec3 clayP;varying vec2 kiln;varying float cavity;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    clayP=position;kiln=fract(instanceMatrix[3].xz*.35);
    cavity=1.-smoothstep(-.39,.03,dot(normal.xz,position.xz));
  `)
  s.fragmentShader='varying vec3 clayP; varying vec2 kiln; varying float cavity;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 sampleP=kiln+clayP.xz*.6+clayP.y*vec2(.19,.48);
    vec3 stain=texture2D(bumpMap,sampleP).rgb;
    float band=.95+.05*sin(clayP.y*152.+stain.r*6.);
    float salt=smoothstep(.56,.73,stain.r*.6+stain.g*.4+.11*step(.96,clayP.y));
    float damp=1.-smoothstep(.09,.54,clayP.y+.31*(stain.g-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.22,.16),salt*.45);
    diffuseColor.rgb*=band*(.39+stain.b)*mix(vec3(1.),vec3(.27,.36,.22),damp);
    float underLip=smoothstep(.62,.8,clayP.y)*(1.-smoothstep(.8,.9,clayP.y));
    float canopy=smoothstep(.63,.93,clayP.y+.21*(stain.g-.5));
    diffuseColor.rgb*=(1.-.69*cavity)*(1.-.49*underLip)*(1.-.34*canopy);
    diffuseColor.rgb*=.25+.65*smoothstep(.02,.49,clayP.y);
    // The side facing the house receives less bounce from the open yard.
    diffuseColor.rgb*=.52+.48*smoothstep(-.38,.31,clayP.z);
  `)
}

// Folded leaf clusters, with dark hearts and uneven tips. One instance per spray.
function spray(count,flower=false){
  const p=[],colors=[],r=random(count*17)
  for(let i=0;i<count;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a),len=.23+.36*r(),w=flower?.22:.065+.076*r()
    const h=.12+r()*(flower?.24:.44)
    const point=(u,v,y,k)=>{
      p.push(u*c+v*s,y,u*s-v*c)
      colors.push(k,k,k*.9)
    }
    for(const side of [-1,1]){
      point(0,0,0,.21);point(len*.61,side*w,h*.61,.59)
      point(len*.48,0,h*.84,.89)
      point(len*.48,0,h*.84,.89);point(len*.61,side*w,h*.61,.59)
      point(len,0,h-(flower?0:.25),.7+r()*.66)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}
const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const gardenTips=[0x495c37,0x697836,0x858743,0x344f30,0x826035]
foliage.userData.wind='garden'
// Shade only the entrance plants. Their centres are sheltered by the
// surrounding leaves, while the outer tips still catch sunlight.
const potted=foliage.clone()
potted.onBeforeCompile=s=>{
  deepenShade(s,.53)
  s.vertexShader=s.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    float openSky=smoothstep(.08,.62,length(position.xz)+.52*position.y);
    vColor.rgb*=.26+.56*openSky;
  `)
}
const leaves=spray(15),flowers=spray(7,true)
const barrel=turned([[0,-.5],[.415,-.5],[.48,-.21],[.5,0],[.48,.21],[.42,.5],[.386,.5],[.364,.29],[0,.29]])
const sack=new RoundedBoxGeometry(1,1,1,2,.37)
const cloth=sack.attributes.position
for(let j=0;j<cloth.count;j++){
  const x=cloth.getX(j),y=cloth.getY(j),z=cloth.getZ(j)
  const squeeze=1-.57*Math.max(0,y*2)**2+.04*Math.sin(x*23+z*17+y*4)
  cloth.setXYZ(j,x*squeeze+y*.124,y+.029*Math.sin(14*x-5*z),z*squeeze)
}
sack.computeVertexNormals()
const paint=new T.MeshStandardMaterial({roughness:.91})
const box=new T.BoxGeometry(),round=new T.CylinderGeometry(.46,.5,1,12)
const orb=new T.SphereGeometry(.5,10,6)
const ring=new T.TorusGeometry(.465,.032,6,28),felloe=new T.TorusGeometry(.434,.039,6,24)
const iron=0xb4aaa0,brown=0xe4c191,pale=0xffebc7

// Carved pointed pickets, dog-eared boards and a splintered end.
function picket(points){
  const outline=new T.Shape()
  outline.moveTo(-.5,-.5)
  for(const [x,y] of points)outline.lineTo(x,y)
  outline.lineTo(.5,-.5)
  return new T.ExtrudeGeometry(outline,{depth:.92,bevelSegments:1,bevelSize:.012,bevelThickness:.04}).translate(0,0,-.46)
}
const planks=[
  picket([[-.5,.38],[0,.5],[.5,.38]]),
  picket([[-.5,.453],[-.28,.5],[.28,.5],[.5,.453]]),
  picket([[-.5,.36],[-.32,.48],[-.22,.32],[.06,.43],[.21,.38],[.43,.5],[.5,.42]])
]
const oldWood=new T.MeshStandardMaterial({...timberMaps,roughness:1})
oldWood.onBeforeCompile=s=>{
  lumber.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec3 fleck=texture2D(wearMap,ageP.xy*vec2(2.1,1.21)).rgb;
    float peel=smoothstep(.44,.59,fleck.r*.7+grit.g*.3);
    vec3 gray=vec3(.19,.169,.141)*(.48+grit.b);
    diffuseColor.rgb=mix(diffuseColor.rgb,gray,.15+.55*peel);
    diffuseColor.rgb*=.57+.57*fleck.g;
    diffuseColor.rgb*=mix(vec3(.32,.34,.23),vec3(1.),smoothstep(-.51,-.12,ageP.z+.17*(grit.r-.5)));
  `)
}
export const orientation=(x,z)=>Math.sin(x*1.3)*.24+Math.sin(z*.45)*.11

// The ground mask is too coarse to resolve the narrow foot of a pot.
// Drape a contact gradient over the terrain and batch all yards together.
export function potShadows(pots){
  const p=[],rgba=[],indices=[],segments=16
  for(const [x,z,size] of pots){
    const start=p.length/3
    for(const [radius,opacity] of [[.17,.85],[.31,.75],[.44,.32],[.68,0]]){
      const first=p.length/3
      for(let i=0;i<segments;i++){
        const a=i*Math.PI*2/segments
        const u=x+Math.sin(a)*size*radius,v=z+Math.cos(a)*size*radius
        p.push(u,trackSurface(u,v)+.014,v)
        rgba.push(0,0,0,opacity)
        if(first===start)continue
        const j=first+i,k=first+(i+1)%segments
        indices.push(j-segments,j,k,k,k-segments,j-segments)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  return new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
}

export function yard(put,shadows,house,i,pots){
  const {x,z,w,h}=house,a=orientation(x,z)+(z>lane(z).z&&i%3!==2?Math.PI:0),c=Math.cos(a),s=Math.sin(a)
  const r=random(1817+i*317),gate=h*.5+11+i%4
  const loc=(dx,dz)=>[x+dx*c+dz*s,z-dx*s+dz*c]
  const ground=(dx,dz)=>altitude(...loc(dx,dz))
  let pad=null,anchor=null
  function add(dx,y,dz,width,height,depth,col=pale,geo=box,mat=lumber,rx=0,ry=0,rz=0){
    if(anchor){
      const [cx,cz,k]=anchor
      dx=cx+(dx-cx)*k;dz=cz+(dz-cz)*k
      y*=k;width*=k;height*=k;depth*=k
    }
    const [px,pz]=loc(dx,dz)
    put(px,y+(pad===null?0:pad-altitude(px,pz)),pz,width,height,depth,col,rx,ry+a,rz,geo,mat)
  }
  function shade(dx,dz,radius){
    const [px,pz]=loc(dx,dz);shadows.push([px,pz,radius,'#280c00cf',.36])
  }
  // Flagstones, individual pickets and a braced gate on forged hinges.
  for(let j=0;j<6;j++){
    add(1+r()*.6,.14,h/2+2+j*1.9,3.5+r(),.45,1.89,0xbcb5a4,box,stone,0,r()*.16-.08)
    shade(1,h/2+2+j*1.9,3.3)
  }
  const style=i%4,tones=[0xc6af8b,0xbdd1b6,0xe2ddc7,0x99ada1]
  const weathered=()=>r()<.18?0xa08c71:tones[style]
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const dx=1+side*(3+j*5.3),tilt=(r()-.5)*.09,top=3.41+r()*.32
      add(dx,top*.5-.23,gate,.44,top+.46,.44,0x977455,box,oldWood,0,0,tilt)
      add(dx-tilt*top*.5,top,gate,.51,.15,.52,iron,box,oxide,0,0,tilt)
      shade(dx,gate,2.4)
      if(j===3)continue
      const rise=ground(dx+side*5.3,gate)-ground(dx,gate)
      const damaged=j>0&&r()<.29,rails=style===0
      for(const y of rails?[.68,1.59,2.54]:[.79,2.34]){
        const drop=damaged&&y>2?1.46:0
        add(dx+side*2.65,y-drop*.5,gate,Math.hypot(5.34,rise-drop),rails?.39:.29,.19,brown,box,oldWood,0,0,Math.atan2((rise-drop)*side,5.3))
      }
      if(rails){
        if(!damaged&&j%2===0)add(dx+side*2.65,1.61,gate+.15,5.42,.22,.12,brown,box,oldWood,0,0,Math.atan2((rise+1.89)*side,5.3))
        continue
      }
      for(let k=0;k<6;k++){
        const px=dx+side*(.71+.77*k)
        const broken=r()<.064||(damaged&&k>1)
        if(broken&&r()<.35){
          add(px,.11,gate+1.42,.54,.14,2.47,brown,box,oldWood,.09,r()-.5)
          continue
        }
        const height=broken?1.38+r()*1.13:3.2+r()*.24+(style===1?.33*Math.sin(k*.63):0)
        const angle=(r()-.5)*(broken?.57:.115),tone=weathered()
        add(px,height*.5-.06,gate+.16,.54+r()*.094,height,.145,tone,planks[broken?2:style%2],oldWood,0,0,angle)
        for(const y of [.79,2.34])if(y<height-.3)add(px+(height*.5-y)*angle,y,gate+.247,.093,.093,.065,iron,orb,oxide)
      }
    }
  }
  // Hinges, latch and brace share the leaf's pivot even on a slope.
  const open=.05+r()*(i%2?.22:1.15),co=Math.cos(open),si=Math.sin(open)
  pad=ground(-2,gate)
  function door(d,y,f,w,h,z,col,geo=box,mat=oldWood,tilt=0){
    add(-2+d*co+f*si,y,gate-d*si+f*co,w,h,z,col,geo,mat,0,open,tilt)
  }
  for(let j=0;j<7;j++){
    const d=.63+.76*j,ht=2.95+.38*Math.sin(j*.52)+.12*r()
    door(d,.22+ht*.5,0,.62,ht,.14,weathered(),planks[style%2])
  }
  for(const y of [.73,2.64]){
    door(2.91,y,.153,5.31,.29,.19,brown)
    door(.91,y,.29,1.64,.19,.115,iron,box,oxide)
    door(.194,y,.24,.159,.49,.159,iron,round,oxide)
    for(const d of [.52,1.42])door(d,y,.36,.11,.11,.07,0xc4ae93,orb,oxide)
  }
  door(2.91,1.68,.15,5.12,.26,.16,pale,box,oldWood,.329)
  door(5.34,2.25,.15,.72,.13,.12,iron,box,oxide)
  for(let j=0;j<3;j++)shade(-2+(1+j*2)*co,gate-(1+j*2)*si,1.72)
  // Coopered barrels, with water below the rim and individually fitted hoops.
  for(const dx of (i%4===1?[-w*.38]:[-w*.38,-w*.38+2.68])){
    const dz=h/2+2.07+r()*.61
    pad=ground(dx,dz);anchor=[dx,dz,.65+r()*.13]
    add(dx,1.68,dz,2.76,3.55,2.76,0xb69a79,barrel,lumber)
    for(const [y,d] of [[.22,2.57],[1.1,2.84],[2.39,2.83],[3.21,2.56]])add(dx,y,dz,d,.152,d,0x918373,round,oxide)
    add(dx,3.11+r()*.22,dz,2.21,.063,2.21,0x283331,round,glaze)
    shade(dx,dz,3.4)
  }
  anchor=null
  const lx=-w/2-2.4
  pad=ground(lx,2.5)
  // Stack each row into the hollows of the row below. Offset the cut
  // ends and vary diameter, bark, split section and the angle of the saw.
  let row=[],cursor=-1.49
  for(let j=0;j<8;j++){
    const rad=.29+r()*.21
    row.push({dz:cursor+rad,y:rad-.11,rad})
    cursor+=rad*2
  }
  for(let level=0;level<3+i%4;level++){
    const next=[]
    for(const [j,log] of row.entries()){
      const {dz,y,rad}=log,len=2.15+r()*1.58,split=r()<.27
      const dx=lx+(r()-.5)*.74
      add(dx,y,dz,rad*2,len,rad*2,level===0?0xb09886:0xc0a58a,firewood[+split],bark,r()*6.28,(r()-.5)*.18,1.57+(r()-.5)*.091)
      if(!level)shade(dx,dz,2.31)
      const b=row[j+1]
      if(!b)continue
      const radius=.265+r()*.179
      const run=b.dz-dz,rise=b.y-y,d=Math.hypot(run,rise)
      const along=(d*d+(radius+rad)**2-(radius+b.rad)**2)/(2*d)
      const lift=Math.sqrt(Math.max(0,(radius+rad)**2-along**2))
      next.push({dz:dz+(along*run-rise*lift)/d,y:y+(along*rise+run*lift)/d-.041,rad:radius})
    }
    row=next
    if(level>1&&r()<.37&&row.length>2)row.pop()
  }
  pad=null
  for(let j=0;j<9;j++){
    const d=.12+r()*.27
    add(lx-1.64-r()*1.6,d*.34,3+r()*5,d,.51+r()*1.44,d,0xd5b68e,firewood[1],bark,r()*2,r()*3,1.57)
  }
  for(const side of [-1,1]){
    for(let j=0;j<15+(i%4)*7;j++){
      const dx=1+side*(3+r()*15.6),dz=gate+.48+r(),height=.52+r()*1.21
      if(j%4===0)shade(dx,dz,1.52)
      const sprig=(j*7+i*3)%gardenTips.length
      for(let k=0;k<3;k++)add(dx+r()*.37,height*.17*k,dz+r()*.22,1.41-k*.21,height,1.25,k===2?gardenTips[sprig]:sprig%3?0x495429:0x263822,leaves,foliage,0,r()*6)
      if(!((j+i)%4))add(dx+.16,height*.74,dz,.38,.42,.38,j%3?0xb75543:0xe8cf9a,flowers,foliage,.15,r()*4)
    }
    const dx=1+side*(3.2+r()*.94),dz=h*.5+2.15+r()*.81
    const size=1.21+r()*.63,ht=1.09+r()*.63
    pad=ground(dx,dz)
    add(dx,-.056,dz,size,ht,size,[0x955c42,0xa47456,0x86543e,0x98654a][(i+(side>0?1:0))%4],pot,clay,0,(r()-.5)*.72)
    add(dx,ht*.86,dz,size*.81,.061,size*.81,0x362a1e,round,paint)
    const [px,pz]=loc(dx,dz)
    shadows.push([px,pz,size*1.49,'#280c00b0',.57])
    pots?.push([px,pz,size])
    for(let k=0;k<6;k++){
      const angle=k*2.4,u=dx+.25*Math.cos(angle),v=dz+.25*Math.sin(angle)
      add(u,ht*.9,v,1.14,.86+r()*.97,1.04,k%2?0x526134:0x777d4f,leaves,potted,0,angle)
      if(r()<.72){
        const height=.44+r()*.52
        add(u,ht*.87+height/2,v,.042,height,.042,0x47572a,round,paint)
        add(u,ht*.87+height,v,.32+r()*.21,.47,.41,i%2?0xd9b779:0xa64635,flowers,potted,r()*.4,angle)
      }
    }
    pad=null
  }
  pad=ground(lx,7.68)
  shade(lx,7.68,2.75)
  add(lx,.92,7.68,2.19,2.09,2.07,0xb59b7f,firewood[0],bark)
  add(lx,2.19,7.68,1.16,.77,.39,iron,box,oxide,0,0,-.3)
  add(lx+.96,3.32,7.68,.21,3.07,.23,brown,round,oldWood,0,0,-.59)
  // Different occupations leave different objects in each yard.
  const ax=w*.31,az=h/2+6.4
  pad=ground(ax,az);shade(ax,az,5.6)
  const occupation=(i+Math.floor(i/5))%3
  anchor=[ax,az,[.74,.81,.91][occupation]]
  if(occupation===0){
    const boards=[0x95836b,0xbab19b,0x847665,0x91806b,0xb29675]
    const plank=()=>boards[Math.floor(r()*boards.length)]
    const axle=az-.36+r()*.48
    add(ax,1.98,axle,.31,5.61,.31,0x655e55,round,oxide,0,0,Math.PI/2)
    for(const side of [-1,1]){
      const xx=ax+side*2.65
      shade(ax+side*1.96,az,2.07)
      add(xx,1.99,axle,4.29,4.29,4.29,0x8a7563,ring,oxide,0,Math.PI/2)
      add(xx,1.99,axle,4.19,4.19,4.19,0x91816c,felloe,oldWood,0,Math.PI/2)
      for(let j=0;j<6;j++)add(xx,1.99,axle,.139,3.74,.14,plank(),box,oldWood,j*Math.PI/6+.15)
      add(xx,1.99,axle,.73,.88,.73,0x8f7861,round,oldWood,0,0,Math.PI/2)
      add(xx+side*.45,1.99,axle,.49,.21,.49,iron,round,oxide,0,0,Math.PI/2)
      for(let j=0;j<3;j++){
        const short=j===2&&r()<.47
        add(ax+2.1*side,2.76+j*.63,az-(short?.57:0),.21,.49+r()*.09,short?5.27:6.46,plank(),box,oldWood,(r()-.5)*.046)
      }
      for(const z0 of [-2.95,0,2.95]){
        add(ax+2.24*side,3.31,az+z0,.28,2.23,.33,plank(),box,oldWood,(r()-.5)*.09)
        add(ax+2.4*side,3.34,az+z0,.059,2.05,.22,0x9a846c,box,oxide)
        for(const y of [2.76,4.04])add(ax+2.45*side,y,az+z0,.098,.139,.139,iron,orb,oxide)
      }
      add(ax+side*1.46,1.22,az+3.89,.24,.27,6.53,0x8b7358,box,oldWood,.37)
      add(ax+side*1.46,.16,az+6.67,.28,.29,.53,0x816555,box,oxide,.37)
    }
    for(let j=-3;j<=3;j++)add(ax,2.32,az+j*.91,4.43,.31,.86,plank(),box,oldWood)
    for(let j=0;j<3;j++)add(ax,2.78+j*.63,az-3.13,4.4,.53,.21,plank(),box,oldWood)
    const load=2+Math.floor(r()*5)
    for(let j=0;j<load;j++){
      const tx=ax+(j%2-.5)*1.79+r()*.18,tz=az+(Math.floor(j/2)-1)*1.79+r()*.23
      const tilt=r()*.48-.24,ht=1.52+r()*.91
      add(tx,2.41+ht*.5,tz,1.71,ht,1.75,[0xd1baa1,0xb9a58b,0xb39d7f][j%3],sack,canvas,tilt,r()*.53,tilt)
      add(tx,2.41+ht,tz+.5*ht*tilt,.52,.42,.52,0xbfa581,round,canvas,tilt)
      add(tx,2.36+ht,tz+.5*ht*tilt,.54,.11,.54,0x594632,round,paint,tilt)
    }
  }else if(occupation===1){
    well(add,shade,ax,az,i,oldWood,oxide)
  }else{
    // Kitchen garden and laundry drying on a line.
    for(let j=-2;j<=2;j++){
      add(ax+j*1.36,.19,az,1.45,.68,7.55,0x433421,orb,paint)
      for(let k=-2;k<=2;k++)add(ax+j*1.36,.41,az+k*1.34,1.54,1.45,1.47,r()<.5?0x76804a:0x576334,leaves,foliage,0,r()*6)
    }
    for(const d of [-1,1])add(ax+d*4.5,2.86,az+3.3,.34,6.22,.33,brown)
    add(ax,5.62,az+3.3,9,.098,.098,0x4a3927,box,paint)
    for(let j=-1;j<=1;j++)for(let k=0;k<8;k++){
      const dx=ax+j*2.64+(k-3.5)*.301
      add(dx,4.22+j*.23,az+3.32+Math.sin(k*2)*.09,.35,2.82-j*.46,.09,[0xa3937a,0xd1ceba,0x67777b][j+1],box,paint,-.06,Math.cos(k*2)*.43)
    }
  }
}
