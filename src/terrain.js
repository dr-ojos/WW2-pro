import {wear} from './patina.js'
import {terrainLight} from './terrain-light.js'
import {deepenShade} from './shade.js'
import {wireHeight,wireOffsets} from './scale.js'
import {yard,power} from './farm.js'
import {winter,desert,front} from './theaters.js'
import {verges} from './verges.js'
import * as T from 'three'
import grass from '../assets/grass.jpg'
import dirt from '../assets/dirt.jpg'
import normal from '../assets/normal.jpg'
import timber from '../assets/wood.jpg'
import brick from '../assets/brick.jpg'
import mud from '../assets/mud.jpg'
import steelNormal from '../assets/metal-normal.jpg'
import trees from '../assets/trees.png'
import {villageScene} from './village.js'
import {woods} from './grove.js'
import metal from '../assets/metal.jpg'
import {W,H,bend,altitude,forest,houses,river,sites,road,random,dist} from './world.js'
const rand=random(993)
function texture(url,linear=false){
  const t=new T.TextureLoader().load(url)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
  if(!linear)t.colorSpace=T.SRGBColorSpace
  return t
}
export const armor=new T.MeshStandardMaterial({map:texture(metal),normalMap:texture(steelNormal,true),roughness:.68,metalness:.18})
export function canvas(w,h=w){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')
}
function ground(scene,shadows,bays){
  // Red channel blends soil, green controls shade, blue is the river mask.
  const c=canvas(5400,3600)
  c.scale(1.5,1.5);c.translate(1800,1200)
  c.fillStyle='#20bc00';c.fillRect(-1800,-1200,W,H)
  const line=(coords,color,width)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    for(const [x,z] of coords)c.lineTo(x,z)
    c.stroke()
  }
  function stain(x,z,r,color){
    const g=c.createRadialGradient(x,z,0,x,z,r)
    g.addColorStop(0,color);g.addColorStop(1,'#0000')
    c.fillStyle=g;c.fillRect(x-r,z-r,r*2,r*2)
  }
  for(let i=0;i<4700;i++)stain(rand()*W-1800,rand()*H-1200,4+rand()*90,rand()<.45?'#ffda0060':'#0069006a')
  for(let i=0;i<97;i++){
    const x=rand()*W-1800,z=rand()*H-1200,w=95+rand()*245,h=60+rand()*150
    if(Math.abs(x-river(z))<300)continue
    // Keep the same random sequence for road wear and craters in every climate.
    const angle=rand()*.3-.15,fill=rand()<.48?'#f7c400a9':'#49ec0099'
    if(desert)continue
    c.save();c.translate(x,z);c.rotate(angle)
    c.fillStyle=fill;c.fillRect(-w/2,-h/2,w,h)
    c.fillStyle='#0e370044'
    for(let j=0;j<w;j+=3.5)c.fillRect(j-w/2,-h/2,1.35,h)
    c.restore()
  }
  // Contour strips around the farms with uncut grass between furrows.
  const detail=random(88572)
  for(const site of sites)for(const side of [-1,1]){
    for(let x=-1710;x<1660;x+=190+detail()*120){
      const z=site.z+side*(123+detail()*35)
      if(Math.abs(x-river(z))<260)continue
      const angle=detail()*.33-.18,w=130+detail()*86,h=95+detail()*105
      const fill=detail()<.52?'#72e200ad':'#91a000bd'
      if(desert)continue
      c.save()
      c.translate(x,z);c.rotate(angle)
      c.fillStyle=fill
      c.fillRect(-w/2,-h/2,w,h)
      for(let a=-w/2;a<w/2;a+=3.7){
        c.fillStyle='#2d430043';c.fillRect(a,-h/2,1.3,h)
        c.fillStyle='#b0f80049';c.fillRect(a+1.4,-h/2,1.3,h)
      }
      c.restore()
    }
  }
  for(const f of forest)stain(f.x,f.z,f.r*1.38,'#093600fa')
  for(const b of houses){
    stain(b.x,b.z,53,'#ff8700')
    for(let j=0;j<24;j++)stain(b.x+(detail()-.5)*40,b.z+detail()*23,3+detail()*6,'#88520083')
    for(let j=0;j<14;j++)stain(b.x+detail()*5,b.z+12+j*2,3+detail()*4,'#e3a40086')
  }
  function path(points){
    for(const [size,color] of [[32,'#8b990050'],[24,'#c9aa0088'],[20,'#f9ce00'],[15,'#fff900'],[8,'#f6ca00'],[5,'#f7e700']])line(points,color,size)
    for(const [x,z] of points)stain(x+rand()*26-13,z+rand()*26-13,3+rand()*9,'#fffa00aa')
    const horizontal=points.length>700
    for(const shift of [-5,5]){
      const offset=points.map(([x,z],j)=>horizontal?[x,z+shift+.5*Math.sin(j*.13)]:[x+shift+.5*Math.sin(j*.13),z])
      line(offset,'#7957007c',2.6);line(offset,'#8d710062',1.4)
    }
  }
  const vertical=f=>Array.from({length:601},(_,j)=>[f(j*4-1200),j*4-1200])
  for(const s of sites)path(Array.from({length:901},(_,j)=>[j*4-1800,s.z+bend(j*4-1800,s)+rand()]))
  for(const a of [-1090,-450,540,1230])path(vertical(z=>a+58*Math.sin(z*.006)+rand()))
  // Water-filled ruts and torn edges from heavy traffic.
  for(const site of sites)for(let n=0;n<960;n++){
    const x=detail()*W-1800,z=site.z+bend(x,site)+(detail()-.5)*29
    if(Math.abs(x-site.bridge)<100)continue
    const q=detail()*3
    stain(x,z,1+q*1.4,'#56380099')
    if(q>2.2){
      c.save();c.translate(x,z);c.rotate(.18*Math.sin(x*.038))
      c.fillStyle='#e85e00ce';c.beginPath();c.ellipse(0,0,q*(1+detail()),q*.58,0,0,6.29);c.fill()
      c.restore()
    }
  }
  const points=vertical(river)
  for(const [w,col] of [[116,'#69770088'],[100,'#be9900'],[94,'#8ba340'],[90,'#1481cf'],[78,'#209aff'],[66,'#2076ff']])line(points,col,w)
  for(let j=0;j<22000;j++){
    const z=rand()*2400-1200,x=river(z)+(rand()-.5)*86
    c.fillStyle='#bfffff41';c.fillRect(x,z,rand()*2.7,.48)
  }
  for(let i=0;i<130000;i++){
    c.fillStyle=rand()<.55?'#fcde0026':'#143b0025'
    c.fillRect(rand()*W-1800,rand()*H-1200,1+rand()*4,rand()*3)
  }
  // Craters around the contested crossings and vehicle tracks along each approach.
  for(const b of sites)for(let j=0;j<48;j++){
    const x=b.bridge+(j%2?1:-1)*(88+rand()*306),z=b.z+(rand()-.5)*255
    if(Math.abs(x-river(z))<67||road(x,z))continue
    const r=3+rand()*11
    stain(x,z,r*1.72,'#b27500');stain(x,z,r,'#291800')
    for(let m=0;m<42;m++){
      const t=rand()*6.28,l=r*(rand()+.49)
      c.fillStyle='#37200086';c.fillRect(x+Math.cos(t)*l,z+Math.sin(t)*l,rand()*1.8,rand()*1.5)
    }
  }
  // Scalloped shell holes, exposed subsoil and tread prints at the assembly areas.
  for(const {z,bridge} of sites){
    for(const sign of [-1,1]){
      for(let i=0;i<24;i++){
        const x=bridge-196-detail()*225,pz=z+sign*(23+detail()*76)
        const r=3+detail()*8
        stain(x,pz,r*2,'#ff8a00')
        stain(x,pz,r*1.2,'#fcce00')
        stain(x,pz+1,r,'#230f00')
        stain(x,pz+1,r*.56,'#190800')
        for(let j=0;j<55;j++){
          const a=detail()*6.283,l=r*(.65+detail()**2*1.3),q=detail()*1.8
          c.fillStyle=detail()>.38?'#801300a0':'#efff0075'
          c.fillRect(x+l*Math.sin(a),pz+l*Math.cos(a),q,q)
        }
      }
      for(const start of [-900,-320,-1180])for(const offset of [-4.8,4.8]){
        for(let i=0;i<77;i++){
          const xx=start-i*1.56,zz=z+sign*(24-19*Math.sin(i*.022))+offset+bend(xx,sites.find(site=>site.z===z))*(i/77)
          c.fillStyle='#ac37006d';c.fillRect(xx,zz,1.9,3)
          c.fillStyle='#270d0070';c.fillRect(xx,zz,.8,3)
        }
      }
    }
  }
  for(const p of bays)for(let j=-14;j<=14;j+=3){
    stain(p.x,p.z+j,19,'#ff950099')
    stain(p.x,p.z+j,11,'#6e2500')
  }
  for(const [x,z,r,color] of shadows)stain(x,z,r,color)
  // Soft broken cloud shadows across both fields and roads.
  for(let i=0;i<720;i++){
    const x=detail()*W-W/2,z=detail()*H-H/2
    if(Math.abs(x-river(z))>120)stain(x,z,40+detail()*135,'#00520042')
  }
  const map=new T.CanvasTexture(c.canvas)
  const mat=new T.MeshStandardMaterial({map,roughness:.91,normalMap:texture(normal,true),normalScale:new T.Vector2(.47,.47)})
  mat.normalMap.repeat.set(100,66.667)
  const g=texture(grass),d=texture(dirt),m=texture(mud)
  const clock={value:0}
  mat.onBeforeCompile=s=>{
    deepenShade(s,.3,true)
    // Use the undeformed land normal, before the fine-grained soil normal map.
    const slope='varying float steepness;\n'
    s.vertexShader=slope+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      steepness=length(normal.xy);
    `)
    s.fragmentShader=slope+s.fragmentShader
    Object.assign(s.uniforms,{wearTex:{value:wear},mudTex:{value:m},grassTex:{value:g},soilTex:{value:d},time:clock})
    s.fragmentShader='uniform sampler2D wearTex,grassTex,soilTex,mudTex;uniform float time;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 erosion=texture2D(mudTex,vMapUv*vec2(32.,21.)).rg;
      vec3 mask=texture2D(map,vMapUv+(erosion-.2)*vec2(.0019,.0027)).rgb;
      vec2 coord=vMapUv*vec2(100.,66.667);
      vec3 turf=texture2D(grassTex,coord).rgb*vec3(.81,1.32,1.02);
      vec3 clay=texture2D(soilTex,coord*.81).rgb;
      float patches=texture2D(soilTex,coord*.25).g;
      turf*=mix(vec3(.46,.80,.72),vec3(1.52,1.33,1.02),smoothstep(.09,.38,patches));
      vec3 meadow=texture2D(grassTex,coord*.18+vec2(.3,.5)).rgb;
      turf=mix(turf,meadow*vec3(.72,1.34,1.12),.23);
      turf*=mix(vec3(.72,.9,.87),vec3(1.24,1.12,.86),smoothstep(.09,.34,meadow.g));
      float blend=smoothstep(.18,.91,mask.r+0.36*(turf.g-.23));
      vec3 base=mix(turf,clay*1.08,blend)*pow(mask.g,1.8)*1.55;
      vec3 earth=texture2D(mudTex,coord*1.72).rgb;
      base=mix(base,earth*vec3(1.,.88,.75)*(.42+mask.g*.64),smoothstep(.41,.8,mask.r)*(1.-smoothstep(.28,.84,mask.g)));
      float ripples=texture2D(soilTex,coord*vec2(.45,1.8)+vec2(0.,time*.026)).r;
      vec3 water=vec3(.045,.137,.149)*mask.g*(1.2+2.2*ripples)+.055*mask.r;
      float wave=texture2D(soilTex,coord*vec2(.6,4.)+vec2(time*.018,0.)).g;
      water+=vec3(.28,.31,.27)*smoothstep(.61,.92,wave+ripples*.6);
      water*=.66+smoothstep(.65,1.,mask.b)*.38;
      float wet=smoothstep(.62,.92,mask.r)*(1.-smoothstep(.28,.51,mask.g));
      float variability=texture2D(mudTex,coord*.069).r;
      base=mix(base,earth*.53,smoothstep(.48,.67,variability+patches*.5)*.58);
      base=mix(base,vec3(.089,.115,.125)*(.55+wave*.64),wet*.8);
      base*=mix(vec3(.61,.79,.91),vec3(1.06,.99,.85),smoothstep(.07,.30,variability));
      base=mix(base,vec3(dot(base,vec3(.25,.62,.13))),.19);
      ${winter?`float frost=smoothstep(.23,.68,mask.g+.34*meadow.r-mask.r*.57);
        base=mix(base,vec3(.63,.71,.78)*(.61+.64*earth.r+.34*meadow.r),frost*.93);
        water*=vec3(.84,.95,1.3);`:desert?`base=mix(base,vec3(.56,.39,.23)*(.54+earth.r+patches*.39),.65*mask.g+.19);water*=vec3(2.2,1.25,.74);`:front.id==='este'?`base*=vec3(.85,.79,.73);base=mix(base,earth*.41,.36);`:''}
      vec3 field=texture2D(wearTex,coord*.127).rgb;
      vec3 sod=texture2D(wearTex,coord*.639+field.rg*.13).rgb;
      vec3 grit=texture2D(wearTex,coord*2.43).rgb;
      // Loose soil breaks through on steep faces. Keep gravel roads clear.
      float chips=.48*(sod.r-.5)+.63*(field.g-.5)+.36*(grit.b-.5);
      float exposed=smoothstep(.21,.48,steepness+chips)*(1.-blend);
      vec3 scree=mix(clay,earth,.45)*(.14+1.52*grit.b+.76*(sod.g-.5));
      ${desert?`scree=mix(scree,vec3(.36,.21,.11)*(.38+1.28*grit.g),.64);`:''}
      base=mix(base,scree,exposed*${desert?'.77':winter?'.45':'.61'});
      diffuseColor.rgb*=mix(base,water,smoothstep(.18,.76,mask.b));
    `)
  }
  const plane=new T.PlaneGeometry(W,H,600,400)
  const pos=plane.attributes.position
  for(let i=0;i<pos.count;i++)pos.setZ(i,altitude(pos.getX(i),-pos.getY(i)))
  plane.computeVertexNormals()
  const mesh=new T.Mesh(plane,mat)
  terrainLight(mesh)
  mesh.rotation.x=-Math.PI/2;mesh.receiveShadow=true;scene.add(mesh)
  clock.material=mat
  return clock
}
// Ground cover uses a curved patch from the shrub atlas.
// UV coordinates stay in the original camera projection while the meshes cast shadows.
function atlas(url){
  const mat=new T.MeshLambertMaterial({map:texture(url),alphaTest:.46,side:T.DoubleSide})
  const shapes=Array.from({length:4},(_,idx)=>{
    const mesh=new T.PlaneGeometry(1,1,8,12),p=mesh.attributes.position,uv=mesh.attributes.uv
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i)
      const z=.22*Math.max(0,1-4*x*x-4*y*y)
      p.setZ(i,z)
      uv.setXY(i,(idx%2+.009+uv.getX(i)*.982)*.5,((idx<2?1:0)+.012+uv.getY(i)*.976)*.5)
    }
    mesh.computeVertexNormals()
    return mesh
  })
  return {mat,shapes}
}
export function terrain(scene,bays){
  const batch=new Map(),dummy=new T.Object3D(),shadows=[]
  const box=new T.BoxGeometry()
  const basic=new T.MeshStandardMaterial({roughness:.94}),leaves=atlas(trees),village=villageScene(scene),plants=[]
  const masonry=new T.MeshStandardMaterial({map:texture(brick)})
  masonry.onBeforeCompile=s=>deepenShade(s,.64)
  masonry.map.repeat.set(1,1)
  const deck=new T.MeshStandardMaterial({map:texture(timber)})
  deck.map.repeat.set(8,3)
  const extra=random(797)
  const stone=new T.DodecahedronGeometry(.5)
  function put(x,y,z,w,h,d,col,rx=0,ry=0,rz=0,geo=box,mat=basic){
    const key=[geo.id,mat.id,Math.floor(x/240),Math.floor(z/240)].join()
    if(!batch.has(key))batch.set(key,{geo,mat,items:[]})
    dummy.position.set(x,y+altitude(x,z),z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    batch.get(key).items.push([dummy.matrix.clone(),new T.Color(col)])
  }
  const previousHomes=[]
  for(const {x,z,w,h} of houses){
    let index=Math.floor(extra()*4)
    const neighbors=previousHomes.filter(b=>Math.abs(x-b.x)<153&&Math.abs(z-b.z)<60)
    for(let j=0;j<3&&neighbors.some(b=>b.index===index);j++)index=(index+1)%4
    previousHomes.push({x,z,index})

    shadows.push([x,z,w*.98,'#330d00cf'])
    for(let j=-2;j<=2;j++)shadows.push([x+j*w*.2,z+9,11,'#162400aa'])
    if(index===2){
      for(let j=0;j<38;j++){
        const size=extra()*3.25
        put(x+(extra()-.5)*w*1.7,.48,z+extra()*15+7,size,size*.79,size*1.2,0xcab798,0,extra()*6,0,stone,masonry)
      }
    }
    rand()
    yard(put,shadows,{x,z,w,h},previousHomes.length-1)
  }
  function tree(x,z,size){
    if(desert&&rand()<.89)return
    if(bays.some(b=>Math.abs(b.x-x)<12&&Math.abs(b.z-z)<17)||road(x,z)||Math.abs(x+345)<65&&Math.abs(z-sites[Math.round(z/800+1)]?.z)<52||Math.abs(river(z)-x)<54||houses.some(h=>dist(h,{x,z})<30)||sites.some(b=>dist(b,{x,z})<73))return
    const pick=rand(),index=winter&&size>11&&pick<.86?1:size<11?(size<7?3:0):pick<.38?0:pick<.78?1:2
    const color=[0xd2d7bc,0xfaf5e6,0xe2dec7,0xfbe5c8,0xb1c2af][Math.floor(rand()*5)]
    const h=size*(index===1?1.52:1.13)
    const spin=(rand()-.5)*.32
    if(index!==3)plants.push({type:index,x,z,h:size<11?h*.6:h,size,color})
    else put(x,h*.27,z,size*1.24,h,size,color,-.9,0,spin,leaves.shapes[3],leaves.mat)
    shadows.push([x,z,size*.87,'#0924099e'])
  }
  for(const f of forest)for(let j=0;j<f.r*f.r/141;j++){
    const a=rand()*6.28,r=Math.sqrt(rand())*f.r
    tree(f.x+Math.sin(a)*r,f.z+Math.cos(a)*r,12+rand()*23)
  }
  for(let i=0;i<1650;i++)tree(rand()*W-1800,rand()*H-1200,6+rand()*22)
  for(let i=0;i<1100;i++){
    const z=rand()*2400-1200,s=rand()<.5?1:-1,x=river(z)+s*(45+rand()*12)
    if(road(x,z)||Math.abs(z-sites[Math.round(z/800+1)]?.z)<36)continue
    put(x,.46,z,2+rand()*7,rand()*3.6,3+rand()*3,0x88816c,0,rand()*3,0,stone)
    tree(x+s*14,z,rand()*14+4)
  }
  for(const b of houses){
    for(let j=0;j<6;j++)tree(b.x+extra()*46-23,b.z+(j<3?1:-1)*(24+extra()*7),5+extra()*11)
  }
  // Broken hedgerows along the fields and road verges.
  for(const b of sites){
    for(let i=0;i<138;i++){
      const x=extra()*W-1800,z=b.z+(extra()>.5?1:-1)*(33+extra()*141)
      for(let j=0;j<16;j++)tree(x+j*3,z+extra()*5,3+extra()*6)
    }
    for(const side of [-1,1])for(const bend of [-1,1]){
      for(let j=-5;j<=5;j++){
        const x=b.bridge+side*(124+Math.abs(j)*1.4),z=b.z+bend*46+j*4
        for(let h=0;h<3;h++)put(x+extra()*.6,h*.93+.62,z+h%2*1.6,2.55,1.7,5.1,0xab9767,0,-side*Math.sign(j)*.32,0,stone)
      }
    }
  }
  // Broken stone walls, low vegetation and gravel along the road shoulders.
  for(const b of sites){
    for(let i=0;i<190;i++){
      const x=extra()*W-1800,side=extra()>.5?1:-1,z=b.z+side*(13+extra()*15)
      if(Math.abs(x-b.bridge)<112||extra()<.75)continue
      for(let j=0;j<10;j++){
        const t=extra()*2.35+.5
        put(x+extra()*18,t*.43,z+extra()*5,t*2,t,t,0xd1c59b,-.9,0,0,leaves.shapes[3],leaves.mat)
      }
    }
    for(let i=0;i<43;i++){
      const x=extra()*W-1800,z=b.z+(extra()<.5?-1:1)*(65+extra()*73)
      if(Math.abs(x-b.bridge)<180||road(x,z))continue
      const rubble=random(Math.floor(x*347+z*3))
      for(let j=0;j<8;j++){
        const px=x+j*5.4
        if(extra()<=.22||road(px,z))continue
        const h=1.8+extra()*.86,pz=z+Math.sin(.7*j)*.38
        put(px,h*.5-.12,pz,5.5,h,1.22,0x948d79,0,0,.02,box,masonry)
        shadows.push([px,pz,4.1,'#291908a0'])
        for(let q=-1;q<=1;q++){
          const xx=px+q*1.78
          if(rubble()>.16)put(xx,h-.09,pz,1.77,.35,1.39,0x9d937e,0,rubble()*.1,rubble()*.12-.06,box,masonry)
          for(const side of [-1,1]){
            const size=.31+rubble()*.72
            put(xx,.07,pz+side*.77,size*1.4,size,size,0x6d644d,0,rubble()*2,0,stone,masonry)
          }
        }
      }
    }
  }
  for(const {x,z,bridge:b} of sites){
    put(b,.4,z,191,.8,56,0x9a907c)
    put(b,.9,z,190,.23,55,0xffefce,0,0,0,box,deck)
    for(let j=-46;j<=46;j++){
      for(const dz of [-24,24])put(b+2*j,1.15,z+dz,.32,.18,.32,0x24221f)
    }
    for(const s of [-1,1]){
      for(let j=-4;j<=4;j++){
        put(b+j*20,5,z+27*s,2.6,10,2.6,0xa6ad99,0,0,0,box,armor)
        if(j<4)put(b+j*20+10,5,z+s*27,22,1.4,1.7,0x485248,0,0,j%2?.42:-.42)
      }
      put(b,10,z+27*s,163,1.7,2.7,0xbcbdac,0,0,0,box,armor)
      put(b,10.93,z+27*s,163,.36,3.7,0x444639)
      for(let j=-4;j<=4;j++){
        put(b+j*20,9.8,z+27*s,4,2.66,3.9,0x4c5047)
        for(const dx of [-1,1])put(b+j*20+dx,11.28,z+27*s,.62,.35,.68,0x303631)
      }
      for(const a of [-1,1])put(b+88*a,3,z+s*27,16,6,5,0x797668)
    }
    put(x,13,z,1,26,1,0x372e23)
    let prev=null
    for(let j=-1750;j<=1750;j+=54+extra()*22){
      if(Math.abs(j-b)<150||houses.some(h=>dist(h,{x:j,z:z-19})<23)){prev=null;continue}
      const zz=z+bend(j,{bridge:b,z})-17.5-extra()*4,lean=(extra()-.5)*.06
      const broken=extra()<.14
      power(put,j,zz,lean,broken,Math.round(j/51))
      if(prev&&!broken){
        for(const off of wireOffsets){
          let last=prev
          for(let k=1;k<=6;k++){
            const t=k/6,px=prev.x+(j-wireHeight*lean-prev.x)*t,pz=prev.z+(zz-prev.z)*t
            const py=(1-t)*prev.y+t*(altitude(j,zz)+wireHeight)-Math.sin(t*Math.PI)*1.3
            const mx=(last.x+px)*.5,mz=(last.z+pz)*.5+off,dx=px-last.x,dz=pz-last.z,dy=py-last.y
            put(mx,(last.y+py)*.5-altitude(mx,mz),mz,Math.hypot(dx,dy,dz),.043,.043,0x2f2921,0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)))
            last={x:px,z:pz,y:py}
          }
        }
      }
      prev=broken?null:{x:j-wireHeight*lean,z:zz,y:altitude(j,zz)+wireHeight}
    }
  }
  // Welded Czech hedgehogs along the approaches, with central gussets.
  const verge=random(931)
  for(const site of sites){
    for(const side of [-1,1]){
      for(const base of [site.bridge-134,site.bridge+136,-180]){
        for(let i=0;i<4;i++){
          const x=base+verge()*9,z=site.z+side*(28+i*17+verge()*3)
          if(Math.abs(x-river(z))<64||bays.some(b=>Math.abs(b.x-x)<12&&Math.abs(b.z-z)<18))continue
          const a=verge()*.88
          for(const [rot,tilt] of [[a,.79],[a,-.79],[a+1.57,.11]]){
            put(x,3.15,z,10.7,.85,.48,0x62554a,0,rot,tilt,box,armor)
            put(x,3.15,z,10.7,.34,1.21,0x796757,0,rot,tilt,box,armor)
          }
          put(x,3.15,z,1.95,2.16,1.4,0x4c4238,0,a,.4,box,armor)
          shadows.push([x,z,5.6,'#301600c9'])
        }
      }
      // A broken line of trees and tall grass separates the lanes and pasture.
      for(let i=0;i<46;i++){
        const x=-504+i*9,z=site.z+side*(105+9*Math.sin(i*.38)+verge()*5)
        if(i%11>7)continue
        if(verge()<.33)tree(x,z,16+verge()*22)
        for(let j=0;j<4;j++)tree(x+j*2,z+verge()*8,7+verge()*3.8)
      }
    }
  }
  const smallProps=[]
  for(const {geo,mat,items} of batch.values()){
    const m=new T.InstancedMesh(geo,mat,items.length)
    items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)})
    m.castShadow=true;m.receiveShadow=true;scene.add(m)
    if(items.every(([matrix])=>matrix.getMaxScaleOnAxis()<2.15))smallProps.push(m)
  }
  const clock=ground(scene,shadows,bays),grove=woods(scene,plants)
  return {clock,grove,village,grass:verges(scene,bays),
    details(k){for(const m of smallProps)m.visible=k>1.25},
    apply(art){
    leaves.mat.color.set(art.foliage)
    village.tint(art.walls);grove.tint(art.foliage)
    deck.color.set(art.wood)
    clock.material.color.set(art.ground)
    clock.material.normalScale.setScalar(art.relief)
  }}
}
