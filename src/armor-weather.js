import {deepenShade} from './shade.js'
import * as T from 'three'
import {surface} from '../vendor/muster/core/materials/surface.ts'
import {wear} from './patina.js'
import {random} from './world.js'
import {desert,winter} from './theaters.js'

// Each part has its own density field in metres. Samples just outside a
// surface capture shadows from nearby fittings, even under the track guards.
// Build once per template. The turret field rotates with the turret.
const resolution=32
function density(group){
  const box=new T.Box3()
  for(const {geometry} of group.children)box.union(geometry.boundingBox)
  box.expandByScalar(.45)
  const size=box.getSize(new T.Vector3()).multiplyScalar(resolution)
  const [w,h,d]=size.toArray().map(n=>Math.ceil(n/8)*8)
  const data=new Uint8Array(w*h*d)
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),p=a.clone(),q=a.clone()
  for(const {geometry:g,material} of group.children){
    if(material.transparent)continue
    const pos=g.attributes.position,idx=g.index.array
    for(let i=0;i<idx.length;i+=3){
      a.fromBufferAttribute(pos,idx[i]).sub(box.min).multiplyScalar(resolution)
      b.fromBufferAttribute(pos,idx[i+1]).sub(box.min).multiplyScalar(resolution)
      c.fromBufferAttribute(pos,idx[i+2]).sub(box.min).multiplyScalar(resolution)
      // Sweep across the triangle in rows no farther than one voxel apart.
      const rows=Math.max(1,Math.ceil(Math.max(a.distanceTo(c),b.distanceTo(c))))
      for(let y=0;y<=rows;y++){
        p.lerpVectors(a,c,y/rows);q.lerpVectors(b,c,y/rows)
        const n=Math.max(1,Math.ceil(p.distanceTo(q)))
        q.sub(p).multiplyScalar(1/n)
        for(let x=0;x<=n;x++){
          data[(p.x|0)+w*((p.y|0)+h*(p.z|0))]=255
          p.add(q)
        }
      }
    }
  }
  const field=new T.Data3DTexture(data,w,h,d)
  field.format=T.RedFormat
  field.generateMipmaps=true
  field.minFilter=T.LinearMipmapLinearFilter;field.magFilter=T.LinearFilter
  field.needsUpdate=true
  return {field,origin:box.min,scale:new T.Vector3(resolution/w,resolution/h,resolution/d)}
}

// Project the actual running gear, including the slope at each end. The
// lowest links cast a tight dark shadow inside the softer hull shadow.
function footprint({field,origin}){
  const {data,width:w,height:h,depth:d}=field.image
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=d
  const ctx=canvas.getContext('2d')
  const mask=ctx.createImageData(w,d)
  for(const [height,blur,opacity] of [[1.36,.245,.68],[.46,.103,.67],[.105,.035,.95]]){
    for(let z=0;z<d;z++)for(let x=0;x<w;x++){
      let alpha=0
      for(let y=0;y<Math.min(h,(height-origin.y)*resolution);y++){
        if(data[x+w*(y+h*z)]){alpha=255;break}
      }
      mask.data[(z*w+x)*4+3]=alpha
    }
    const layer=document.createElement('canvas')
    layer.width=w;layer.height=d
    layer.getContext('2d').putImageData(mask,0,0)
    ctx.filter='blur('+blur*resolution+'px)'
    ctx.globalAlpha=opacity
    ctx.drawImage(layer,0,0)
  }
  ctx.filter='none'
  ctx.clearRect(0,0,w,1);ctx.clearRect(0,d-1,w,1)
  ctx.clearRect(0,0,1,d);ctx.clearRect(w-1,0,1,d)
  const geometry=new T.PlaneGeometry(w/resolution,d/resolution)
  geometry.rotateX(-Math.PI/2)
  geometry.translate(origin.x+w/(2*resolution),0,origin.z+d/(2*resolution))
  const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const mesh=new T.Mesh(geometry,material)
  mesh.name='track-shadow'
  return mesh
}

