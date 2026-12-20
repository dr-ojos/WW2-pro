import {trenchX,lineFor} from './trench-line.js'
import {streetFallout} from './fallen-masonry.js'
import {burntTrees} from './street-collapse.js'
import {burntStreets} from './burnt-streets.js'
import {obstacles} from './overrun.js'
import {streetScars,streetFurniture,scarGLSL} from './street-wear.js'
import {brokenStone} from './masonry.js'
import {apronMap,courtyards} from './courtyards.js'
import {streets,shore,railways,worldPoint,wallDistance} from './stalingrad-map.js'
import {riverbank} from './riverbank.js'
import {riverWater} from './river.js'
import {deepenShade} from './shade.js'
import {wear} from './patina.js'
import {terrainLight} from './terrain-light.js'
import {sunBearing,sunSlope} from './daylight.js'
import {avenues,pavingMap,pavingGLSL} from './urban-ground.js'
import {verges} from './verges.js'
import {sway} from './wind.js'
import {fallingLeaves} from './leaf-fall.js'
import * as T from 'three'
import grass from '../assets/grass.jpg'
import dirt from '../assets/dirt.jpg'
import normal from '../assets/normal.jpg'
import {winter,desert} from './theaters.js'
import mud from '../assets/mud.jpg'
import steelNormal from '../assets/metal-normal.jpg'
import {cityScene} from './stalingrad-art.js'
import {woods,plant,understory} from './grove.js'
import metal from '../assets/metal.jpg'
import {roads,roadBasins} from './road-surface.js'
import {W,H,bend,altitude,forest,houses,river,sites,road,random,dist,craters} from './world.js'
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
      if(Math.abs(x-site.x)<410)scar(x,z+r()*130-65,36+r()*62,.092)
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
      const line=lineFor(b)
      for(let j=-16;j<=16;j+=4){
        const z=b.z+j,x=trenchX(b,z)
        if(line&&(z<line.start||z>line.stop))continue
        scar(x,z,16+r()*6,.56)
        for(const side of [-1,1])scar(x+side*(8+r()*6),z,6+r()*8,.29)
      }
      // A footpath leads away from an entrance, never through a join.
      if(!line)continue
      const end=line.members[0]===b?-1:1
      if(end===1&&line.members.at(-1)!==b)continue
      const entry=end===1?line.stop:line.start
      for(let j=0;j<13;j++)scar(b.x-b.face*j*2,entry+end*j*.82+r()*2,4+r()*4,.36)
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
  const detail=random(88572)
  for(const f of forest)stain(f.x,f.z,f.r*1.38,'#093600fa')
  for(const b of houses){
    stain(b.x,b.z,53,'#ff8700')
    for(let j=0;j<24;j++)stain(b.x+(detail()-.5)*40,b.z+detail()*23,3+detail()*6,'#88520083')
    for(let j=0;j<14;j++)stain(b.x+detail()*5,b.z+12+j*2,3+detail()*4,'#e3a40086')
  }
  const roadMap=roads(c,null,streets),urbanMap=pavingMap(),apron=apronMap(),scars=streetScars()
  for(const points of railways)line(points,'#805300',14)
  // Water-filled ruts and torn edges from heavy traffic.
  for(const site of sites)for(let n=0;n<960;n++){
    const x=detail()*W-1800,z=site.z+bend(x,site)+(detail()-.5)*29
    if(Math.abs(x-site.x)<100)continue
    const q=detail()*3
    stain(x,z,1+q*1.4,'#56380099')
    if(q>2.2){
      c.save();c.translate(x,z);c.rotate(.18*Math.sin(x*.038))
      c.fillStyle='#e85e00ce';c.beginPath();c.ellipse(0,0,q*(1+detail()),q*.58,0,0,6.29);c.fill()
      c.restore()
    }
  }
  line(Array.from({length:601},(_,j)=>[shore(j*4-1200),j*4-1200]),'#988eae',34)
  for(let i=0;i<130000;i++){
    c.fillStyle=rand()<.55?'#fcde0026':'#143b0025'
    c.fillRect(rand()*W-1800,rand()*H-1200,1+rand()*4,rand()*3)
  }
  for(const {x,z,r} of craters){
    stain(x,z,r*1.6,'#c27400')
    stain(x,z,r*1.18,'#ffba00')
    stain(x,z,r,'#210c00')
    stain(x,z,r*.75,'#110600')
    for(let m=0;m<58;m++){
      const t=rand()*6.28,l=r*(.62+rand()*.87)
      c.fillStyle=rand()<.63?'#351800b0':'#fedd0080'
      c.fillRect(x+Math.cos(t)*l,z+Math.sin(t)*l,rand()*2.3,rand()*2.1)
    }
  }
  for(const p of bays)for(let j=-14;j<=14;j+=3){
    stain(p.x,p.z+j,19,'#ff950099')
    stain(p.x,p.z+j,11,'#6e2500')
  }
  understory(plants,bays)
  for(const t of burntTrees){
    if(bays.some(b=>Math.abs(t.x-b.x)<12&&Math.abs(t.z-b.z)<17))continue
    if(!plants.some(p=>p.type!==3&&Math.hypot(p.x-t.x,p.z-t.z)<8))plants.push({...t})
  }
  for(const t of plants){
    if(!t.burn&&burntTrees.some(p=>Math.abs(p.x-t.x)<14&&Math.abs(p.z-t.z)<14))t.burn=true
    plant(t,bays,shadows,craters)
  }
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
  for(const {x,z,w,h,angle} of houses){
    c.save();c.translate(x,z);c.rotate(angle)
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
    Object.assign(s.uniforms,{scarTex:{value:scars},apronTex:{value:apron},urbanMap:{value:urbanMap},roadTex:{value:roadMap},travelTex:{value:travel.map},wearTex:{value:wear},mudTex:{value:m},grassTex:{value:g},soilTex:{value:d},time:clock})
    s.fragmentShader='uniform sampler2D scarTex,apronTex,urbanMap,roadTex,travelTex,wearTex,grassTex,soilTex,mudTex;uniform float time;\n'+s.fragmentShader.replace('#include <map_fragment>',`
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
      // Dust, brick powder and ash collect in the bombed blocks.
      float ashGrey=dot(base,vec3(.26,.62,.12));
      base=mix(ashGrey*vec3(1.08,.96,.86),earth*vec3(.77,.75,.72),.23);
      base*=.46+1.15*sod.r+.52*(grit.b-.45);
      base*=.31+.78*smoothstep(.015,.26,mask.g+.09*(grit.r-.5));
      base*=mix(vec3(.73,.76,.8),vec3(1.15,1.,.88),smoothstep(.29,.71,field.g));
      base=mix(base,loam*(.67+.36*mask.g),smoothstep(.65,.95,traffic+.39*(grit.g-.5))*(1.-blend*.85));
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
      float mud=bed*smoothstep(.16,.63,level+.14*depth+.19*(field.g-.5));
      float fill=level${desert?'-.21':''};
      float water=smoothstep(.68,.96,bed)*smoothstep(.676,.736,fill);
      float lip=smoothstep(.04,.24,depth)*(1.-smoothstep(.24,.52,depth));
      float clods=smoothstep(.31,.73,grit.b+.41*(sod.g-.5)+.38*(grit.r-.5));
      vec3 sludge=(earth*.48+clay*.1)*vec3(1.06,.61,.33)*(.46+.71*clods+.38*grit.g);
      sludge*=1.-.56*depth-.17*hollow;
      base=mix(base,sludge,mud*${desert?'.46':'.8'});
      base*=1.+lip*(clods-.46)*.83-.28*water;
      // Silty shallows, a reflection of the overcast sky, and small ripples.
      float sheen=smoothstep(.67,.93,fill+.37*(sod.g-.5)+.42*(field.r-.5));
      vec3 pool=mix(vec3(.055,.044,.031),vec3(.155,.184,.176),sheen);
      float ripple=smoothstep(.2,.39,wave+.15*(sod.g-.5));
      pool*=.73+.46*ripple+.48*(field.g-.5);
      pool+=vec3(.046,.049,.053)*sheen*ripple*ripple;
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
      base=mix(base,shingle,smoothstep(.04,.57,mask.b));
      ${pavingGLSL}
      ${scarGLSL}
      diffuseColor.rgb*=base*max(.29,texture2D(map,vMapUv).a);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.72-.16*depth,mud);
      roughnessFactor=mix(roughnessFactor,.22,max(water,pools));
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Rake light across the furrow walls and the clods pushed to either side.
      float height=-.14*stain-.09*joint*apron.g*(1.-intact)-.06*seam*fade*intact*(1.-pavement.r)+bed*(.07*grit.g+.09*broken+.12*lip*(.6+clods))-.43*depth+mud*(.07*clods-.17);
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
  plane.computeVertexNormals()
  const mesh=new T.Mesh(plane,mat)
  terrainLight(mesh)
  // Keep tracks and boots that sink into the ground out of the green mask.
  mesh.renderOrder=4
  mat.stencilWrite=true;mat.stencilRef=255;mat.stencilZPass=T.ReplaceStencilOp
  mesh.rotation.x=-Math.PI/2;mesh.receiveShadow=true;scene.add(mesh)
  clock.ground=plane
  clock.material=mat
  return clock
}
export function terrain(scene,bays,game){
  const batch=new Map(),dummy=new T.Object3D(),shadows=[]
  const box=new T.BoxGeometry()
  const basic=new T.MeshStandardMaterial({roughness:.94}),plants=[]
  const ties=new T.MeshStandardMaterial({roughness:.9})
  const stone=brokenStone(3.67)
  // Rubble needs relief and contact darkening even inside a building's shadow.
  const chips=new T.MeshStandardMaterial({roughness:1,bumpMap:wear,bumpScale:.18})
  chips.onBeforeCompile=s=>{
    deepenShade(s,.61)
    s.vertexShader='varying float foot;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      foot=smoothstep(-.45,.33,position.y);
      vec3 rubbleP=(instanceMatrix*vec4(position,1.)).xyz;
      vBumpMapUv=rubbleP.xz*.32+rubbleP.y*vec2(.27,.23);
    `)
    s.fragmentShader='varying float foot;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 grain=texture2D(bumpMap,vBumpMapUv).rgb;
      diffuseColor.rgb*=(.32+.68*foot)*(.14+.81*grain.r+.73*grain.b);
    `)
  }
  const extra=random(797)
  const props=obstacles(({x,z,kind})=>game.effects.push({x,z,type:'dust',crushed:kind,life:.92,total:.92}))
  put.prop=props.prop
  put.cable=props.cable
  game.crushStep=props.step
  function put(x,y,z,w,h,d,col,rx=0,ry=0,rz=0,geo=box,mat=basic){
    const key=[geo.id,mat.id,Math.floor(x/240),Math.floor(z/240)].join()
    if(!batch.has(key))batch.set(key,{geo,mat,items:[]})
    dummy.position.set(x,y+altitude(x,z),z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    const slot=props.parts?{}:null
    if(slot)props.parts.push(slot)
    batch.get(key).items.push([dummy.matrix.clone(),new T.Color(col),slot])
  }
  avenues(put,shadows,ties,box,plants,stone)
  courtyards(put,shadows,plants,box,stone)
  streetFurniture(put,shadows,box,stone,plants,chips)
  burntStreets(put,shadows,box,stone,chips)
  const fallout=streetFallout(scene,put,shadows,box,stone,chips)
  const village=cityScene(scene,game,fallout)
  // Broken landing stages. End the walkable street at the bank.
  for(const z of [-816,-74,48,870]){
    const bankX=shore(z)
    for(let j=-8;j<25;j++){
      const x=bankX+j*2
      if(j<13||extra()>.31)
        put(x,2.6-altitude(x,z),z,1.92,.52,18+extra(),0x736152,.02,extra()*.05,0,box,ties)
      if(j%4===0)for(const s of [-1,1]){
        put(x,1.54-altitude(x,z+s*8),z+s*8,1.1,5+extra(),1.14,0x433529,.05)
        put(x,2.11-altitude(x,z+s*6),z+s*6,8,.65,.78,0x423329)
      }
    }
    for(let j=0;j<17;j++){
      const x=bankX-25-extra()*38,pz=z+16+extra()*12
      put(x,1.7,pz,4,3.4,3.6,0x785d41,0,extra()*.4)
      for(const s of [-1,1])put(x+s,1.7,pz,.24,3.53,3.74,0x443c33)
    }
  }
  for(const {x,z,r} of craters){
    for(let i=0;i<18;i++){
      const a=i*2.4,d=r*(.79+extra()*.55),size=.25+extra()**2*1.8
      put(x+d*Math.cos(a),.05,z+d*Math.sin(a),size*1.3,size*.72,size,0x60554c,extra(),a,0,stone,chips)
    }
    shadows.push([x,z,r*1.04,null,.86])
  }
  // Fragments spill across the foot of the walls and into the cover strip.
  for(const b of houses){
    if(!b.stage)continue
    // Small secondary heaps along side walls and courtyard entrances.
    for(let j=0;j<b.stage*2;j++){
      const {x,z}=worldPoint(b,(j%2?1:-1)*(.25+extra()*.25)*b.w,(j%3?1:-1)*(b.h/2+3))
      shadows.push([x,z,25,'#491d00a1',.89])
      for(let i=0;i<24;i++){
        const f=extra(),angle=extra()*6.28,size=(.61+1.74*extra())*(1.12-.77*f)
        const px=x+16*f*Math.cos(angle),pz=z+11*f*Math.sin(angle)
        const beam=i%21===0
        put(px,(1-f)*1.34,pz,beam?8:size*1.48,beam?.39:size*.59,beam?.57:size,
          beam?0x3b302b:[0x965636,0x60534a,0x847568,0x574941,0x988a79][i%5],
          extra()-.5,angle,extra()-.5,beam?box:stone,chips)
      }
    }
    for(let i=0;i<60;i++){
      const s=extra()<.5?-1:1,side=extra()<.3,off=extra()**2*15
      const {x,z}=worldPoint(b,side?s*(b.w/2+off):(extra()-.5)*b.w,side?(extra()-.5)*b.h:s*(b.h/2+off))
      const size=.29+extra()**2*1.95
      put(x,.09,z,size*1.3,size*.69,size,[0x726960,0x864932,0x918477,0x514c45][i%4],
        extra(),extra()*6,.3,stone,chips)
      if(size>1.3)shadows.push([x,z,2.6,'#4c290076',.74])
    }
  }
  const scrub=random(613)
  function tree(x,z,size,deciduous=false){
    if(x>shore(z)-15)return
    if(bays.some(b=>Math.abs(b.x-x)<12&&Math.abs(b.z-z)<17)||road(x,z)||Math.abs(x+345)<65&&Math.abs(z-sites[Math.round(z/800+1)]?.z)<52||Math.abs(river(z)-x)<54||houses.some(h=>dist(h,{x,z})<30)||sites.some(b=>dist(b,{x,z})<73))return
    const pick=rand(),index=deciduous?(size<7?3:0):winter&&size>11&&pick<.86?1:size<11?(size<7?3:0):pick<.38?0:pick<.78?1:2
    const color=[0xd2d7bc,0xfaf5e6,0xe2dec7,0xfbe5c8,0xb1c2af][Math.floor(rand()*5)]
    const h=size*(index===1?1.52:1.13)
    const spin=(rand()-.5)*.32
    if(houses.some(h=>wallDistance(h,x,z)<7))return
    if(index!==3)plants.push({type:index,x,z,h:size<11?h*.6:h,size,color,spin})
    else{
      const tint=new T.Color(color).multiplyScalar(.62+scrub()*.44)
      if(desert||scrub()<.37)tint.multiply(new T.Color(1.46,.73,.48))
      plants.push({type:index,x,z,size,color:tint,width:size*(.95+scrub()*.52),
        h:h*(.61+scrub()*.57),spin:scrub()*6.28})
    }
  }
  for(const f of forest)for(let j=0;j<f.r*f.r/141;j++){
    const a=rand()*6.28,r=Math.sqrt(rand())*f.r
    tree(f.x+Math.sin(a)*r,f.z+Math.cos(a)*r,12+rand()*23)
  }
  for(let i=0;i<380;i++)tree(rand()*W-1800,rand()*H-1200,6+rand()*22)
  const bank=riverbank(put,shadows),mirrored=[]
  for(let i=0;i<675;i++){
    const z=rand()*2400-1200
    bank.cluster(shore(z)-(1+rand()*7),z,-1,2+rand()*7,rand()*3.6,3+rand()*3,rand()*3)
  }
  for(const {x,z} of sites)put(x,13,z,1,26,1,0x241b15)
  const smallProps=[]
  for(const {geo,mat,items} of batch.values()){
    const m=new T.InstancedMesh(geo,mat,items.length)
    if(mat.userData.wind)sway(m,mat.userData.wind)
    items.forEach(([matrix,color,slot],i)=>{
      m.setMatrixAt(i,matrix);m.setColorAt(i,color)
      if(slot){slot.mesh=m;slot.i=i}
    })
    if(items.some(item=>item[2])){
      m.computeBoundingSphere()
      m.boundingSphere.radius+=32
    }
    m.castShadow=true;m.receiveShadow=true;scene.add(m)
    if(mat===bank.material)mirrored.push(m)
    if(items.every(([matrix])=>matrix.getMaxScaleOnAxis()<2.15))smallProps.push(m)
  }
  const clock=ground(scene,shadows,bays,plants)
  const start=scene.children.length,grove=woods(scene,plants)
  for(const t of plants)if(t.size<19&&t.dead!=='log'){
    const p=props.prop(t.shrub?'brush':'tree',t.x,t.z,1,1,0)
    p.tree=(time,direction)=>t.down===undefined&&grove.fell(t,time,direction)
  }
  const water=riverWater(scene,clock,bank,mirrored,scene.children.slice(start))
  const leaves=fallingLeaves(scene,grove.crowns)
  const grass=verges(scene,bays,plants)
  return {clock,grove,village,grass,water,leaves,props,
    details(k){
      clock.updateWear()
      grass.clearTrenches()
      for(const m of smallProps)m.visible=k>1.25
    },
    apply(art){
    village.tint(art.walls);grove.tint(art.foliage)
    ties.color.set(art.wood)
    clock.material.color.set(art.ground)
    clock.material.normalScale.setScalar(art.relief)
  }}
}
