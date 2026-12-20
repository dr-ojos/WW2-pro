import {joineryEdges} from './facade.js'
import {deepenShade} from './shade.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {doorHeight,metre} from './scale.js'
import {timberMaps} from './farm.js'
import {wear} from './patina.js'
import {random} from './world.js'

const sill=.865,face=10.065
export function entryOpening(barn){
  const h=(barn?3.58*metre:doorHeight)+.26
  return {x:1,y:sill+h/2,w:barn?10.52:3.32,h}
}

// Build the recess in the wall's own coordinates so the stonework settles
// with the facade. In a breached house leave the sightline into the ruin open.
export function entryFrame(box,opening,side,barn,stage,tileset){
  const {x,w,h}=opening,half=w/2,head=sill+h,yaw=side>0?0:Math.PI
  function part(mat,col,u,y,d,width,height,thick,rx=0,rz=0){
    return box(mat,col,x+side*u,y,side*(face+d),width,height,thick,rx,yaw,rz)
  }
  const depth=stage?.82:barn?6.1:4.6
  function returnFace(u,y,w,h,color){
    const piece=part(0,color,u,y,-depth*.5,w,h,depth)
    const {position:p,color:c}=piece.attributes
    for(let j=0;j<p.count;j++){
      const distance=face-side*p.getZ(j)
      const light=Math.max(.026,1-distance/depth)**2*.67
      c.setXYZ(j,c.getX(j)*light,c.getY(j)*light,c.getZ(j)*light)
    }
  }
  for(const sign of [-1,1]){
    returnFace(sign*half,sill+h/2,.117,h,0x675644)
    part(4,0xaf8963,sign*(half+.076),sill+h/2,.08,.28,h+.27,.31)
    part(2,0xa8957b,sign*(half+.08),sill+.33,.17,.39,.66,.51)
  }
  returnFace(0,head-.014,w,.1,0x443a33)
  if(!stage){
    part(0,0x181610,0,sill+h/2,-depth,w,h,.12)
    // Staggered floorboards fade into the darkness of the passage.
    const count=barn?13:7
    for(let j=0;j<count;j++)returnFace((j+.5-count/2)*w/count,sill-.018,w/count-.019,.049,j%2?0x584536:0x483a2e)
    part(4,0x533c29,-half+.14,sill+h/2,-depth*.71,.25,h,.37)
    part(4,0x493828,0,head-.42,-depth*.71,w,.29,.34)
  }
  part(4,0xc09d74,0,head+.11,.077,w+.83,.4,.51)
  part(0,0x43372c,0,head-.046,.126,w+.31,.105,.49)
  part(2,0xab9e83,0,.52,.48,w+.64,.58,1.25)
  // Uneven cap stones with recessed mortar between them.
  function tread(width,y,d,depth,split){
    const joint=width*split
    part(0,0x625548,0,y-.043,d,width-.072,.096,depth-.07)
    const slabs=[
      part(0,0x9d8e7a,(joint-width)/2,y,d,joint-.022,.125,depth),
      part(0,0x887d6c,joint/2,y-.014,d-.024,width-joint-.022,.124,depth,0,.009)
    ]
    for(const slab of slabs){
      const {position:p,color:c}=slab.attributes
      for(let i=0;i<p.count;i++)if(side*p.getZ(i)<face+d){
        c.setXYZ(i,c.getX(i)*.34,c.getY(i)*.32,c.getZ(i)*.3)
      }
    }
  }
  tread(w+.75,.796,.436,1.41,barn?.44:.69)
  if(!barn){
    part(2,0xb1a890,0,.269,1.633,w+1.14,.46,1.16)
    tread(w+1.2,.489,1.661,1.19,.32)
    // Short hood keeps the head of the door visible from the tactical camera.
    part(4,0x846649,0,head+1.018,.73,4.55,.29,1.93,.35)
    tileset.hood(x,head+1.018,side*(face+.73),side)
    part(4,0x8f7356,0,head+.591,1.56,4.63,.193,.181)
    for(const sign of [-1,1]){
      part(4,0x936d4a,sign*1.74,head+.55,.73,.22,.204,1.52)
      part(4,0x846443,sign*1.74,head+.052,.66,.174,.203,1.39,-.68)
    }
  }
}

