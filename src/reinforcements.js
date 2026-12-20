import {deepenShade} from './shade.js'
import * as T from 'three'
import {vehicle} from './armor.js'
import {groundTracks,postContact} from './ground-contact.js'
import {guns} from './operations.js'
import {surface} from './world.js'
import {cottage} from './village.js'
import {wear} from './patina.js'
import {sandbags} from './sandbags.js'
import timber from '../assets/wood.jpg'
import steel from '../assets/metal.jpg'

const materials=new Map()
const box=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,14),oval=new T.SphereGeometry(.5,20,10)
const textures=[timber,null,steel].map(url=>{
  if(!url)return null
  const m=new T.TextureLoader().load(url);m.colorSpace=T.SRGBColorSpace;return m
})

// Sample the same weather field in model units on the sloping flysheet,
// end panels and poured concrete. Keep seams attached to each part.
function fieldMaterial(col,cloth){
  const m=new T.MeshStandardMaterial({color:col,bumpMap:wear,bumpScale:cloth?.26:1.12,roughness:.96,
    side:cloth?T.DoubleSide:T.FrontSide})
  m.customProgramCacheKey=()=>cloth?'field-tent':'blockhouse'
  m.onBeforeCompile=s=>{
    deepenShade(s,cloth?.49:.6)
    const v='varying vec2 panelUV; varying float lowerWall;\n'
    s.vertexShader=v+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 part=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
      panelUV=abs(normal.y)>.7?part.xz:abs(normal.x)>.7?part.zy:part.xy;
      vBumpMapUv=panelUV*.081+fract(modelMatrix[3].xz*.117);
      lowerWall=abs(normal.y)>.7?0.:max(0.,-position.y*2.);
    `)
    s.fragmentShader=v+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec4 stain=texture2D(bumpMap,vBumpMapUv);
      vec3 grit=texture2D(bumpMap,vBumpMapUv*4.3).rgb;
      float dirt=smoothstep(.49,.69,stain.r*.77+grit.g*.23+.21*lowerWall);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.29,.237,.18),dirt);
      diffuseColor.rgb*=.58+.74*stain.g+.17*grit.b;
      ${cloth?`
        float u=panelUV.x/5.4;
        float seam=1.-smoothstep(.007,.026,abs(fract(u+.5)-.5));
        float fold=cos(u*6.283+.31*sin(panelUV.y*.69));
        diffuseColor.rgb*=.86+.14*fold+.068*cos(u*25.13+stain.r*3.)-.41*seam;
      `:`
        float crack=(1.-stain.a)*smoothstep(.44,.58,grit.g);
        float board=abs(fract(panelUV.y*.58)-.5);
        float joint=smoothstep(.459,.498,board)*(1.-smoothstep(.1,.4,fwidth(panelUV.y)));
        diffuseColor.rgb*=1.-.44*crack-.24*joint-.27*lowerWall;
        diffuseColor.rgb*=.43+1.07*grit.b;
      `}
    `)
  }
  return m
}
function builder(group,cloth=false){
  return (col,x,y,z,w,h,d,tex=-1,ry=0,rz=0,rx=0,geo=box)=>{
    const key=col+' '+tex+(cloth&&tex===1?' cloth':'')
    if(!materials.has(key))materials.set(key,tex===1?fieldMaterial(col,cloth):
      new T.MeshStandardMaterial({color:col,map:textures[tex]||null,roughness:.81}))
    const m=new T.Mesh(geo,materials.get(key))
    m.scale.set(w,h,d);m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ')
    m.castShadow=m.receiveShadow=true;group.add(m)
    return m
  }
}
function post(site,id){
  const {kind}=site
  const root=new T.Group(),part=builder(root,kind!=='bunker')
  const iron=0x716955,tan=0xb8a87a,black=0x242823
  if(guns[kind]){
    const piece=vehicle(kind,id)
    root.add(piece)
    root.userData.contact=groundTracks(root)
    // Find the centre of the muzzle from the front rim in model metres.
    const hull=piece.children[0],front=new T.Box3().setFromObject(hull,true).max.z
    let lo=Infinity,hi=-Infinity
    for(const mesh of hull.children){
      const pos=mesh.geometry.attributes.position
      for(let i=0;i<pos.count;i++)if(pos.getZ(i)>front-.035){
        lo=Math.min(lo,pos.getY(i));hi=Math.max(hi,pos.getY(i))
      }
    }
    root.userData.tip=new T.Vector3(0,(lo+hi)/2,front)
  }
  else if(kind==='wire'){
    for(let i=-3;i<=3;i++)part(iron,0,1.8,i*4,.46,4.6,.4,0,0,i*.08)
    for(let i=0;i<3;i++)part(black,0,1+i,0,.16,.15,25)
    const loop=new T.TorusGeometry(1.65,.082,5,16)
    for(let i=-11;i<=11;i++)part(iron,0,1.6,i,1,1,1,-1,0,0,.4,loop)
  }else if(kind==='mine'){
    for(let i=-2;i<=2;i++)part(0x383e32,i%2,.3,i*3,2.1,.65,2.1,-1,0,0,0,round)
    part(iron,0,2,8,.5,5,.5);part(0xc49838,0,4,8,4,3,.38)
    part(black,0,4,8.3,2.2,.38,.16,-1,0,.8)
    part(black,0,4,8.3,2.2,.38,.16,-1,0,-.8)
  }else if(kind==='bunker'){
    part(0x79796c,0,1,0,25,6,18,1)
    part(black,0,4.6,0,22,2,16)
    part(0x969080,0,6.5,0,26,2.7,19,1)
    for(const s of [-1,1])part(iron,0,4.8,s*7,24,2.4,2,1)
    part(black,13,4.7,0,10,.61,.6)
    const parapet=sandbags(site,0,true)
    parapet.rotation.y=Math.PI/2
    parapet.position.set(0,7.85,6.6)
    root.add(parapet)
  }else if(kind==='workshop'){
    const building=cottage(2);root.add(building)
    for(let i=-1;i<=1;i++)part(iron,5+i*3,1.66,11,2.9,3.8,3,2,0,0,0,round)
  }else if(kind==='depot'){
    for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
      const h=3.2+((i+2)*7+j*3)%5
      part(tan,i*4.4,h/2-1,j*4,4.15,h+2,3.9,0)
      for(const x of [-1,1])part(black,i*4.4+x,h+1.06,j*4,.27,.2,4)
    }
    for(let i=-3;i<=3;i++)part(iron,i*3,1.75,-4,3,4,3,2,0,0,0,round)
  }else{
    const hospital=kind==='hospital',canvas=hospital?0xdedcc4:0x7d835a
    const wall=part(canvas,0,1.5,0,22,8,15,1)
    for(const s of [-1,1]){
      part(canvas,0,7.35,s*4,23,.48,9,1,0,0,s*.47)
      for(let j=-2;j<=2;j++)part(iron,j*5.4,2.4,8.65*s,.15,6.5,.15,-1,0,0,-s*.36)
      for(const x of [-8,-4,4,8])part(black,x,3.2,7.6*s,2,1.6,.3)
      if(hospital){
        part(0x964139,0,7.71,s*4,5,.16,1.3,-1,0,0,s*.47)
        part(0x964139,0,7.71,s*4,1.3,.17,5,-1,0,0,s*.47)
      }
    }
    part(black,0,2.38,7.7,3,5,.5)
    for(const side of [-1,1]){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute([11*side,5.4,-8,11*side,9.4,0,11*side,5.4,8],3))
      g.computeVertexNormals()
      const m=new T.Mesh(g,wall.material)
      m.castShadow=m.receiveShadow=true
      root.add(m)
    }
  }
  return root
}
function aircraft(kind){
  const plane=new T.Group(),part=builder(plane)
  const heavy=kind==='bomber',gull=kind==='stuka'
  const skin=gull?0x666953:heavy?0x8b906d:0xb2b5a8,dark=0x303938
  part(skin,0,0,0,32,4.5,4.4,2,0,0,0,oval)
  part(0x414e52,4,1.75,0,9,3.1,3.2,-1,0,0,0,oval)
  part(skin,-12,1,0,5,.56,15,2)
  part(skin,-13,2,0,5,5,.5,2,0,-.32)
  const props=[]
  for(const side of [-1,1]){
    part(skin,2,0,side*4,8,.82,9,2,0,0,gull?side*.22:0)
    part(skin,1,gull?-.5:.46,side*13,6,.64,13,2,-side*.13,0,-side*.12)
    for(let i=0;i<3;i++)part(i%2?dark:0xe4dfcb,1,1.08+i*.12,side*(11+i),6.1,.12,1,-1,-side*.13,0,-side*.12)
    if(heavy){
      part(skin,4,.1,side*7,12,3.8,3.8,2,0,0,0,oval)
      props.push(part(dark,10,.1,side*7,.25,8,.52))
    }
  }
  if(!heavy)props.push(part(dark,15.5,0,0,.25,10,.69))
  plane.scale.setScalar(heavy?2.1:1.35)
  return {plane,props}
}
export function installations(scene,game){
  const placed=new Map(),airborne=new Map()
  return k=>{
    for(const b of game.posts){
      if(!placed.has(b)){
        const m=post(b,placed.size);scene.add(m);placed.set(b,m)
        m.userData.footprint=postContact(scene,b)
        m.position.set(b.x,surface(b.x,b.z),b.z)
      }
      const m=placed.get(b)
      m.visible=b.hp>0
      m.position.y=surface(b.x,b.z)-b.left/b.total*5
      if(guns[b.kind]){
        const piece=m.children[0]
        piece.rotation.y=Math.PI/2-b.aim
        m.userData.contact()
        piece.userData.crew(game.time,b,k)
        m.children[1].visible=!b.left
        b.muzzle??=new T.Vector3()
        piece.localToWorld(b.muzzle.copy(m.userData.tip))
      }
      if(b.kind==='bunker')m.rotation.y=-b.aim
      m.userData.footprint?.(m.rotation.y)
    }
    for(const f of game.flights){
      if(!airborne.has(f)){
        const group=aircraft(f.kind);airborne.set(f,group);scene.add(group.plane)
      }
      const {plane,props}=airborne.get(f),d=(f.age-3.25)*100*f.sign
      plane.position.set(f.x+d,58+(f.kind==='stuka'?Math.min(135,d*d*.002):f.kind==='bomber'?82:0),f.z+d*.37)
      plane.rotation.set(.13*Math.sin(f.age*2),-.354+(f.sign<0?Math.PI:0),f.kind==='stuka'?Math.atan(d*f.sign*.003):0,'YXZ')
      props.forEach(p=>p.rotation.x=f.age*57)
    }
    for(const [f,{plane}] of airborne)if(!game.flights.includes(f)){scene.remove(plane);airborne.delete(f)}
  }
}
