import {shoreGround,shoreGLSL} from './shore-ground.js'
import {plantShore} from './wetland.js'
import {riverbank} from './riverbank.js'
import {riverWater} from './river.js'
import {normandyBridges} from './bridges.js'
import {deepenShade} from './shade.js'
import {wear} from './patina.js'
import {terrainLight} from './terrain-light.js'
import {sunBearing,sunSlope} from './daylight.js'
import {power,span} from './utility.js'
import {abandoned,pullOffs} from './roadside.js'
import {yard,orientation,timberMaps,potShadows} from './farm.js'
import {winter,desert,front} from './theaters.js'
import {verges} from './verges.js'
import {sway} from './wind.js'
import {fallingLeaves} from './leaf-fall.js'
import * as T from 'three'
import grass from '../assets/grass.jpg'
import dirt from '../assets/dirt.jpg'
import normal from '../assets/normal.jpg'
import brick from '../assets/brick.jpg'
import mud from '../assets/mud.jpg'
import steelNormal from '../assets/metal-normal.jpg'
import {villageScene} from './village.js'
import {woods,plant,understory} from './grove.js'
import metal from '../assets/metal.jpg'
import {roads,roadBasins} from './road-surface.js'
import {fields,plantBocage} from './bocage-art.js'
import {W,H,bocage,cover,bend,altitude,forest,houses,river,sites,road,random,dist} from './world.js'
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
// Keep disturbance separate from the full-size landscape. Newly dug positions
// only require updating this low-resolution mask, once per batch of dig orders.
function groundWear(bays,plants){
  const c=canvas(W/3,H/3)
  c.scale(1/3,1/3);c.translate(W/2,H/2)
  c.fillStyle='#000';c.fillRect(-W/2,-H/2,W,H)
  // Red stores traffic. Green stores the charred ground at burnt trees.
  function scar(x,z,r,intensity,ash=false){
    const gradient=c.createRadialGradient(x,z,0,x,z,r)
    gradient.addColorStop(0,'rgba(255,'+(ash?255:0)+',0,'+intensity+')')
    gradient.addColorStop(1,'rgba(255,0,0,0)')
    c.fillStyle=gradient;c.fillRect(x-r,z-r,r*2,r*2)
  }
  const r=random(9371)
  for(const site of sites){
    for(let x=-W/2;x<W/2;x+=9){
      const z=site.z+bend(x,site)
      scar(x,z,24+r()*19,.16)
      if(Math.abs(x-site.bridge)<410)scar(x,z+r()*130-65,36+r()*62,.092)
    }
  }
  for(const t of plants)if(t.burn){
    const radius=Math.min(24,6+t.size*.64)
    scar(t.x,t.z,radius,.96,true)
    scar(t.x+radius*.38,t.z+radius*.23,radius*.81,.69,true)
  }
  // Blue gates extra contrast along the path of each plant's shadow.
  // Only the live shadow map supplies the silhouette, including after a fall.
  c.save()
  c.globalCompositeOperation='lighter'
  c.lineCap='round';c.strokeStyle='#0000ff'
  for(const t of plants){
    const length=t.dead==='log'?0:t.h/sunSlope
    c.lineWidth=Math.max(10,t.width*1.24)
    c.beginPath();c.moveTo(t.x,t.z)
    c.lineTo(t.x-length*sunBearing.x,t.z-length*sunBearing.z)
    c.stroke()
  }
  c.restore()
  const map=new T.CanvasTexture(c.canvas)
  let count=0
  function update(){
    if(count===bays.length)return
    while(count<bays.length){
      const b=bays[count++]
      for(let j=-14;j<=14;j+=4){
        scar(b.x,b.z+j,16+r()*6,.56)
        for(const side of [-1,1])scar(b.x+side*(8+r()*6),b.z+j,6+r()*8,.29)
      }
      // Narrow footpath leading back from one end of the trench.
      const end=r()<.5?1:-1
      for(let j=0;j<13;j++)scar(b.x-b.face*j*2,b.z+end*(14+j*.82)+r()*2,4+r()*4,.36)
    }
    map.needsUpdate=true
  }
  return {map,update}
}
function ground(scene,shadows,bays,plants){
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
  const tint=bocage?canvas(W,H):null
  if(tint){
    tint.translate(W/2,H/2)
    fields(c,tint)
  }else for(let i=0;i<97;i++){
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
  if(!bocage)for(const site of sites)for(const side of [-1,1]){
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
  if(bocage){
    for(let x=-1790;x<1800;x+=20)for(let z=-1190;z<1200;z+=20){
      if(cover({x,z}))stain(x,z,29,'#093600b3')
    }
  }else for(const f of forest)stain(f.x,f.z,f.r*1.38,'#093600fa')
  for(const b of houses){
    stain(b.x,b.z,53,'#ff8700')
    for(let j=0;j<24;j++)stain(b.x+(detail()-.5)*40,b.z+detail()*23,3+detail()*6,'#88520083')
    for(let j=0;j<14;j++)stain(b.x+detail()*5,b.z+12+j*2,3+detail()*4,'#e3a40086')
  }
  const vertical=f=>Array.from({length:601},(_,j)=>[f(j*4-1200),j*4-1200])
  const paths=[]
  if(!bocage){
    function path(points,width){
      // Scatter loose soil beyond the wheel paths. Preserve the random
      // sequence for the shell holes and vegetation that follow.
      for(const [x,z] of points)stain(x+rand()*26-13,z+rand()*26-13,3+rand()*9,'#be84007d')
      paths.push({kind:'earth',width,points:points.filter((_,j)=>j%3===0)})
    }
    for(const s of sites)path(Array.from({length:901},(_,j)=>[j*4-1800,s.z+bend(j*4-1800,s)+rand()*.35]),21)
    for(const a of [-1090,-450,540,1230])path(vertical(z=>a+58*Math.sin(z*.006)+rand()*.35),18)
  }
  const roadMap=roads(c,tint,paths)
  // Water-filled ruts and torn edges from heavy traffic.
  for(const site of sites)for(let n=0;n<(bocage?310:960);n++){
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
  if(!bocage){
    const points=vertical(river)
    for(const [w,col] of [[116,'#69770088'],[100,'#be9900'],[94,'#8ba340'],[90,'#1481cf'],[78,'#209aff'],[66,'#2076ff']])line(points,col,w)
    for(let j=0;j<22000;j++){
      const z=rand()*2400-1200,x=river(z)+(rand()-.5)*86
      c.fillStyle='#bfffff41';c.fillRect(x,z,rand()*2.7,.48)
    }
  }
  for(let i=0;i<130000;i++){
    c.fillStyle=rand()<.55?'#fcde0026':'#143b0025'
    c.fillRect(rand()*W-1800,rand()*H-1200,1+rand()*4,rand()*3)
  }
  // Use the actual crater positions for damage to nearby vegetation.
  const craters=[]
  for(const b of sites)for(let j=0;j<48;j++){
    const x=b.bridge+(j%2?1:-1)*(88+rand()*306),z=b.z+(rand()-.5)*255
    if(Math.abs(x-river(z))<67||road(x,z))continue
    const r=3+rand()*11
    craters.push({x,z,r})
    stain(x,z,r*1.72,'#b27500');stain(x,z,r,'#291800')
    for(let m=0;m<42;m++){
      const t=rand()*6.28,l=r*(rand()+.49)
      c.fillStyle='#37200086';c.fillRect(x+Math.cos(t)*l,z+Math.sin(t)*l,rand()*1.8,rand()*1.5)
    }
  }
  // Scalloped shell holes and exposed subsoil at the assembly areas.
  for(const {z,bridge} of sites){
    for(const sign of [-1,1]){
      for(let i=0;i<(bocage?8:24);i++){
        const x=bridge-196-detail()*225,pz=z+sign*(23+detail()*76)
        const r=3+detail()*8
        craters.push({x,z:pz,r})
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
    }
  }
  for(const p of bays)for(let j=-14;j<=14;j+=3){
    stain(p.x,p.z+j,19,'#ff950099')
    stain(p.x,p.z+j,11,'#6e2500')
  }
  understory(plants,bays)
  for(const t of plants)plant(t,bays,shadows,craters)
  for(const [x,z,r,color] of shadows)if(color)stain(x,z,r,color)
  // Soft broken cloud shadows across both fields and roads.
  for(let i=0;i<720;i++){
    const x=detail()*W-W/2,z=detail()*H-H/2
    if(Math.abs(x-river(z))>120)stain(x,z,40+detail()*135,'#00520042')
  }
  // Retain undistorted contact occlusion in alpha. Soil erosion offsets the
  // RGB sampling by several metres, which would detach shadows from props.
  c.globalCompositeOperation='destination-out'
  for(const [x,z,r,,strength] of shadows)if(strength)stain(x,z,r*.83,'rgba(0,0,0,'+strength+')')
  // The stone footing survives every damage stage. Fade outwards from
  // its actual rotated footprint independently of the moving sun shadow.
  for(const {x,z,w,h} of houses){
    c.save();c.translate(x,z);c.rotate(-orientation(x,z))
    for(const pad of [4,3,2,1,.5]){
      c.fillStyle='rgba(0,0,0,'+(.31-.061*pad)+')'
      c.beginPath()
      c.roundRect(-w*.51-pad,-h*.52-pad,w*1.02+2*pad,h*1.04+2*pad,pad)
      c.fill()
    }
    c.restore()
  }
  c.globalCompositeOperation='source-over'
  const map=new T.CanvasTexture(c.canvas)
  const mat=new T.MeshStandardMaterial({map,roughness:.91,normalMap:texture(normal,true),normalScale:new T.Vector2(.47,.47)})
  mat.normalMap.repeat.set(100,66.667)
  const g=texture(grass),d=texture(dirt),m=texture(mud)
  const travel=groundWear(bays,plants)
  const clock={value:0,updateWear:travel.update}
  const farmTint=tint?new T.CanvasTexture(tint.canvas):null
  mat.onBeforeCompile=s=>{
    deepenShade(s,'mix(.30,.71,canopy)',true)
    // Use the undeformed land normal, before the fine-grained soil normal map.
    const slope='varying float steepness, hollow;\n'
    s.vertexShader='attribute float basin;\n'+slope+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      steepness=length(normal.xy);
      hollow=basin;
    `)
    s.fragmentShader=slope+s.fragmentShader
    if(farmTint){
      s.uniforms.farmTint={value:farmTint}
      s.vertexShader='attribute vec4 bankProfile; varying vec4 shoreData;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshoreData=bankProfile;')
      s.fragmentShader='uniform sampler2D farmTint; varying vec4 shoreData;\n'+s.fragmentShader
    }
    Object.assign(s.uniforms,{roadTex:{value:roadMap},travelTex:{value:travel.map},wearTex:{value:wear},mudTex:{value:m},grassTex:{value:g},soilTex:{value:d},time:clock})
    s.fragmentShader='uniform sampler2D roadTex,travelTex,wearTex,grassTex,soilTex,mudTex;uniform float time;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 erosion=texture2D(mudTex,vMapUv*vec2(32.,21.)).rg;
      vec3 mask=texture2D(map,vMapUv+(erosion-.2)*vec2(.0019,.0027)).rgb;
      vec2 coord=vMapUv*vec2(100.,66.667);
      vec3 earth=texture2D(mudTex,coord*1.72).rgb;
      vec3 clay=texture2D(soilTex,coord*.81).rgb;
      vec3 grass=texture2D(grassTex,coord).rgb;
      float patches=texture2D(soilTex,coord*.25).g;
      vec3 meadow=texture2D(grassTex,coord*.18+vec2(.3,.5)).rgb;

      // Broad sweeps of dry pasture break into isolated tufts and torn sod.
      vec3 field=texture2D(wearTex,coord*.127).rgb;
      vec3 sod=texture2D(wearTex,coord*.639+field.rg*.13).rgb;
      vec3 grit=texture2D(wearTex,coord*2.43).rgb;
      vec3 wearMask=texture2D(travelTex,vMapUv+(sod.rg-.5)*vec2(.003,.0045)).rgb;
      float canopy=smoothstep(.03,.84,wearMask.b);
      float traffic=wearMask.r;
      float straw=smoothstep(.38,.64,field.r*.68+sod.r*.32+.29*(grit.g-.5)+traffic*.105);
      vec3 turf=mix(grass,meadow,.14)*mix(vec3(.76,.96,.67),vec3(1.26,.92,.53),straw);
      turf*=.62+.79*sod.g+.45*(grit.b-.5);
      float damage=.42*field.g+.38*sod.g+.2*grit.g+.28*(grit.b-.5)+.235*traffic;
      float torn=smoothstep(.54,.665,damage+.14*mask.r-.30*(grass.g-.15));
      float damp=smoothstep(.36,.67,sod.r*.58+field.r*.42+.38*(grit.r-.5));
      vec3 loam=earth*mix(vec3(.89,.75,.57),vec3(.39,.34,.31),damp);
      loam*=.64+.78*grit.b;
      float blend=smoothstep(.26,.91,mask.r+.43*(sod.g-.5)+.32*(grit.b-.5));
      vec3 base=mix(mix(turf,loam,torn),clay*1.08,blend)*pow(mask.g,1.8)*1.55;
      base=mix(base,earth*vec3(1.,.88,.75)*(.42+mask.g*.64),smoothstep(.41,.8,mask.r)*(1.-smoothstep(.28,.84,mask.g)));
      float wave=texture2D(soilTex,coord*vec2(.6,4.)+vec2(time*.018,0.)).g;
      float wet=smoothstep(.62,.92,mask.r)*(1.-smoothstep(.28,.51,mask.g));
      float variability=texture2D(mudTex,coord*.069).r;
      base=mix(base,earth*.53,smoothstep(.48,.67,variability+patches*.5)*.58);
      base=mix(base,vec3(.089,.115,.125)*(.55+wave*.64),wet*.8);
      base*=mix(vec3(.61,.79,.91),vec3(1.06,.99,.85),smoothstep(.07,.30,variability));
      base=mix(base,vec3(dot(base,vec3(.25,.62,.13))),.19);
      ${winter?`float frost=smoothstep(.23,.68,mask.g+.34*meadow.r-mask.r*.57);
        base=mix(base,vec3(.63,.71,.78)*(.61+.64*earth.r+.34*meadow.r),frost*.93);
        `:desert?`base=mix(base,vec3(.56,.39,.23)*(.54+earth.r+patches*.39),.65*mask.g+.19);`:front.id==='este'?`base*=vec3(.85,.79,.73);base=mix(base,earth*.41,.36);`:''}
      base=mix(base,loam*(.67+.36*mask.g),smoothstep(.65,.95,traffic+.39*(grit.g-.5))*(1.-blend*.85));
      ${bocage?`
        vec3 crop=texture2D(farmTint,vMapUv+(sod.rg-.5)*vec2(.0012,.0018)).rgb*2.;
        // Damp pastures hold less yellow light. Keep churned lanes and
        // exposed clay independent of the grass and crop response.
        vec3 pasture=base*pow(crop,vec3(1.13));
        float leafValue=dot(pasture,vec3(.22,.68,.1));
        pasture=mix(pasture,vec3(leafValue),.18);
        pasture*=mix(vec3(.94,.96,.91),vec3(.58,.66,.68),damp*.78+field.g*.22);
        base=mix(pasture,base,blend);
      `:''}
      // Small offsets break the lips of the ruts without losing their shape.
      float profile=texture2D(roadTex,vMapUv+((sod.rg-.5)*1.7+(grit.rg-.5)*.68)/vec2(3600.,2400.)).r;
      float bed=smoothstep(.012,.33,profile+.16*(grit.g-.5)+.15*(sod.g-.5))*min(1.,profile*12.);
      float depth=max(0.,1.5*profile-.5);
      float rut=smoothstep(.025,.91,depth*(1.+.67*(grit.b-.5)));
      float broken=smoothstep(.32,.71,.49*sod.r+.29*field.g+.22*grit.g+.16*(earth.g-.18));
      vec3 dirtColor=mix(clay*vec3(.82,.63,.45),earth*vec3(.66,.46,.31),.28+.58*broken);
      dirtColor*=.62+.77*grit.b+.5*(sod.g-.5);
      base=mix(base,base*vec3(.84,.66,.48)+dirtColor*.33,bed*${desert?'.53':'.84'});
      float pressure=rut*(.37+.23*broken)+.13*depth;
      base*=1.-bed*(.18*broken+pressure*${desert?'.68':'1.'});
      // Pool in sunken ground and deep grooves. Mix coarse wet patches
      // with torn, granular borders instead of stamping round puddles.
      float drainage=smoothstep(.065,.245,steepness);
      float level=.59*hollow+.32*depth+.24*broken+.52*(sod.r-.5)+.18*(grit.g-.5)-.34*drainage;
      float mud=bed*smoothstep(.22,.68,level+.11*depth+.09*(field.g-.5));
      float water=bed*smoothstep(.68,.96,bed)*smoothstep(.706,.76,level${desert?'-.21':''});
      float lip=smoothstep(.04,.24,depth)*(1.-smoothstep(.24,.52,depth));
      float clods=smoothstep(.31,.73,grit.b+.41*(sod.g-.5)+.38*(grit.r-.5));
      vec3 sludge=(earth*.49+clay*.13)*vec3(1.04,.67,.4)*(.41+.82*clods+.38*grit.g);
      sludge*=1.-.56*depth-.17*hollow;
      base=mix(base,sludge,mud*${desert?'.46':'.8'});
      base*=1.+lip*(clods-.46)*.83-.28*water;
      // Silty shallows, a reflection of the overcast sky, and small ripples.
      float sheen=smoothstep(.69,.91,level+.29*(sod.g-.5)+.13*(grit.r-.5));
      vec3 pool=mix(vec3(.052,.044,.029),vec3(.18,.217,.225),sheen);
      pool*=.83+.62*wave+.28*(field.g-.5);
      base=mix(base,pool,water*.96);
      // Loose soil breaks through on steep faces. Keep gravel roads clear.
      float chips=.48*(sod.r-.5)+.63*(field.g-.5)+.36*(grit.b-.5);
      float exposed=smoothstep(.21,.48,steepness+chips)*(1.-blend);
      vec3 scree=mix(clay,earth,.45)*(.14+1.52*grit.b+.76*(sod.g-.5));
      ${desert?`scree=mix(scree,vec3(.36,.21,.11)*(.38+1.28*grit.g),.64);`:''}
      base=mix(base,scree,exposed*${desert?'.77':winter?'.45':'.61'});
      float ash=smoothstep(.08,.73,wearMask.g*(.27+grit.r+sod.g));
      base=mix(base,vec3(.032,.028,.025)*(.25+grit.b+earth.r)+.095*smoothstep(.58,.74,sod.r),ash*.88);
      // Exposed gravel between the receding water and the meadow.
      vec3 shingle=mix(earth,clay,.43)*vec3(.69,.65,.59)*(.54+.83*grit.b);
      ${bocage?shoreGLSL:'base=mix(base,shingle,smoothstep(.04,.57,mask.b));'}
      diffuseColor.rgb*=base*max(.29,texture2D(map,vMapUv).a);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(${bocage?'shoreRoughness':'roughnessFactor'},.72-.16*depth,mud);
      roughnessFactor=mix(roughnessFactor,.22,water);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Rake light across the furrow walls and the clods pushed to either side.
      float height=bed*(.08*grit.g+.09*broken+.15*lip*(.46+clods))-.43*depth+mud*(.12*clods-.17);
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 rx=cross(dy,normal),ry=cross(normal,dx);
      normal=normalize(normal-(rx*dFdx(height)+ry*dFdy(height))/max(.0001,dot(dx,rx)));
      vec3 waterNormal=mat3(viewMatrix)*vec3(.043*(wave-.17),1.,.028*(sod.g-.5));
      normal=normalize(mix(normal,waterNormal,water*.98));
    `).replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      #if NUM_DIR_LIGHTS == 1
        // Hold partial shadows between overlapping sprays as the sun's
        // shadow map filters out the individual leaves at map scale.
        float penumbra=(1.-smoothstep(.14,1.,visibility))*smoothstep(0.,.32,visibility);
        reflectedLight.directDiffuse*=1.-.52*canopy*penumbra;
      #endif
    `)
  }
  const plane=new T.PlaneGeometry(W,H,600,400)
  const pos=plane.attributes.position
  for(let i=0;i<pos.count;i++)pos.setZ(i,altitude(pos.getX(i),-pos.getY(i)))
  roadBasins(plane)
  if(bocage)shoreGround(plane)
  plane.computeVertexNormals()
  const mesh=new T.Mesh(plane,mat)
  terrainLight(mesh)
  mesh.rotation.x=-Math.PI/2;mesh.receiveShadow=true;scene.add(mesh)
  clock.ground=plane
  clock.material=mat
  return clock
}
export function terrain(scene,bays){
  const batch=new Map(),dummy=new T.Object3D(),shadows=[]
  const box=new T.BoxGeometry()
  const basic=new T.MeshStandardMaterial({roughness:.94}),village=villageScene(scene),plants=[]
  const masonry=new T.MeshStandardMaterial({map:texture(brick)})
  const bridges=bocage?normandyBridges(masonry.map,texture(dirt)):null
  const girders=armor.clone()
  // Instance scale varies from a cap stone to a beam across the river.
  // Project in metres so mortar and corrosion keep a consistent size.
  for(const mat of [masonry,girders]){
    const iron=mat===girders
    mat.customProgramCacheKey=()=>iron?'river-iron':'field-stone'
    mat.onBeforeCompile=s=>{
      if(!iron)deepenShade(s,.64)
      s.uniforms.weather={value:wear}
      s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 faceSize=abs(normal.x)>.7?size.zy:abs(normal.y)>.7?size.xz:size.xy;
        vMapUv=uv*faceSize/10.+fract(instanceMatrix[3].xz*.137);
        ${iron?'vNormalMapUv=vMapUv;':''}
      `)
      s.fragmentShader='uniform sampler2D weather;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 corrosion=texture2D(weather,vMapUv*.62).rgb;
        float spots=smoothstep(.56,.67,corrosion.r*.73+corrosion.g*.27);
        diffuseColor.rgb*=.48+.95*corrosion.b;
        diffuseColor.rgb=mix(diffuseColor.rgb,${iron?'vec3(.125,.056,.027)':'vec3(.074,.076,.046)'}*corrosion.g,spots*.74);
      `)
    }
  }
  const deck=new T.MeshStandardMaterial({...timberMaps,roughness:.96})
  deck.customProgramCacheKey=()=> 'bridge-deck'
  deck.onBeforeCompile=s=>{
    s.uniforms.weather={value:wear}
    s.vertexShader='varying vec2 spanXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      spanXZ=position.xz*vec2(190.,55.);
      vMapUv=vNormalMapUv=vRoughnessMapUv=spanXZ/18.;
    `)
    s.fragmentShader='varying vec2 spanXZ; uniform sampler2D weather;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 grime=texture2D(weather,spanXZ*vec2(.031,.058)).rgb;
      float board=floor(spanXZ.x*.5);
      float plank=fract(sin(board*9.73)*313.6);
      float edge=abs(fract(spanXZ.x*.5)-.5);
      float split=smoothstep(.435,.49,edge)*(1.-smoothstep(.14,.57,fwidth(spanXZ.x)));
      float rut=abs(abs(spanXZ.y+.74*sin(spanXZ.x*.084))-6.2);
      float tracks=1.-smoothstep(.68,3.6,rut+grime.g*1.52);
      float verge=smoothstep(18.,26.,abs(spanXZ.y)+grime.r*3.);
      diffuseColor.rgb*=mix(vec3(.72,.75,.78),vec3(1.36,1.17,.95),plank);
      diffuseColor.rgb*=(.56+.91*grime.r)*(1.-.52*split-.36*verge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.106,.078,.051)*(.4+grime.b),tracks*smoothstep(.28,.62,grime.r)*.62);
    `)
  }
  const extra=random(797)
  const stone=new T.DodecahedronGeometry(.5)
  const rock=new T.MeshStandardMaterial({roughness:.98,bumpMap:wear,bumpScale:.16})
  rock.onBeforeCompile=s=>{
    deepenShade(s,.7)
    // Darken the lower facets where the rocks touch the bank or one another.
    s.vertexShader='varying float foot;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      foot=smoothstep(-.45,.18,position.y);
      vec3 rockP=(instanceMatrix*vec4(position,1.)).xyz;
      vBumpMapUv=rockP.xz*.37+rockP.y*vec2(.23,.32);
    `)
    s.fragmentShader='varying float foot;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 grit=texture2D(bumpMap,vBumpMapUv).rgb;
      diffuseColor.rgb*=mix(.35,1.,foot)*(.29+.57*grit.r+.64*grit.b);
    `)
  }
  function put(x,y,z,w,h,d,col,rx=0,ry=0,rz=0,geo=box,mat=basic){
    const key=[geo.id,mat.id,Math.floor(x/240),Math.floor(z/240)].join()
    if(!batch.has(key))batch.set(key,{geo,mat,items:[]})
    dummy.position.set(x,y+altitude(x,z),z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    batch.get(key).items.push([dummy.matrix.clone(),new T.Color(col)])
  }
  const cars=pullOffs(bays)
  for(const car of cars)abandoned(scene,shadows,car)
  const previousHomes=[],pots=[]
  for(const {x,z,w,h} of houses){
    let index=Math.floor(extra()*4)
    const neighbors=previousHomes.filter(b=>Math.abs(x-b.x)<153&&Math.abs(z-b.z)<60)
    for(let j=0;j<3&&neighbors.some(b=>b.index===index);j++)index=(index+1)%4
    previousHomes.push({x,z,index})

    shadows.push([x,z,w*.87,'#5c320070'])
    if(index===2){
      for(let j=0;j<38;j++){
        const size=.42+extra()**2*1.73,angle=orientation(x,z)
        const dx=(j%3?1:-1)*(w*.42+(extra()-.5)*12),dz=h*.53+extra()**2*9
        const px=x+Math.cos(angle)*dx+Math.sin(angle)*dz,pz=z+Math.cos(angle)*dz-Math.sin(angle)*dx
        const rot=extra()*6
        put(px,size*.12,pz,size*1.35,size*(.32+.19*Math.sin(rot)**2),size*.81,
          [0x877868,0x76665b,0x995e44,0xb09c81][j%4],.28*Math.cos(rot),rot,-.2,j%3?stone:box,masonry)
        shadows.push([px,pz,size*1.52,'#3b2200ab',.77])
      }
    }
    rand()
    yard(put,shadows,{x,z,w,h},previousHomes.length-1,pots)
  }
  const scrub=random(613)
  function tree(x,z,size,deciduous=false){
    if(desert&&rand()<.89)return
    if(bays.some(b=>Math.abs(b.x-x)<12&&Math.abs(b.z-z)<17)||road(x,z)||Math.abs(x+345)<65&&Math.abs(z-sites[Math.round(z/800+1)]?.z)<52||Math.abs(river(z)-x)<54||houses.some(h=>dist(h,{x,z})<30)||sites.some(b=>dist(b,{x,z})<73))return
    const pick=rand(),index=deciduous?(size<7?3:0):winter&&size>11&&pick<.86?1:size<11?(size<7?3:0):pick<.38?0:pick<.78?1:2
    const color=[0xd2d7bc,0xfaf5e6,0xe2dec7,0xfbe5c8,0xb1c2af][Math.floor(rand()*5)]
    const h=size*(index===1?1.52:1.13)
    const spin=(rand()-.5)*.32
    if(houses.some(h=>Math.abs(h.x-x)<22&&Math.abs(h.z-z)<31))return
    if(cars.some(p=>Math.abs(x-p.x)<9&&Math.abs(z-p.z)<6))return
    if(index!==3)plants.push({type:index,x,z,h:size<11?h*.6:h,size,color,spin})
    else{
      const tint=new T.Color(color).multiplyScalar(.62+scrub()*.44)
      if(desert||scrub()<.37)tint.multiply(new T.Color(1.46,.73,.48))
      plants.push({type:index,x,z,size,color:tint,width:size*(.95+scrub()*.52),
        h:h*(.61+scrub()*.57),spin:scrub()*6.28})
    }
  }
  if(bocage){
    const woodland=random(604)
    for(let i=0;i<28500;i++){
      const x=woodland()*W-W/2,z=woodland()*H-H/2
      if(cover({x,z}))tree(x,z,12+woodland()*24,woodland()<.74)
    }
  }else for(const f of forest)for(let j=0;j<f.r*f.r/141;j++){
    const a=rand()*6.28,r=Math.sqrt(rand())*f.r
    tree(f.x+Math.sin(a)*r,f.z+Math.cos(a)*r,12+rand()*23)
  }
  if(bocage)plantBocage(tree,put,shadows,bays)
  for(let i=0;i<(bocage?390:1650);i++)tree(rand()*W-1800,rand()*H-1200,6+rand()*22)
  const bank=riverbank(put,shadows),mirrored=[]
  const wetland=bocage?plantShore(bank,put,shadows,plants,bays):null
  if(!bocage)for(let i=0;i<1100;i++){
    const z=rand()*2400-1200,s=rand()<.5?1:-1,x=river(z)+s*(45+rand()*12)
    if(road(x,z)||Math.abs(z-sites[Math.round(z/800+1)]?.z)<36)continue
    const width=2+rand()*7
    bank.cluster(x,z,s,width,rand()*3.6,3+rand()*3,rand()*3)
    tree(x+s*14,z,rand()*14+4)
  }
  for(const b of houses){
    for(let j=0;j<6;j++)tree(b.x+extra()*46-23,b.z+(j<3?1:-1)*(24+extra()*7),5+extra()*11)
  }
  // Broken hedgerows along the fields and road verges.
  for(const b of sites){
    if(!bocage)for(let i=0;i<138;i++){
      const x=extra()*W-1800,z=b.z+(extra()>.5?1:-1)*(33+extra()*141)
      const angle=(scrub()-.5)*.72
      for(let j=0;j<16;j++){
        const offset=j*3+scrub()*2
        tree(x+offset*Math.cos(angle),z+offset*Math.sin(angle)+extra()*5,3+extra()*6)
      }
    }
    for(const side of [-1,1])for(const bend of [-1,1]){
      for(let j=-5;j<=5;j++){
        const x=b.bridge+side*(124+Math.abs(j)*1.4),z=b.z+bend*46+j*4
        for(let h=0;h<3;h++)put(x+extra()*.6,h*.93+.62,z+h%2*1.6,2.55,1.7,5.1,0xab9767,0,-side*Math.sign(j)*.32,0,stone,rock)
        shadows.push([x,z,4.2,null,.77])
      }
    }
  }
  // Broken stone walls, low vegetation and gravel along the road shoulders.
  for(const b of sites){
    for(let i=0;i<190;i++){
      const x=extra()*W-1800,side=extra()>.5?1:-1,z=b.z+(bocage?bend(x,b):0)+side*(13+extra()*15)
      if(Math.abs(x-b.bridge)<112||extra()<.75)continue
      for(let j=0;j<10;j++){
        const t=extra()*2.35+.5
        const px=x+extra()*18,pz=z+extra()*5
        if(bays.some(b=>Math.abs(b.x-px)<15&&Math.abs(b.z-pz)<17))continue
        plants.push({type:3,x:px,z:pz,size:t,width:t*1.62,h:t,color:0xb1a782,spin:scrub()*6.28})
      }
    }
    for(let i=0;i<(bocage?11:43);i++){
      const x=extra()*W-1800,z=b.z+(extra()<.5?-1:1)*(65+extra()*73)
      if(Math.abs(x-b.bridge)<180||road(x,z))continue
      const rubble=random(Math.floor(x*347+z*3))
      for(let j=0;j<8;j++){
        const px=x+j*5.4
        if(extra()<=.22||road(px,z))continue
        const h=1.8+extra()*.86,pz=z+Math.sin(.7*j)*.38
        put(px,h*.5-.12,pz,5.5,h,1.22,0x948d79,0,0,.02,box,masonry)
        shadows.push([px,pz,4.1,'#291908a0',.55])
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
  for(const site of sites){
    const {x,z,bridge:b}=site
    if(bridges)mirrored.push(bridges.build(scene,site,shadows,bank))
    else{
      put(b,.4,z,191,.8,56,0x746c61,0,0,0,box,masonry)
      put(b,.9,z,190,.23,55,0xffefce,0,0,0,box,deck)
      for(let j=-46;j<=46;j++){
        for(const dz of [-24,24])put(b+2*j,1.15,z+dz,.32,.18,.32,0x24221f)
      }
      for(const s of [-1,1]){
        for(let j=-4;j<=4;j++){
          put(b+j*20,5,z+27*s,2.6,10,2.6,0xa6ad99,0,0,0,box,girders)
          if(j<4)put(b+j*20+10,5,z+s*27,22,1.4,1.7,0x869180,0,0,j%2?.42:-.42,box,girders)
        }
        put(b,10,z+27*s,163,1.7,2.7,0xbcbdac,0,0,0,box,girders)
        put(b,10.93,z+27*s,163,.36,3.7,0x94947f,0,0,0,box,girders)
        for(let j=-4;j<=4;j++){
          put(b+j*20,9.8,z+27*s,4,2.66,3.9,0x4c5047)
          for(const dx of [-1,1])put(b+j*20+dx,11.28,z+27*s,.62,.35,.68,0x303631)
        }
        for(const a of [-1,1])put(b+88*a,3,z+s*27,16,6,5,0xbab19c,0,0,0,box,masonry)
      }
    }
    put(x,13,z,1,26,1,0x241b15)
    let prev=null
    for(let j=-1750;j<=1750;j+=54+extra()*22){
      if(Math.abs(j-b)<150||houses.some(h=>dist(h,{x:j,z:z+(bocage?bend(j,{bridge:b,z}):0)-19})<23)){prev=null;continue}
      const zz=z+bend(j,{bridge:b,z})-17.5-extra()*4,lean=(extra()-.5)*.06
      const broken=extra()<.14
      const nearby=cars.find(p=>Math.abs(p.x-j)<9&&Math.abs(p.z-zz)<7)
      const x=nearby?j+(j<nearby.x?-11:11):j
      if(bocage&&bocage.edge(x,zz)<1)continue
      const current=power(put,shadows,x,zz,lean,broken,Math.round(j/51))
      if(prev)span(put,prev,current)
      prev=current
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
      if(!bocage)for(let i=0;i<46;i++){
        const x=-504+i*9,z=site.z+side*(105+9*Math.sin(i*.38)+verge()*5)
        if(i%11>7)continue
        if(verge()<.33)tree(x,z,16+verge()*22)
        for(let j=0;j<4;j++)tree(x+j*2,z+verge()*8,7+verge()*3.8)
      }
    }
  }
  const smallProps=[]
  const contacts=potShadows(pots)
  scene.add(contacts);smallProps.push(contacts)
  for(const {geo,mat,items} of batch.values()){
    const m=new T.InstancedMesh(geo,mat,items.length)
    if(mat.userData.wind)sway(m,mat.userData.wind)
    items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)})
    m.castShadow=true;m.receiveShadow=true;scene.add(m)
    if(mat===bank.material||mat===deck||mat===girders||wetland?.includes(mat))mirrored.push(m)
    if(items.every(([matrix])=>matrix.getMaxScaleOnAxis()<2.15))smallProps.push(m)
  }
  const clock=ground(scene,shadows,bays,plants)
  const start=scene.children.length,grove=woods(scene,plants)
  const water=riverWater(scene,clock,bank,mirrored,scene.children.slice(start))
  const leaves=fallingLeaves(scene,grove.crowns)
  const grass=verges(scene,bays,plants)
  return {clock,grove,village,grass,water,leaves,
    details(k){
      if(bridges)bridges.time.value=clock.value
      clock.updateWear()
      grass.clearTrenches()
      for(const m of smallProps)m.visible=k>1.25
    },
    apply(art){
    village.tint(art.walls);grove.tint(art.foliage)
    bridges?.tint(art.wood)
    deck.color.set(art.wood)
    clock.material.color.set(art.ground)
    clock.material.normalScale.setScalar(art.relief)
  }}
}