// Short groups of parallel scrapes, with the deeper gouges inside them.
// Mipmaps thin them out at tactical zoom.
function scratchMap(){
  const rng=random(4289),canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  for(let i=0;i<160;i++){
    const x=rng()*1024,y=rng()*1024,a=(rng()-.5)*(i%4?.85:4)
    const length=8+Math.pow(rng(),3)*101
    for(let n=0;n<3;n++){
      const offset=rng()*14,dist=length*(.35+rng()*.65)
      ctx.lineWidth=.7+rng()*2.8
      ctx.strokeStyle='rgba(255,255,255,'+(.45+rng()*.55)+')'
      ctx.beginPath()
      ctx.moveTo(x,y+offset)
      ctx.lineTo(x+dist*Math.cos(a),y+offset+dist*Math.sin(a)+rng()*3)
      ctx.stroke()
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}
const scratches=scratchMap()

const declarations=`
uniform highp sampler3D tankField;
uniform sampler2D tankGrain, tankScratches;
uniform vec3 fieldMin, fieldScale, earth;
uniform float partHeight, patinaSeed, muzzleZ, muzzleX;
varying vec4 gearRest;
`
const weather=`
  vec3 pt=vSrfPos;
  float height=pt.y+partHeight;
  vec3 cell=(pt-fieldMin)*fieldScale;
  vec3 outStep=srfN*fieldScale;
  float closeAO=textureLod(tankField,cell+outStep*.093,2.).r;
  float broadAO=textureLod(tankField,cell+outStep*.18,3.).r;
  float occlusion=smoothstep(.038,.48,closeAO*.75+broadAO*.84);
  float recess=max(occlusion,.64*vSrfEdge.y);
  float facing=max(0.,srfN.y);
  float lower=1.-smoothstep(.12,1.26,height);

  // Project in part space so streaks stay attached when traversing or aiming.
  vec3 an=abs(srfN);
  vec2 panel=an.y>max(an.x,an.z)?pt.xz:(an.x>an.z?pt.zy:pt.xy);
  panel+=vec2(.41,.29)*patinaSeed;
  vec4 grain=texture2D(tankGrain,panel*.61);
  vec4 flecks=texture2D(tankGrain,panel*1.87+.37);
  vec4 runs=texture2D(tankGrain,panel*vec2(2.6,.19));
  float drag=smoothstep(.5,.756,runs.g*.66+grain.r*.34)*(1.-an.y);
  float scuff=texture2D(tankScratches,panel*.48).a;
  float edge=clamp(vSrfEdge.x,0.,1.);
  float speck=grain.g*.38+flecks.b*.39+flecks.g*.23;
  float chip=speck+edge*.061+scuff*.57+.018;
  float srfWear=0.;
  float dust=uSrfDust;
  float srfDustMask=0.;
  float pitting=0.;
  #ifdef TANK_PAINT
    // Oxidised primer around bare nicks, faded paint on horizontal plates.
    // A corner attribute alone can cover a whole quad. Check for a drop
    // in density along its tangent plane to isolate exposed rims.
    vec3 tangent=normalize(cross(srfN,an.y>.8?vec3(1,0,0):vec3(0,1,0)));
    vec3 du=tangent*.04*fieldScale;
    vec3 dv=cross(srfN,tangent)*.04*fieldScale;
    float across=min(min(textureLod(tankField,cell+du,1.).r,textureLod(tankField,cell-du,1.).r),
                     min(textureLod(tankField,cell+dv,1.).r,textureLod(tankField,cell-dv,1.).r));
    float rim=(1.-smoothstep(.04,.24,across))*(1.-recess);
    float strength=uSrfWear;
    chip+=rim*.16+smoothstep(.53,.73,grain.r)*.087;
    diffuseColor.rgb*=1.+rim*.35;
    float peel=smoothstep(.631,.702,chip)*strength;
    srfWear=smoothstep(.69,.772,chip)*strength;
    diffuseColor.rgb*=1.+strength*((grain.r-.5)*1.78+(grain.b-.5)*.95-drag*.84+facing*.14);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.082,.034,.014),peel);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.352,.292),srfWear);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.117,.044,.016),strength*drag*.48);
    pitting=peel*.68+drag*.29;
  #elif defined(MOUNT_STEEL)
    srfWear=uSrfWear*edge*(.18+.64*scuff+.36*grain.r);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.63+.68*grain.g),vec3(.175,.17,.157),srfWear);
    dust*=.24;
  #elif defined(TANK_TRACK)
    float rub=smoothstep(.36,.98,edge)*(.45+.51*an.y)*(.14+grain.g*1.16);
    srfWear=uSrfWear*clamp(rub+smoothstep(.56,.73,speck)*.6,0.,1.);
    diffuseColor.rgb*=.33+grain.g*.94;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.342,.293),srfWear);
    dust*=.39;
  #elif defined(TANK_FABRIC)
    diffuseColor.rgb*=.58+grain.g*.82-drag*.32;
    dust*=.72;
  #elif defined(TANK_RUBBER)
    // Rubber keeps a dark core. Fine dry grit collects on the raised
    // tread without coating the entire sidewall in the hull's dust.
    diffuseColor.rgb*=.57+grain.g*.56+.46*edge;
    dust*=.15+.13*edge;
  #endif

  #ifdef FIELD_GUN
    // Keep recesses oily and the narrow lips of the castings legible.
    // A steep dirt falloff leaves the sights, tube and handwheels clear.
    lower=1.-smoothstep(.075,.68,height);
    dust*=.54;
    #ifdef TANK_PAINT
      float seam=smoothstep(.18,.82,vSrfEdge.y);
      float steel=smoothstep(.22,.93,edge)*(1.-seam);
      diffuseColor.rgb*=vec3(.63,.61,.585)*(1.-.47*seam);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.217,.206,.183),
        steel*strength*(.12+.34*scuff+.16*flecks.r));
      srfWear=max(srfWear,.63*steel*strength);
      pitting*=.52;
    #endif
  #endif
  #ifdef HAS_MUZZLE
    // The last section of the tube carries baked carbon and a rubbed
    // steel lip. Distance is axial in part space, including turret yaw.
    float fromTip=muzzleZ-pt.z;
    float tube=1.-smoothstep(.15,.21,abs(pt.x-muzzleX));
    float soot=tube*(1.-smoothstep(.018,.41+.28*grain.g,fromTip));
    float lip=tube*(1.-smoothstep(.002,.014,fromTip));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.019,.018),soot*(.62+.33*flecks.g));
    diffuseColor.rgb+=vec3(.095,.091,.082)*lip*edge;
    dust*=1.-soot;
    srfWear=max(srfWear,.4*lip);
  #endif

  // Broken splashes on the skirts and thick dirt around the suspension.
  float splash=smoothstep(.47,.64,grain.r*.49+flecks.g*.29+grain.b*.22+.105*lower);
  float mud=clamp(dust*splash*(lower*1.16+.21*recess),0.,.92);
  srfDustMask=min(.68,dust*(.47*facing+.33*lower)*(.39+grain.g));
  #ifdef TANK_RUBBER
    srfDustMask*=.17+.38*edge;
    mud*=.18+.54*smoothstep(.54,.72,speck);
  #endif
  diffuseColor.rgb=mix(diffuseColor.rgb,uSrfDustColor*(.76+grain.r*.75),srfDustMask);
  diffuseColor.rgb=mix(diffuseColor.rgb,earth*(.36+grain.g+flecks.b*.45),mud);
  diffuseColor.rgb*=1.-.68*recess;
  #ifdef TANK_TRACK
    // Keep the rubbed link edges legible even under the fenders.
    diffuseColor.rgb+=vec3(.11,.105,.098)*srfWear*(1.-recess);
  #endif
  diffuseColor.rgb*=1.-lower*(.13+.35*(1.-smoothstep(.0,.23,height)));
  // Keep the mud on individual shoes and wheel faces as they rotate.
  // The ambient occlusion above still samples their current hull positions.
  if(gearRest.w>.5){
    vec2 face=gearRest.zy+gearRest.x*vec2(.46,.73);
    vec3 crust=texture2D(tankGrain,face*.34).rgb;
    float dirt=smoothstep(.46,.68,crust.r*.55+crust.g*.45);
    #if defined(TANK_TRACK) || defined(TANK_RUBBER)
      dirt*=.34;
    #endif
    diffuseColor.rgb*=.55+.78*crust.g+.48*dirt;
    diffuseColor.rgb=mix(diffuseColor.rgb,earth*(.65+crust.b),dirt*.46*uSrfDust);
  }
  srfDustMask=max(srfDustMask,mud);
`

export function applyFinish(kind,model,art){
  const spec=art[kind]
  model.traverse(o=>{
    const m=o.material
    if(!m?.defines?.TANK)return
    const {params:p,uniforms:u}=m.userData.surface
    u.uSrfWear.value=Math.min(1,p.wear*spec.wear*1.28)
    u.uSrfDust.value=Math.min(1,p.dust*spec.dust)
    u.uSrfDustColor.value.set(art.dustColor)
    if(m.defines.TANK_PAINT){
      m.color.set(spec.paint);m.roughness=spec.rough
      u.uSrfCamo1.value.set(spec.camo);u.uSrfCamo2.value.set(spec.accent)
      u.uSrfCamoCover.value.set(spec.coverage,spec.coverage*.86)
      u.uSrfCamoScale.value=spec.pattern
      u.uSrfCamoSoft.value=.032
      u.uSrfColorVar.value=.22
    }
  })
}

const fields=new WeakMap()
export function weatherTank(kind,model,variant){
  const artillery=['pak','zis3','qf25','m2a1'].includes(kind)
  const seed=Array.from(kind).reduce((s,c)=>s+c.charCodeAt(0),0)%31+variant*9.37
  for(const group of model.children.slice(0,2)){
    if(!group.children.length)continue
    const key=group.children[0].geometry
    if(!fields.has(key))fields.set(key,density(group))
    const volume=fields.get(key)
    if(group===model.children[0]){
      volume.shadow??=footprint(volume)
      model.add(volume.shadow.clone())
    }
    const barrel=artillery||(kind==='stug'?group===model.children[0]:group===model.children[1])
    const muzzleZ=kind==='jeep'?1.33:barrel?Math.max(...group.children.map(m=>m.geometry.boundingBox.max.z)):0
    for(const mesh of group.children){
      const p=mesh.material.userData.surface?.params
      if(!p)continue
      const name=p.name
      // Keep optics, black fittings and unpainted wood out of the paint mask.
      const enamel=/^(castPaint-|paint-)|-(paint|cast|sheet|tube|barrel|platform|body|4bo|dunkelgelb)(-low)?$/.test(name)
      const trim=/^(pak|zis3)$/.test(kind)&&/^paint-/.test(name)&&!['paint-10324830','paint-4409137'].includes(name)
      const forged=trim&&(p.color===0x7d7052||p.color===0x3f432e)
      const role=kind==='jeep'&&name==='m4a3-gun'?'STEEL':artillery&&(forged||/^(gunSteel|steel)$|-(bore|block|bright|scorched)$/.test(name))?'STEEL':
        enamel&&!trim?'PAINT':
        /-(canvas|top|seat|wood-[xyz]|floor)$/.test(name)?'FABRIC':
        /(^|-)track$|^steel$/.test(p.name)?'TRACK':/(^|-)rubber$/.test(p.name)?'RUBBER':null
      if(!role)continue
      // The library caches palette entries. Give hull and turret their own
      // uniforms without changing shared steel on guns and other vehicles.
      const m=surface({...p,wear:p.wear??0,dust:p.dust??0},weather)
      if(kind==='jeep'&&role==='STEEL'){
        m.defines.MOUNT_STEEL=1
        m.color.set(0x474b4b);m.metalness=.37;m.roughness=.54
      }
      if(role==='TRACK')m.userData.surface.uniforms.uSrfWearMetal.value=.55
      m.defines.TANK=1;m.defines['TANK_'+role]=1
      if(artillery)m.defines.FIELD_GUN=1
      if(barrel)m.defines.HAS_MUZZLE=1
      if(role==='PAINT'){
        m.defines.SRF_CAMO=''
        m.userData.surface.uniforms.uSrfCamoSeed.value+=variant*5.7
      }
      m.customProgramCacheKey=()=> 'tank-weather'
      const compile=m.onBeforeCompile
      m.onBeforeCompile=s=>{
        compile(s)
        deepenShade(s,role==='RUBBER'?.55:artillery?.42:.46)
        Object.assign(s.uniforms,{
          muzzleX:{value:model.userData.muzzle?.[0]??0},muzzleZ:{value:muzzleZ},tankScratches:{value:scratches},patinaSeed:{value:seed},
          tankField:{value:volume.field},fieldMin:{value:volume.origin},fieldScale:{value:volume.scale},
          partHeight:{value:group.position.y},tankGrain:{value:wear},
          earth:{value:new T.Color(desert?0xa8865b:winter?0x665947:0x59432e)}
        })
        s.vertexShader='varying vec4 gearRest;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          #ifdef USE_SKINNING
            gearRest=vec4(position,step(.5,skinIndex.x));
          #else
            gearRest=vec4(0.);
          #endif
        `)
        s.fragmentShader=declarations+s.fragmentShader.replace('#include <lights_physical_fragment>',`
          normal=srfBumpNormal(-vViewPosition,normal,mud*.8+grain.b*.28-pitting,${role==='RUBBER'||role==='STEEL'?0.0025:artillery?0.005:0.012});
          #include <lights_physical_fragment>
        `)
      }
      mesh.material=m
    }
  }
}
