import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {altitude,bend,dist,houses,random,river,road,sites} from './world.js'
import {front,winter} from './theaters.js'
import {wear} from './patina.js'

// Reserve a few pull-offs per road. Keep the traffic lanes, trenches, bridge
// defenses and the initial deployment clear. Use a separate scenery seed.
export function pullOffs(bays){
  const spots=[],r=random(901+front.seed)
  for(const [i,site] of sites.entries()){
    for(const center of [-1470,-1180,-850,-575,-384,-260,340,530,810,1160,1410]){
      const side=r()<.5?-1:1
      for(let j=0;j<16;j++){
        const x=center+r()*90-45,z=site.z+bend(x,site)+(j<8?side:-side)*(19.7+r()*5)
        const p={x,z}
        if(Math.abs(x-site.bridge)<210||Math.abs(x+180)<21||Math.abs(x-river(z))<90||
          Math.abs(x-[-1180,-320,-900][i]+25)<50||bays.some(b=>dist(b,p)<26)||
          houses.some(b=>dist(b,p)<36)||spots.some(b=>dist(b,p)<65))continue
        const a=-Math.atan2(bend(x+5,site)-bend(x-5,site),10)+r()*.78-.39+(r()<.35?Math.PI:0)
        const c=Math.cos(a),s=Math.sin(a)
        if([-6,0,6].some(u=>[-2.6,2.6].some(v=>road(x+c*u+s*v,z-s*u+c*v))))continue
        spots.push({x,z,a,type:(spots.length*5+i)%9})
        break
      }
    }
  }
  return spots
}

const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.24,side:T.DoubleSide})
finish.onBeforeCompile=shader=>{
  shader.uniforms.patina={value:wear}
  shader.vertexShader='attribute float enamel; varying float coat; varying vec3 bodyP; varying vec2 seed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    coat=enamel;bodyP=position;seed=fract(modelMatrix[3].xz*.163);
  `)
  shader.fragmentShader='uniform sampler2D patina; varying float coat; varying vec3 bodyP; varying vec2 seed;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=bodyP.xz+vec2(.35,.93)*bodyP.y;
    vec4 flakes=texture2D(patina,seed+p*.19);
    vec4 grit=texture2D(patina,p*.83);
    float drip=texture2D(patina,seed+bodyP.xz*vec2(.65,.54)+bodyP.y*.032).g;
    float dirt=1.-smoothstep(.45,1.95,bodyP.y+.54*(grit.g-.5));
    float age=flakes.r*.52+flakes.g*.19+grit.g*.16+drip*.13+dirt*.11;
    float loss=smoothstep(.559,.594,age+.042*(coat-1.))*step(.5,coat);
    vec3 rust=mix(vec3(.069,.029,.016),vec3(.43,.154,.054),grit.g);
    vec3 color=mix(diffuseColor.rgb,vec3(.22,.146,.086),loss);
    color=mix(color,rust,loss*smoothstep(.586,.612,age+.042*(coat-1.)));
    color*=.62+.61*grit.b+.22*flakes.g;
    color=mix(color,vec3(.105,.077,.053)*grit.g,dirt*.57);
    ${winter?'if(coat>=0.)color=mix(color,vec3(.61,.68,.73),smoothstep(.41,.59,flakes.r)*max(0.,(vec4(normalize(vNormal),0.)*viewMatrix).y));':''}
    // Light enters at the window line and falls off toward the footwell.
    if(coat<0.)color*=.13+.61*smoothstep(1.85,3.13,bodyP.y)*(.49+.51*abs(bodyP.z)/1.6);
    diffuseColor.rgb=color;
  `)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(.53+.38*loss+.27*dirt+.24*(grit.g-.5),.4,1.);')
}

