import {deepenShade} from './shade.js'
import {poleHeight,poleDiameter,upperArm,wireOffsets} from './scale.js'
import * as T from 'three'
import {random,altitude,lane} from './world.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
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
export const timberMaps={map:texture(boards,true),normalMap:texture(ridges),roughnessMap:texture(rough),normalScale:new T.Vector2(1.54,1.54)}
export const lumber=new T.MeshStandardMaterial({...timberMaps,roughness:.96})
// Each board samples a single strip from the scan. Orient the grain along
// the long dimension and sample a different strip for each piece.
lumber.onBeforeCompile=s=>{
  deepenShade(s,.56)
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
    diffuseColor.rgb*=1.58+grit.b*1.07;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.334,.263),exposed*.48);
    diffuseColor.rgb*=.69+.39*smoothstep(-.5,.06,ageP.z);
  `)
}
export const oxide=new T.MeshStandardMaterial({map:texture(rust,true),normalMap:texture(pits),metalness:.28,roughness:.65})
const stone=new T.MeshStandardMaterial({map:texture(limestone,true),normalMap:texture(relief),roughness:.98})
const glaze=new T.MeshStandardMaterial({roughness:.23,metalness:.12})
const canvas=new T.MeshStandardMaterial({map:texture(weave,true),roughness:1})
const sack=new RoundedBoxGeometry(1,1,1,2,.37)
const leaf=new T.SphereGeometry(.5,5,3)
const paint=new T.MeshStandardMaterial({roughness:.78})
const bulb=new T.MeshStandardMaterial({color:0xffdf99,emissive:0xffbf69,emissiveIntensity:1.65})
const box=new T.BoxGeometry(),round=new T.CylinderGeometry(.46,.5,1,12),pole=new T.CylinderGeometry(.36,.51,1,14)
const cap=new T.ConeGeometry(.51,1,12),orb=new T.SphereGeometry(.5,12,7)
const ring=new T.TorusGeometry(.46,.044,6,20),rock=new T.IcosahedronGeometry(.5,0)
const iron=0xb4aaa0,brown=0xe4c191,pale=0xffebc7
export const orientation=(x,z)=>Math.sin(x*1.3)*.24+Math.sin(z*.45)*.11

export function power(put,x,z,lean,broken,n){
  const timber=0x806345,base=altitude(x,z),h=broken?6.5:poleHeight
  function piece(y,oz,w,height,d,col,geo=box,mat=oxide,rx=0,ox=0){
    const px=x-y*lean+ox,pz=z+oz
    put(px,base+y-altitude(px,pz),pz,w,height,d,col,rx,0,lean,geo,mat)
  }
  piece(h/2-.4,0,poleDiameter,h+.8,poleDiameter,timber,pole,lumber)
  for(const y of [1,1.5,4.3])piece(y,0,poleDiameter*1.04,.13,poleDiameter*1.04,iron,round)
  if(broken){
    for(let i=0;i<5;i++)piece(h+.22+i%3*.37,.17*Math.sin(i*3),.1,1+i%3*.49,.11,brown,box,lumber,.12*Math.sin(i),.16*Math.cos(i))
    return
  }
  for(const y of [upperArm-2.2,upperArm]){
    piece(y,0,.34,.32,5.93,timber,box,lumber)
    for(const off of wireOffsets){
      piece(y+.54,off,.11,.94,.11,iron,round)
      for(let i=0;i<3;i++)piece(y+.62+i*.14,off,.405-i*.043,.12,.405-i*.043,i===1?0x617b78:0xadd0c2,round,glaze)
      piece(y+.98,off,.22,.18,.22,0xc7d9cb,orb,glaze)
      piece(y,off,.135,.135,.135,iron,orb,oxide,0,.18)
    }
    for(const s of [-1,1])piece(y-.9,s*1.07,.09,.1,2.73,iron,box,oxide,-s*.68)
  }
  // Swan-neck streetlight with a pressed steel shade and a ceramic socket.
  if(Math.abs(n)%3!==1){
    piece(15.3,1.86,.12,.12,4.4,iron,box,oxide,-.26)
    piece(14.57,1.41,.09,.09,3.24,iron,box,oxide,-.61)
    piece(15.45,3.92,.16,.92,.16,iron,round)
    piece(14.92,3.92,1.35,.55,1.35,0x779486,cap,glaze)
    piece(14.65,3.92,1.38,.08,1.38,0x343731,round,paint)
    piece(14.52,3.92,.51,.54,.51,0xffffff,orb,bulb)
  }
  for(let y=4.2;y<19;y+=.94)piece(y,0,.82,.075,.09,iron,box,oxide,0,y%2<1?.22:-.22)
  if(n%2){
    piece(7.7,.37,.9,1.9,1.47,0xa7a495,box,oxide,0,-.52)
    for(let i=0;i<4;i++)piece(7.6+i*.2,.36,.12,.08,.9,iron,box,oxide,0,-.99)
    piece(5.22,0,.15,4.35,.14,iron,round,oxide,0,-.41)
  }
}

export function yard(put,shadows,house,i){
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
    const [px,pz]=loc(dx,dz);shadows.push([px,pz,radius,'#280c00cf'])
  }
  // Flagstones, individual pickets and a braced gate on forged hinges.
  for(let j=0;j<6;j++){
    add(1+r()*.6,.14,h/2+2+j*1.9,3.5+r(),.45,1.89,0xbcb5a4,box,stone,0,r()*.16-.08)
    shade(1,h/2+2+j*1.9,3.3)
  }
  for(const side of [-1,1]){
    const rails=i%3===0
    for(let j=0;j<4;j++){
      const dx=1+side*(3+j*5.3)
      add(dx,1.51,gate,.41,4.1,.41,brown,box,lumber,0,0,(r()-.5)*.085)
      add(dx,3.56,gate,.49,.17,.49,iron,box,oxide)
      shade(dx,gate,2.3)
      if(j===3)continue
      const rise=ground(dx+side*5.3,gate)-ground(dx,gate)
      for(const height of [.88,2.58])add(dx+side*2.65,height,gate,5.55,.26,.18,brown,box,lumber,0,0,Math.atan2(rise*side,5.3))
      if(rails)continue
      for(let k=0;k<6;k++){
        if(r()<.078)continue
        const px=dx+side*(.74+.76*k),height=r()<.08?2.54:2.97+r()*.45,tilt=(r()-.5)*.134
        const tone=r()<.35?0xbba785:pale
        add(px,height*.5-.08,gate+.14,.57,height,.105,tone,box,lumber,0,0,tilt)
        add(px-tilt*height*.5,height+.05,gate+.14,.56,.33,.19,tone,cap,lumber)
        for(const y of [.88,2.58])add(px,y,gate+.21,.073,.073,.06,iron,orb,oxide)
      }
    }
  }
  const open=i%2===0?.91:.12
  pad=ground(-2,gate)
  for(let j=0;j<7;j++){
    const d=.49+.76*j
    add(-2+d*Math.cos(open),1.76,gate-d*Math.sin(open),.62,3.18,.14,pale,box,lumber,0,open)
  }
  for(const y of [.72,2.76]){
    add(-2+2.72*Math.cos(open),y,gate-2.72*Math.sin(open)+.23,5.44,.28,.19,brown,box,lumber,0,open)
    add(-1.4,y,gate-.64*Math.sin(open)+.46,1.65,.24,.12,iron,box,oxide,0,open)
  }
  add(-2+2.72*Math.cos(open),1.76,gate-2.72*Math.sin(open)+.24,5.29,.25,.18,pale,box,lumber,0,open,.42)
  // Rain barrels with iron hoops, split firewood and sawn end grain.
  for(const dx of (i%4===1?[-w*.38]:[-w*.38,-w*.38+2.88])){
    const dz=h/2+2.25
    pad=ground(dx,dz);anchor=[dx,dz,.74]
    add(dx,1.6,dz,2.68,3.55,2.68,brown,round)
    for(const y of [.38,1.49,2.89,3.32])add(dx,y,dz,2.8-y*.06,.18,2.8-y*.06,iron,round,oxide)
    add(dx,3.44,dz,2.26,.06,2.26,0x293534,round,glaze)
    shade(dx,dz,3.8)
  }
  anchor=null
  const lx=-w/2-2.4
  pad=ground(lx,2.5)
  for(let level=0;level<3+i%4;level++)for(let j=0;j<8-level;j++){
    const dz=j*.86+level*.43-.8,dy=.33+level*.703
    const len=3.06+r()*.58
    add(lx,dy,dz,.83,len,.84,0xab875f,round,lumber,0,0,Math.PI/2)
    add(lx-len/2,dy,dz,.69,.09,.69,0xd3ac76,round,canvas,0,0,Math.PI/2)
    add(lx-len/2-.06,dy,dz,.43,.054,.43,0xad8253,round,canvas,0,0,Math.PI/2)
  }
  shade(lx,2.5,6)
  // Climbing roses along the fence, clay pots and an axe on the chopping block.
  pad=null
  for(const side of [-1,1]){
    for(let j=0;j<15+(i%4)*7;j++){
      const dx=1+side*(3+r()*15.6),dz=gate+.5+r(),height=.62+r()*1.38
      if(j%4===0)shade(dx,dz,1.52)
      for(let k=0;k<4;k++)add(dx+r()*.52,height*(.18+.21*k),dz+r()*.26,1.09,.46,1.23,k===3?0x707736:0x434c21,leaf,paint,r(),r()*3,r())
      if(!((j+i)%4))add(dx,height*.98,dz,.38,.29,.38,j%3?0x973b32:0xf2d89d,rock,paint)
    }
    const dx=1+side*3.58,dz=h*.5+2.53
    add(dx,.67,dz,1.49,1.43,1.48,0xbc6845,round,paint,Math.PI)
    add(dx,1.31,dz,1.67,.27,1.66,0x935338,round,paint)
    for(let k=0;k<12;k++){
      const a=k*2.4
      add(dx+.43*Math.cos(a),1.68+r()*.34,dz+.43*Math.sin(a),.48,.42,1.37,k%2?0x586529:0x819141,leaf,paint,r(),a)
      if(k%2)add(dx+.61*Math.cos(a),2.13+r()*.35,dz+.62*Math.sin(a),.38,.38,.38,i%2?0xeec671:0xb94632,orb,paint)
    }
  }
  add(lx,1,7.68,2.1,2.22,2.1,brown,round,lumber)
  add(lx,2.11,7.68,1.87,.08,1.87,0xffcd91,round,canvas)
  add(lx,2.41,7.68,1.2,.82,.41,iron,box,oxide,0,0,-.3)
  add(lx+.96,3.56,7.68,.24,3.1,.27,pale,round,lumber,0,0,-.59)
  // Different occupations leave different objects in each yard.
  const ax=w*.31,az=h/2+6.4
  pad=ground(ax,az);shade(ax,az,5.6)
  const occupation=(i+Math.floor(i/5))%3
  anchor=[ax,az,[.74,.81,.91][occupation]]
  if(occupation===0){
    // Farm cart: spoked wheels, hubs, side boards, drawbars.
    for(const side of [-1,1]){
      const xx=ax+side*2.65
      add(xx,2.06,az,4.4,4.4,4.4,iron,ring,oxide,0,Math.PI/2)
      for(let j=0;j<6;j++)add(xx,2.06,az,.19,3.97,.16,pale,box,lumber,j*Math.PI/6)
      add(xx,2.06,az,.82,.9,.82,brown,round,lumber,0,0,Math.PI/2)
      for(let j=0;j<3;j++)add(ax+2.1*side,2.87+j*.63,az,.25,.54,6.44,pale)
      for(const z0 of [-2.95,0,2.95])add(ax+2.24*side,3.39,az+z0,.32,2.27,.34,brown)
      add(ax+side*1.46,1.42,az+4,.28,.31,6.53,pale,box,lumber,.36)
    }
    for(let j=-3;j<=3;j++)add(ax,2.41,az+j*.91,4.5,.36,.83,pale)
    for(let j=0;j<3;j++)add(ax,2.85+j*.63,az-3.13,4.4,.56,.21,pale)
    for(let j=0;j<6;j++){
      const tx=ax+(j%2-.5)*1.87,tz=az+(Math.floor(j/2)-1)*1.82
      const tilt=r()*.3-.15
      add(tx,3.61,tz,1.89,2.25,1.82,0xffdfa4,sack,canvas,tilt,r()*.4,tilt)
      add(tx,4.78,tz,.49,.54,.48,0xd9b682,round,canvas)
      add(tx,4.81,tz,.32,.11,.34,0x644937,round,paint)
    }
  }else if(occupation===1){
    // Stone well and hand crank.
    for(let j=0;j<12;j++)for(let k=0;k<3;k++){
      const angle=(j+k*.5)*Math.PI/6
      add(ax+2.52*Math.sin(angle),k*.88+.32,az+2.52*Math.cos(angle),1.42,1.02,1.14,pale,box,stone,0,angle)
    }
    add(ax,.86,az,4.28,.25,4.28,0x132027,round,glaze)
    for(const d of [-1,1]){
      add(ax+2.66*d,4.46,az,.53,5.82,.53,pale)
      add(ax,7.63,az+d*1.45,7.63,.37,3.6,brown,box,lumber,d*.5)
    }
    add(ax,5,az,.77,7.86,.77,pale,round,lumber,0,0,Math.PI/2)
    add(ax,3,az,.12,4,.12,0x877052,round,paint)
    add(ax-3.87,4.4,az,.21,1.34,.21,iron,box,oxide)
  }else{
    // Kitchen garden and laundry drying on a line.
    for(let j=-2;j<=2;j++){
      add(ax+j*1.36,.19,az,1.45,.68,7.55,0x433421,orb,paint)
      for(let k=-2;k<=2;k++)add(ax+j*1.36,.82,az+k*1.34,1.36,1.12,1.27,r()<.5?0x76804a:0x576334,rock,paint,r(),r())
    }
    for(const d of [-1,1])add(ax+d*4.5,2.86,az+3.3,.34,6.22,.33,brown)
    add(ax,5.62,az+3.3,9,.098,.098,0x4a3927,box,paint)
    for(let j=-1;j<=1;j++)for(let k=0;k<8;k++){
      const dx=ax+j*2.64+(k-3.5)*.301
      add(dx,4.22+j*.23,az+3.32+Math.sin(k*2)*.09,.35,2.82-j*.46,.09,[0xa3937a,0xd1ceba,0x67777b][j+1],box,paint,-.06,Math.cos(k*2)*.43)
    }
  }
}