// All pieces of an entrance share a draw call. The finish attribute
// distinguishes raw joinery, flaking paint, iron, brass and deep recesses.
const wood=0,paint=1,iron=2,brass=3,shadow=4
const finish=new T.MeshStandardMaterial({...timberMaps,vertexColors:true,roughness:.91})
finish.onBeforeCompile=s=>{
  deepenShade(s,.5)
  joineryEdges(s)
  s.uniforms.age={value:wear}
  const varyings='varying float surface;varying vec3 doorP;varying vec2 lot,lockDelta;\n'
  s.vertexShader='attribute float finishId;attribute vec2 fromLock;'+varyings+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    surface=finishId;doorP=position;lockDelta=fromLock;lot=fract(modelMatrix[3].xz*vec2(.145,.362));
  `)
  s.fragmentShader='uniform sampler2D age;'+varyings+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 fibers=texture2D(map,vMapUv).rgb;
    vec2 stain=lot+vec2(doorP.x+.52*doorP.z,doorP.y)*vec2(.276,.165);
    vec3 wear=texture2D(age,stain).rgb;
    vec3 grit=texture2D(age,stain*3.35).rgb;
    float mud=1.-smoothstep(-.04,1.19,doorP.y+.44*(wear.g-.5));
    float oxidation=smoothstep(.44,.65,wear.r*.64+grit.g*.36);
    float loss=smoothstep(.52,.565,wear.r*.44+wear.g*.26+grit.b*.19+grit.g*.11+mud*.095);
    vec3 raw=fibers*vec3(1.76,1.47,1.23);
    if(surface<.5)diffuseColor.rgb=raw;
    else if(surface<1.5)diffuseColor.rgb=.36+fibers*3.14;
    else if(surface<3.5)diffuseColor.rgb=vec3(.64+.58*grit.b);
  `).replace('#include <color_fragment>',`
    #include <color_fragment>
    if(surface>.5&&surface<1.5)diffuseColor.rgb=mix(diffuseColor.rgb,raw*.79,loss*.91);
    if(surface<1.5){
      // Repeated handling polishes the wood near the latch. The plate
      // leaves a soft shadow and a narrow rust run below the screws.
      float rubbed=1.-smoothstep(.15,.54,length(lockDelta-vec2(0.,.12))+.19*(grit.g-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,raw*1.17,rubbed*.65);
      float edge=length(max(abs(lockDelta+vec2(0.,.026))-vec2(.16,.35),vec2(0.)));
      diffuseColor.rgb*=.24+.76*smoothstep(0.,.095,edge);
      float drip=(1.-smoothstep(.02,.11,abs(lockDelta.x+.071*(wear.g-.5))))*smoothstep(-1.16,-.36,lockDelta.y)*step(lockDelta.y,-.34);
      diffuseColor.rgb*=1.-drip*vec3(.24,.47,.62);
    }
    if(surface>1.5&&surface<3.5){
      vec3 patina=surface<2.5?vec3(.125,.052,.021):vec3(.083,.119,.085);
      diffuseColor.rgb=mix(diffuseColor.rgb,patina,oxidation*.67);
    }
    diffuseColor.rgb*=.66+.61*grit.b;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.32,.24),mud);
    diffuseColor.rgb*=.23+.77*smoothstep(-3.48,-.18,doorP.z);
  `).replace('#include <normal_fragment_maps>',`
    vec3 unperturbed=normal;
    #include <normal_fragment_maps>
    if(surface>1.5)normal=unperturbed;
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=surface>1.5&&surface<3.5?.36+.49*oxidation:max(.73,roughnessFactor);
  `).replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    if(surface>1.5&&surface<3.5)metalnessFactor=.56-.42*oxidation;
  `)
}

const cube=new T.BoxGeometry(),pin=new T.CylinderGeometry(.5,.5,1,10)
const stud=new T.SphereGeometry(.5,8,5),ring=new T.TorusGeometry(.425,.075,6,16)
const cache=new Map()
const dark=0x383932,steel=0x676357,gold=0xd3a660
const coat=[0x597263,0x5a6e7c,0x79482e,0x8a6546,0x53644d,0x476467]

// Cut each broken board across a different splinter profile.
function fracture(width,length,thickness,rand,upper){
  const shape=new T.Shape()
  shape.moveTo(-width/2,0)
  for(let j=0;j<=7;j++)shape.lineTo(width*(j/7-.5),length-(j%2?.19+rand()*.34:rand()*.125))
  shape.lineTo(width/2,0)
  const g=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false})
  g.translate(0,-length/2,-thickness/2)
  if(upper)g.rotateZ(Math.PI)
  return g
}

function build(type,pose,size){
  const barn=type===2,r=random(753+type*317+pose*79)
  const {w,h}=entryOpening(barn)
  const width=barn?9.91:[2.82,2.48,2.21][size]
  const height=h-.26,thick=(barn?.078:.052)*metre
  const pieces=[]
  let hinge=null,lockX=0
  const lockY=(barn?1.23:1.01)*metre
  function piece(geometry,mat,tint,x,y,z,a,b,d,rx=0,ry=0,rz=0){
    const g=geometry.index?geometry.toNonIndexed():geometry.clone()
    g.scale(a,b,d)
    const color=new T.Color(tint),{position:p,uv}=g.attributes
    const faceCoord=geometry===cube?uv.clone():new T.BufferAttribute(new Float32Array(p.count*2).fill(.5),2)
    g.setAttribute('faceCoord',faceCoord)
    const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
    const seed=r()
    for(let i=0;i<p.count;i++){
      colors.setXYZ(i,color.r,color.g,color.b)
      const across=(a>b?p.getY(i):p.getX(i))+.61*p.getZ(i)
      uv.setXY(i,seed+.145*across,(a>b?p.getX(i):p.getY(i))*.139+seed*.23)
    }
    g.setAttribute('color',colors)
    g.setAttribute('finishId',new T.Float32BufferAttribute(new Float32Array(p.count).fill(mat),1))
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z)
    const delta=new T.BufferAttribute(new Float32Array(p.count*2),2)
    for(let i=0;i<p.count;i++)delta.setXY(i,hinge?p.getX(i)-lockX:10,p.getY(i)-lockY)
    g.setAttribute('fromLock',delta)
    if(hinge)g.applyMatrix4(hinge)
    pieces.push(g)
  }
  const rect=(...args)=>piece(cube,...args)
  const bolt=(x,y,z,d=.066)=>piece(stud,iron,0xb4a893,x,y,z,d,d,d*.83)
  const jamb=(w-width)/2
  for(const side of [-1,1]){
    const x=side*(width+jamb)/2
    rect(wood,0xb99876,x,h/2,-.345,jamb+.038,h,.77)
    rect(wood,0xd8bea1,x,h/2,.035,jamb+.081,h,.121)
    rect(shadow,0x211b14,side*(width/2+.036),height/2,-.378,.091,height,.372)
    rect(wood,0xd1b792,side*(width/2+.085),height/2,-.14,.121,height,.228)
  }
  rect(wood,0xb69b7d,0,height+.134,-.296,w,.27,.71)
  rect(shadow,0x30221a,0,height+.022,-.39,width,.07,.49)
  rect(wood,0xb49a78,0,.033,-.13,width,.068,.82)
  for(const side of barn?[-1,1]:[pose<2?-1:1]){
    const broken=pose===3&&(!barn||side===1)
    const panel=!broken&&!barn&&(type===1||type===4)
    const span=width/(barn?2:1)-.036
    const startY=.094+(broken?span*.042:0),L=height-startY-.03
    const swings=barn?(side<0?[0,.84,1.19,.48]:[0,.34,.13,.78]):[0,.33+type*.024,-.78+type*.055,-.37]
    const angle=side*swings[pose]
    const outward=angle*side<0
    const pivot=outward?.143:-.259
    const u=d=>-side*d,front=thick/2
    lockX=u(span-(barn?.39:.267))
    // Rotate the board edges, locks and straps about the same hinge pin.
    hinge=new T.Matrix4().makeRotationY(-angle)
    // A racked leaf sags at the free edge but stays on both pins.
    if(broken)hinge.multiply(new T.Matrix4().makeShear(side*.042,0,0,0,0,0))
    hinge.setPosition(side*width*.5,startY,pivot+front+.016)
    hinge.multiply(new T.Matrix4().makeTranslation(0,0,-front-.016))
    const count=barn?9:6,step=span/count
    for(let i=0;i<count;i++){
      const x=u(step*(i+.5)),tone=new T.Color(coat[type]).multiplyScalar(.79+r()*.41)
      const mat=(type===3||barn||r()<.11)?wood:paint
      const col=mat===wood?(r()<.45?0xc5a785:0xead5b6):tone
      if(broken&&(i===2||i===3||barn&&i===4)){
        const low=L*(.18+r()*.27),high=L*(.22+r()*.16)
        for(const top of [false,true]){
          const len=top?high:low
          const splinter=fracture(step-.019,len,thick,r,top)
          piece(splinter,mat,col,x,top?L-len/2:len/2,0,1,1,1)
          splinter.dispose()
        }
      }else rect(mat,col,x,L/2,(r()-.5)*.012,step-.015,L,thick)
    }
    if(panel){
      // Raised rails and stiles leave four recessed fields in the leaf.
      for(const x of [.132,span/2,span-.132])rect(paint,coat[type],u(x),L/2,front+.036,.23,L,.085)
      for(const y of [.17,L*.43,L-.137])rect(paint,coat[type],u(span/2),y,front+.046,span,y<.2?.34:.258,.096)
      for(const x of [span*.27,span*.73])for(const y of [L*.23,L*.70]){
        const h=L*(y<L*.4?.293:.441)
        rect(paint,coat[type],u(x),y,front+.009,span*.261,h,.051)
        for(const sign of [-1,1])rect(wood,0xb29977,u(x+sign*span*.14),y,front+.044,.047,h+.055,.039)
      }
    }else{
      for(const y of [.63,L-.75])rect(wood,0xd2b897,u(span/2),y,-front-.061,span-.084,.278,.135)
      if(barn||type===3){
        const run=span-.35,rise=L-1.45
        rect(wood,0xd9c4a9,u(span/2),L/2,front+.06,Math.hypot(run,rise),barn?.32:.183,.127,0,0,-side*Math.atan2(rise,run))
      }
    }
    for(const y of barn?[.87,L*.51,L-.85]:[.77,L-.74]){
      const len=span*(barn?.47:panel?.245:.365),z=front+(panel?.12:.034)
      const band=barn?.235:.147
      rect(iron,dark,u(len/2),y,z,len,band,.066)
      rect(iron,steel,u(len),y,z,band,band,.069,0,0,.785)
      piece(pin,iron,steel,0,y,front+.016,.113,band*2.52,.113)
      for(const dy of [-1,1])piece(pin,iron,dark,0,y+dy*band*.98,front+.016,.133,.062,.133)
      for(const t of [.16,.56,.9])bolt(u(len*t),y,z+.044,barn?.092:.065)
    }
    // Escutcheon, keyhole, spindle and lever or pull ring.
    const lock=lockX,y=lockY,z=front+(panel?.134:.043)
    rect(iron,dark,lock,y,z,.322,.698,.084)
    rect(brass,0xa68047,lock,y,z+.047,.253,.57,.037)
    for(const k of [-1,1])bolt(lock,y+.296*k,z+.058,.047)
    piece(stud,shadow,0x160f08,lock,y-.091,z+.072,.094,.102,.036)
    rect(shadow,0x19130e,lock,y-.157,z+.071,.051,.113,.034)
    piece(pin,brass,gold,lock,y+.127,z+.131,.135,.194,.135,Math.PI/2)
    if(barn||type===3)piece(ring,iron,steel,lock,y-.067,z+.221,.44,.44,.42)
    else{
      rect(brass,gold,lock+side*.157,y+.126,z+.231,.387,.072,.074)
      piece(stud,brass,gold,lock+side*.343,y+.126,z+.231,.101,.092,.101)
    }
    hinge=null
    for(const y of barn?[.87,L*.51,L-.85]:[.77,L-.74]){
      rect(iron,dark,side*(width/2+.071),y+startY,pivot+.044,.146,.249,.19)
    }
  }
  const geometry=mergeGeometries(pieces)
  const mesh=new T.Mesh(geometry,finish)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name=barn?'Portón de granero':['Puerta cerrada','Puerta entornada','Puerta abierta','Puerta astillada'][pose]
  return mesh
}

export function entrance(type,stage,side,variant,scale){
  const size=scale<.88?0:scale>1.09?2:1
  const pose=stage?3:(variant+(side<0?2:0))%4
  const key=[type,pose,type===2?1:size].join()
  if(!cache.has(key))cache.set(key,build(type,pose,size))
  const mesh=cache.get(key).clone()
  mesh.position.set(1,sill,side*face)
  mesh.rotation.y=side>0?0:Math.PI
  return mesh
}