// Bake each complete body into one indexed mesh, reused along all three roads.
// X points towards the boot. The front and rear axles share the same track.
const cube=new T.BoxGeometry(),soft=new RoundedBoxGeometry(1,1,1,1,.16)
const disk=new T.CylinderGeometry(.5,.5,1,20).rotateX(Math.PI/2)
const tire=new T.TorusGeometry(.375,.125,8,24),bead=new T.TorusGeometry(.47,.03,5,20)
const rubber=0x23221f,steel=0x968978,black=0x171817
const glazing=new T.MeshPhongMaterial({color:0x687a75,specular:0xb1c6c3,shininess:32,
  transparent:true,opacity:.29,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
glazing.onBeforeCompile=s=>{
  s.uniforms.dust={value:wear}
  s.vertexShader='attribute float edge;varying float shard;varying vec3 paneP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    paneP=position;shard=edge;
  `)
  s.fragmentShader='uniform sampler2D dust; varying float shard; varying vec3 paneP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 film=texture2D(dust,paneP.xz*.21+paneP.y*vec2(.21,.067)).rgb;
    float haze=smoothstep(.47,.71,film.r*.65+film.g*.35);
    float rim=smoothstep(.94-fwidth(shard)*.48,1.,shard);
    diffuseColor.rgb+=vec3(.13,.17,.19)*haze+rim*vec3(.42,.54,.56);
    diffuseColor.a+=.35*rim;
    diffuseColor.a+=haze*.26+.12*smoothstep(2.9,3.45,paneP.y);
  `)
}
const fleet=new Map()
function coachwork(type){
  if(fleet.has(type))return fleet.get(type)
  const pickup=type%3===1,van=type%3===2,burnt=type>=6
  const paint=[0x547574,0x7d4938,0xb59a67,0x4a5363,0x71816b,0x677f85,0x433c36,0x524339,0x504e47][type]
  const wing=type%2?paint:0x383939,trim=burnt?0x655849:0xb1a796
  const pos=[],norm=[],colors=[],index=[],coat=[],matrix=new T.Matrix4(),v=new T.Vector3()
  let inside=false
  function part(geo,x,y,z,w,h,d,tint,rx=0,ry=0,rz=0){
    const offset=pos.length/3,color=new T.Color(tint)
    matrix.makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
    const n=new T.Matrix3().getNormalMatrix(matrix)
    const {position,normal}=geo.attributes
    for(let j=0;j<position.count;j++){
      v.fromBufferAttribute(position,j).applyMatrix4(matrix)
      pos.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,j).applyMatrix3(n).normalize()
      norm.push(v.x,v.y,v.z)
      colors.push(color.r,color.g,color.b)
      coat.push(inside?-1:tint===paint||tint===wing?(burnt?3:1):0)
    }
    if(geo.index)for(const i of geo.index.array)index.push(offset+i)
    else for(let i=0;i<position.count;i++)index.push(offset+i)
  }
  const box=(...args)=>part(cube,...args),round=(...args)=>part(soft,...args)
  function bar(x,y,u,v,z,w,d,col){
    box((x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),w,d,col,0,0,Math.atan2(v-y,u-x))
  }
  // Rounded mudguards wrap around the tires, with a rolled outer lip.
  function arch(x,z,start,end,radius,width,thick,col){
    const path=new T.Shape()
    path.absarc(0,0,radius,start,end,false)
    path.absarc(0,0,radius-thick,end,start,true)
    path.closePath()
    const g=new T.ExtrudeGeometry(path,{depth:width,bevelSegments:1,bevelSize:.035,bevelThickness:.035,curveSegments:10})
    part(g,x,.9,z-width/2,1,1,1,col)
  }
  box(.05,.87,0,9.97,.55,2.64,black)
  round(pickup?-.24:1.04,1.18,0,pickup?3.65:6.58,.74,3.64,paint)
  round(-3.48,1.68,0,3.48,1.59,2.62,paint,0,0,.067)
  round(-3.49,2.4,0,3.53,.38,2.7,paint,0,0,.067)
  box(-3.56,2.6,0,3.25,.052,.055,trim,0,0,.067)
  const rear=pickup?1.18:van?4.86:3.53
  round((rear-1.42)/2,3.81,0,rear+1.74,.46,van?3.89:3.56,paint)
  round((rear-1.42)/2,3.64,0,rear+1.84,.095,van?3.88:3.64,wing)
  if(!pickup&&!van){
    round(4.06,1.76,0,2.14,1.57,3.45,paint,0,0,-.21)
    round(3.97,2.52,0,1.78,.43,3.19,paint,0,0,-.43)
  }
  // Hollow cabin. Recess the floor, inner door skins and benches below
  // the window sills. A separate glass mesh leaves broken areas fully open.
  const panes=[],edges=[]
  function pane(bl,br,tr,tl,broken=false){
    const v=(u,h)=>new T.Vector3(...bl).lerp(new T.Vector3(...br),u)
      .lerp(new T.Vector3(...tl).lerp(new T.Vector3(...tr),u),h).toArray()
    if(!broken){
      panes.push(...bl,...br,...tr,...tr,...tl,...bl)
      edges.push(0,0,0,0,0,0)
    }else{
      const edge=[.43,.13,.2,.026,.091,.035,.22,.097,.47]
      for(let j=0;j<8;j++){
        const a=j/8,b=(j+1)/8
        edges.push(0,0,1,0,1,1)
        panes.push(...v(a,0),...v(b,0),...v(a,edge[j]),...v(b,0),...v(b,edge[j+1]),...v(a,edge[j]))
      }
    }
  }
  if(van){
    round(2.98,1.97,0,3.85,1.22,3.68,paint)
    for(const side of [-1,1])box(2.96,2.94,side*1.71,3.86,1.41,.265,paint)
    box(1.16,2.96,0,.12,1.47,3.31,0x292620)
    box(4.8,3.49,0,.14,.37,3.56,paint)
    for(const z of [-1.49,0,1.49])box(4.8,2.97,z,.16,.98,z?.4:.22,paint)
    for(const side of [-1,1]){
      const l=.09*side,r=1.3*side
      if(!burnt)pane([4.78,2.52,l],[4.78,2.52,r],[4.78,3.34,r],[4.78,3.34,l],side<0)
    }
    box(4.92,2.33,0,.045,2.31,.042,black)
    box(4.98,2.23,.24,.11,.07,.35,trim)
    round(4.12,1.42,0,1.92,.47,3.39,wing)
  }
  if(pickup){
    box(1.15,1.94,0,.24,1.29,3.49,paint)
    box(1.15,3.47,0,.24,.37,3.41,paint)
    for(const side of [-1,1])box(1.15,2.95,side*1.41,.24,.89,.56,paint)
    if(!burnt)pane([1.14,2.55,-1.15],[1.14,2.55,1.15],[1.14,3.3,1.15],[1.14,3.3,-1.15],type===1)
    for(let j=-4;j<=4;j++)box(3.42,1.24,j*.44,4.16,.21,.42,j%2?0x855c38:0x62452e)
    for(let j=0;j<3;j++)box(5.45,1.48+j*.34,0,.16,.3,4.05,0x715238)
    part(tire,3.95,1.58,.36,1.91,1.91,2.06,rubber,1.57)
    for(let j=0;j<3;j++)box(3.15,1.62+j*.19,-.88,3.73,.16,.33,0x947553,0,j*.15)
  }
  // Pressed cowl bridges the taper from the narrow bonnet to the doors.
  round(-2.04,1.899,0,.59,1.181,3.47,paint)
  inside=true
  box(-1.76,2.34,0,.52,.37,3.21,0x423429)
  box(-1.92,1.8,0,.16,.92,3.21,black)
  box(.05,1.27,0,5.4,.08,3.26,0x201e19)
  box(.13,3.578,0,3.09,.07,3.18,0x171514)
  for(const x of pickup||van?[.65]:[.47,2.74]){
    round(x,2.31,0,.44,1.47,2.96,burnt?black:0x775339,0,0,-.15)
    round(x-.51,1.74,0,1.18,.36,2.96,0x493329)
    for(let k=-4;k<=4;k++)bar(x-.19,2.45,x-.12,2.97,k*.31,.057,.041,0x372b22)
    round(x+.061,3,0,.36,.105,2.85,burnt?black:0x987658)
  }
  bar(-1.72,2.18,-1.07,2.77,.76,.103,.116,black)
  part(bead,-1.07,2.77,.76,.87,.87,1.49,0x18150f,0,1.57,-.45)
  for(const a of [0,2.1,4.2])box(-1.07+.086*Math.cos(a),2.77+.16*Math.cos(a),.76+.18*Math.sin(a),.051,.37,.051,steel,a,0,-.48)
  bar(-.55,1.31,-.4,2.16,0,.055,.065,steel)
  round(-.4,2.16,0,.145,.134,.14,black)
  inside=false
  for(const z of [-1.63,0,1.63])bar(-2.02,2.29,-1.46,3.64,z,z?.183:.085,.154,paint)
  box(-1.955,2.478,0,.115,.105,3.19,wing)
  box(-1.5,3.533,0,.17,.105,3.26,black)
  for(const side of [-1,1]){
    const z=side*1.62
    if(!burnt)pane([-1.91,2.52,0],[-1.91,2.52,z],[-1.51,3.53,z],[-1.51,3.53,0],side>0&&type!==3)
    if(!burnt&&side<0)bar(-1.936,2.521,-1.80,2.92,side*.51,.039,.052,black)
    box(.94,2.95,z,.22,1.35,.23,paint)
    box(.94,2.96,z+side*.127,.041,1.22,.022,steel)
    const endCab=pickup||van?1.07:3.65
    box((endCab-1.49)/2,3.52,z,endCab+1.49,.141,.161,black)
    box((endCab-2)/2,2.342,z,endCab+2,.15,.28,paint)
    box((endCab-2)/2,2.413,z,endCab+2,.055,.136,black)
    box((endCab-1.92)/2,1.91,side*1.772,endCab+1.92,.78,.103,paint)
    bar(-1.795,2.419,-1.38,3.49,z,.084,.089,black)
    box(.762,2.95,z,.077,1.13,.099,black)
    bar(-1.048,2.413,-1.001,3.47,z,.069,.111,wing)
    if(!burnt){
      pane([-1.795,2.42,z],[-1.05,2.42,z],[-1,3.48,z],[-1.39,3.48,z])
      if(side<0||type!==4)pane([-1.049,2.42,z],[.76,2.42,z],[.76,3.48,z],[-1,3.48,z],side>0)
    }
    if(!pickup&&!van){
      bar(4.16,2.31,3.19,3.68,z,.61,.32,paint)
      bar(3.64,2.4,2.94,3.53,z,.09,.125,black)
      box(1.105,2.99,z,.081,1.17,.116,black)
      box(2.74,2.99,z,.088,1.17,.124,paint)
      if(!burnt){
        pane([1.11,2.42,z],[2.74,2.42,z],[2.74,3.48,z],[1.11,3.48,z],side<0||type===3)
        pane([2.74,2.42,z],[3.64,2.42,z],[2.93,3.48,z],[2.74,3.48,z])
        pane([4.01,2.61,0],[4.01,2.61,z],[3.46,3.58,z],[3.46,3.58,0],type===0)
      }
    }
    const end=pickup?1.23:van?4.64:3.74
    box((end-1.99)/2,2.29,side*1.777,end+1.99,.084,.09,trim)
    box(-.1,.74,side*1.93,5.14,.16,.78,wing)
    for(let j=0;j<3;j++)box(-.1,.83,side*(1.96+j*.14),4.76,.043,.053,steel)
    for(const x of pickup||van?[-1.79,1]:[-1.79,1,3.2]){
      box(x,1.68,side*1.821,.034,1.12,.034,black)
      if(x>0)round(x-.47,2.08,side*1.88,.43,.08,.115,trim)
    }
    if(pickup){
      for(let j=0;j<3;j++)box(3.42,1.48+j*.34,side*1.97,4.11,.29,.15,[0x836543,0x735538,0x996e45][j],0,0,j*.008)
      for(const x of [1.54,3.21,5.31])box(x,1.8,side*2.09,.155,1.38,.1,wing)
    }
    if(van){
      box(3,2.95,side*1.848,3.11,.86,.042,burnt?wing:0xbaa277)
      for(let j=0;j<2;j++)box(3,2.89+j*.2,side*1.878,2.51-j*.65,.065,.036,wing)
    }
    for(let j=0;j<10;j++)box(-4.68+j*.175,2.01,side*1.325,.072,.54,.054,black,0,0,-.18)
    for(const x of [-3.6,3.57]){
      const z=side*1.87,flat=x>0&&side>0&&type%2
      part(tire,x,flat?.69:.88,z,1.92,flat?1.39:1.9,2.5,rubber)
      part(disk,x,flat?.69:.88,z,1.13,1.13,.47,wing)
      part(bead,x,flat?.69:.88,z+side*.25,1.12,1.12,.95,steel)
      part(disk,x,flat?.69:.88,z+side*.29,.59,.59,.16,burnt?black:trim)
      for(let k=0;k<5;k++){
        const a=k*Math.PI*.4
        part(disk,x+.403*Math.sin(a),(flat?.69:.88)+.403*Math.cos(a),z+side*.239,.116,.116,.032,black)
      }
      if(burnt&&x<0&&side>0)continue
      const start=x<0?.05:.4,end=x<0?2.74:3.1
      arch(x,z,start,end,1.31,.93,.17,wing)
      arch(x,z+side*.47,start,end,1.29,.06,.072,steel)
    }
    part(disk,-5.05,1.85,side*1.69,.76,.76,.56,wing,0,1.57)
    part(bead,-5.34,1.85,side*1.69,.73,.73,1.44,trim,0,1.57)
    part(disk,-5.35,1.85,side*1.69,.59,.59,.05,side>0&&!burnt?0xd9c698:black,0,1.57)
    box(-4.87,1.71,side*1.44,.22,.19,.68,wing)
    box(pickup?5.56:van?4.98:5.11,1.461,side*1.33,.28,.23,.32,0x792e23)
    for(const x of [-5.16,5.16])box(x,.78,side*1.12,1.13,.17,.14,black)
  }
  round(-5.18,1.59,0,.33,1.83,2.16,trim)
  round(-5.36,1.61,0,.08,1.61,1.92,black)
  for(let j=-7;j<=7;j++)box(-5.42,1.61,j*.121,.056,1.54,.047,steel)
  box(-5.455,1.62,0,.08,1.8,.11,trim)
  for(const side of [-1,1]){
    round(side*5.56,.77,0,.26,.29,4.57,steel,0,burnt?.16:.036,burnt?.23:0)
    box(side*5.73,.76,0,.095,.4,1.29,black)
    for(let j=-2;j<=2;j++)box(side*5.79,.76,j*.19,.024,.18,.067,trim)
  }
  const g=new T.BufferGeometry()
  for(const [name,values,size] of [['position',pos,3],['normal',norm,3],['color',colors,3],['enamel',coat,1]])
    g.setAttribute(name,new T.Float32BufferAttribute(values,size))
  g.setIndex(index)
  const windows=new T.BufferGeometry()
  windows.setAttribute('position',new T.Float32BufferAttribute(panes,3))
  windows.setAttribute('edge',new T.Float32BufferAttribute(edges,1))
  windows.computeVertexNormals()
  const body={shell:g,windows}
  fleet.set(type,body)
  return body
}

export function abandoned(scene,shadows,{x,z,a,type}){
  const {shell,windows}=coachwork(type)
  const car=new T.Mesh(shell,finish),c=Math.cos(a),s=Math.sin(a)
  if(windows.attributes.position.count)car.add(new T.Mesh(windows,glazing))
  const ground=(u,v)=>altitude(x+c*u+s*v,z-s*u+c*v)
  const y=ground(0,0)
  car.rotation.set(Math.atan2(ground(0,-2)-ground(0,2),4)+(type%2?.039:0),a,
    Math.atan2(ground(4,0)-ground(-4,0),8)-(type%2?.022:0),'YXZ')
  car.position.set(x,y-(type%2?.17:.06),z)
  car.castShadow=car.receiveShadow=true
  car.name=['Berlina','Camioneta','Furgón'][type%3]
  scene.add(car)
  for(const u of [-3.6,0,3.6]){
    shadows.push([x+c*u,z-s*u,5.7,'#480700eb',.58])
    if(u)for(const v of [-1.88,1.88])shadows.push([x+c*u+s*v,z-s*u+c*v,1.72,'#160500ff',.72])
  }
}
