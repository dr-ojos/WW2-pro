import * as T from 'three'
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {random} from './world.js'
import {wear} from './patina.js'

// Project on the armour in metres, inside the rotating group where possible.
// Tiger turret spare links and the StuG casemate leave more room on the hull.
const labels={
  cromwell:[1,1.157,.412,-.50,.87,.355,144],
  is2:[1,.965,.395,-.08,1.35,.45,531],
  sherman:[1,.915,.386,.171,.842,.407,211],
  churchill:[1,.89,.397,0,1.22,.47,321],
  t34:[1,.865,.37,-.06,1.35,.46,412],
  panzer:[1,1.128,.302,-.46,.91,.385,224],
  panther:[1,.795,.355,-.12,1.14,.48,313],
  tiger:[0,1.57,1.551,1.39,1.04,.383,134],
  stug:[0,1.55,1.154,1.19,1.09,.47,122]
}
const inks=new Map()
function insignia(kind,id){
  const serial=labels[kind][6]+id,key=kind+serial
  if(inks.has(key))return inks.get(key)
  const canvas=document.createElement('canvas')
  canvas.width=384;canvas.height=160
  const c=canvas.getContext('2d'),r=random(serial)
  const german=['panzer','tiger','panther','stug'].includes(kind)
  const soviet=kind==='t34'||kind==='is2',emblem=soviet||kind==='churchill'
  c.strokeStyle='#efe3c5'
  if(soviet){
    c.beginPath()
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,d=i%2?24:61
      c.lineTo(67+d*Math.sin(a),80-d*Math.cos(a))
    }
    c.closePath();c.fillStyle='#aa3121';c.lineWidth=6;c.stroke();c.fill()
  }
  if(kind==='churchill'){
    c.strokeStyle='#e5b550';c.lineWidth=11
    c.beginPath();c.moveTo(65,24);c.lineTo(117,130);c.lineTo(13,130);c.closePath();c.stroke()
  }
  c.font='900 150px Arial, sans-serif'
  c.textAlign='center';c.textBaseline='alphabetic'
  c.fillStyle=german?(kind==='panther'||kind==='panzer'?'#852f20':'#26201b'):'#eee9ce'
  const digits=String(serial),w=emblem?226:309
  c.translate(emblem?254:192,134);c.scale(w/c.measureText(digits).width,1)
  if(german){c.lineWidth=13;c.lineJoin='round';c.strokeText(digits,0,0)}
  c.fillText(digits,0,0)
  c.resetTransform();c.globalCompositeOperation='destination-out'
  if(kind==='sherman')c.fillRect(0,76,384,5)
  for(let i=0;i<2600;i++){
    c.globalAlpha=.2+r()*.8
    c.fillRect(r()*384,r()*160,.4+r()**5*6,.7+r()**4*4)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const m=new T.MeshStandardMaterial({map,transparent:true,opacity:.9,depthWrite:false,
    alphaTest:.02,roughness:.93,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  inks.set(key,m)
  return m
}

export function numberTank(model,kind,id){
  if(labels[kind])model.getObjectByName('tactical-number').material=insignia(kind,id)
}

function projectNumber(model,kind){
  const [part,x,y,z,w,h]=labels[kind],group=model.children[part],pieces=[]
  for(const mesh of group.children){
    if(!mesh.material.defines?.TANK_PAINT)continue
    for(const side of [-1,1]){
      const pos=new T.Vector3(x*side,y,z),angle=new T.Euler(0,side*Math.PI/2,0)
      const g=new DecalGeometry(mesh,pos,angle,new T.Vector3(w,h,kind==='panzer'?.12:.36))
      if(g.attributes.position.count)pieces.push(g)
    }
  }
  const decal=new T.Mesh(mergeGeometries(pieces),insignia(kind,0))
  decal.name='tactical-number';decal.receiveShadow=true;decal.renderOrder=1
  return decal
}
const equipment=new Map()
export function fitTank(model,kind){
  if(!labels[kind])return
  if(!equipment.has(kind))equipment.set(kind,{decal:projectNumber(model,kind),kit:stowage(kind)})
  const {decal,kit}=equipment.get(kind)
  model.children[labels[kind][0]].add(decal.clone())
  model.children[0].add(kit.clone())
}

// Cloth, metal fittings and timber share one draw call on each hull.
const kitMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,bumpMap:wear,bumpScale:.09})
kitMaterial.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 stain=texture2D(bumpMap,vBumpMapUv).rgb;
    diffuseColor.rgb*=clamp(.91+(stain.g-.5)*1.65+(stain.b-.5)*.95,.42,1.38);
  `)
}
function stowage(kind){
  const pieces=[],r=random(labels[kind][6])
  const leather=0x463122,steel=0x56544a,brass=0xb29b6d
  const box=(w,h,d)=>new T.BoxGeometry(w,h,d)
  const rod=(radius,l)=>new T.CylinderGeometry(radius,radius,l,12).rotateX(Math.PI/2)
  function place(x,y,z,rx=0,ry=0,rz=0){
    const rot=new T.Euler(rx,ry,rz,'YXZ')
    return (g,tint,dx=0,dy=0,dz=0)=>{
      const color=new T.Color(tint)
      const {position:p,uv}=g.attributes,colors=[],a=r(),b=r()
      for(let i=0;i<p.count;i++){
        const shade=.92+.15*r()+Math.min(0,p.getY(i)*1.95)
        colors.push(color.r*shade,color.g*shade,color.b*shade)
        uv.setXY(i,a+uv.getX(i)*.37,b+uv.getY(i)*.25)
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.translate(dx,dy,dz).applyMatrix4(new T.Matrix4().makeRotationFromEuler(rot)).translate(x,y,z)
      pieces.push(g.index?g.toNonIndexed():g)
    }
  }
  function sack(x,y,z,tilt,yaw,scale=1){
    const put=place(x,y,z,tilt,yaw,(r()-.5)*.14)
    const g=new T.SphereGeometry(1,24,16),p=g.attributes.position,phase=r()*6.28
    const round=v=>Math.sign(v)*Math.pow(Math.abs(v),.59)
    for(let i=0;i<p.count;i++){
      const u=round(p.getX(i)),v=round(p.getY(i)),w=round(p.getZ(i))
      const fold=.067*Math.sin(17*u+4*w+phase)+.047*Math.cos(26*w+u*6)
      const seam=1+.095*Math.exp(-v*v*48)
      p.setXYZ(i,.336*u*seam,.137*v*(1+fold-.43*u**6)+.018*u*w,.19*w*(seam+fold*.6))
    }
    g.scale(scale,scale,scale);g.computeVertexNormals()
    put(g,[0xaa9268,0x9a855d,0x87744f,0xa59877][Math.floor(r()*4)])
    // Twisted neck tied shut at one end.
    put(new T.SphereGeometry(.048,8,6).scale(1.14,.75,1.45),0x8d7956,.34*scale,0,.03)
    put(rod(.044,.02).rotateY(1.57),leather,.323*scale,0,.03)
  }
  function roll(x,y,z,length,tint,across=false){
    const put=place(x,y,z,0,across?Math.PI/2:0)
    const g=rod(.172,length),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const f=1+.042*Math.sin(p.getX(i)*65+p.getZ(i)*4)
      p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i))
    }
    put(g,tint)
    for(const side of [-1,1]){
      for(let i=1;i<=3;i++)put(new T.TorusGeometry(i*.043,.008,5,24),0x5e503b,0,0,side*length*.5)
      const spot=side*length*.318
      put(rod(.182,.052),leather,0,0,spot)
      if(kind==='sherman')put(box(.186,.045,.08),steel,.04,-.16,spot)
      put(box(.071,.018,.068),brass,0,.186,spot)
      put(box(.04,.019,.045),leather,0,.19,spot)
      put(box(.048,.042,.072),steel,0,-.17,spot)
    }
  }
  function crate(x,y,z){
    const put=place(x,y,z)
    put(new RoundedBoxGeometry(.42,.32,.73,2,.018),0x765334)
    for(let i=-1;i<=1;i++)put(box(.131,.022,.724),i?0x98714a:0xb38b57,i*.138,.161)
    for(const side of [-1,1]){
      put(box(.431,.37,.061),0x493a29,0,0,.23*side)
      put(box(.041,.058,.75),0xa78553,.208*side,.108)
      put(box(.041,.053,.75),0x916d44,.208*side,-.119)
      put(box(.024,.082,.095),steel,.218*side,.081)
      put(box(.021,.026,.046),brass,.232*side,.081)
    }
  }
  function spade(x,y,z,rx,ry,rz){
    const put=place(x,y,z,rx,ry,rz)
    put(rod(.027,.88),0xa87a45,0,0,-.105)
    put(rod(.036,.194),steel,0,0,.284)
    // Pressed blade with a curled lip, centre spine and rubbed cutting edge.
    const blade=new T.PlaneGeometry(.25,.34,10,8).rotateX(-Math.PI/2),p=blade.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)/.125,t=p.getZ(i)/.34+.5
      p.setXYZ(i,.125*u*(1-.13*t),.021*u*u+.019*Math.exp(-u*u*20)*(1-t),.34*t-.053*u*u*t**5)
    }
    blade.computeVertexNormals()
    put(blade,0x83837a,0,-.016,.31)
    put(rod(.021,.18).rotateY(Math.PI/2),0xae7842,0,0,-.696)
    for(const sign of [-1,1]){
      put(rod(.014,.179).rotateY(-sign*.44),steel,.039*sign,0,-.614)
      put(box(.121,.035,.049),leather,0,-.03,.394*sign-.046)
      put(box(.082,.077,.035),steel,0,0,.27*sign-.119)
    }
  }
  switch(kind){
    case 'cromwell':
      roll(0,1.737,-2.434,1.36,0x918360,true)
      sack(.744,1.688,-1.707,0,.1)
      sack(-.74,1.681,-1.694,0,-.14)
      break
    case 'is2':
      roll(0,1.898,-1.446,1.52,0x786e52,true)
      crate(.884,1.891,-2.23)
      sack(-.806,1.857,-2.147,0,.16)
      break
    case 'sherman':
      sack(-.319,1.314,2.64,.75,.058,.96)
      sack(.275,1.319,2.632,.75,-.053,.86)
      sack(.086,1.526,2.407,.76,-.11,.93)
      // Support rail below the front bags, clear of lights and horn.
      place(-.036,1.174,2.747,.75)(box(1.304,.127,.054),0x514c37)
      place(1.452,1.51,-2.11)(box(.425,.04,.782),steel)
      roll(-1.43,1.727,-1.82,1.39,0x958966)
      crate(1.46,1.69,-2.11)
      spade(-1.343,1.585,1.016,0,0,Math.PI/2)
      break
    case 'churchill':
      crate(1.318,1.806,-2.42)
      roll(-1.33,1.811,-2.48,1.31,0x8f835f)
      for(const x of [-1.333,1.32])sack(x,1.759,.38,0,1.57)
      spade(-1.633,1.084,-1.22,0,0,Math.PI/2)
      break
    case 't34':
      roll(0,1.735,-.926,1.46,0x867657,true)
      spade(.03,1.087,2.604,0,Math.PI/2,.524)
      sack(1.219,1.57,.62,0,1.58,.91)
      break
    case 'panzer':
      crate(.721,1.895,-2.114)
      roll(-.754,1.887,-1.959,1.128,0x7d795c)
      sack(.134,1.846,-2.246,0,-.06)
      break
    case 'panther':
      roll(0,2.126,-1.635,1.67,0x9a8665,true)
      sack(-.48,1.733,2.795,.61,.025)
      sack(.148,1.733,2.795,.61,-.052,.9)
      break
    case 'tiger':
      crate(1.318,1.973,-1.895)
      roll(-1.314,1.982,-1.911,1.26,0x87856d)
      sack(.568,1.914,-2.364,0,-.074)
      break
    case 'stug':
      roll(0,1.634,-1.352,1.39,0x848365,true)
      crate(.867,1.646,-1.58)
      sack(-.849,1.608,-1.64,0,1.5)
      sack(-.839,1.817,-1.62,0,1.59,.88)
      break
  }
  const mesh=new T.Mesh(mergeGeometries(pieces),kitMaterial)
  mesh.name='field-kit';mesh.receiveShadow=mesh.castShadow=true
  return mesh
}
