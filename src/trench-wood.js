import {mouthWidth,mouthRise} from './trench-line.js'
import * as T from 'three'
import {altitude,random} from './world.js'
import {wear} from './patina.js'
import {timberMaps,barkMaps} from './farm.js'

// Wetness follows the waterline, while chips, grain and stains stay attached
// to the piece. Keep a rough surface even in the dampest patches.
function weathered(maps,log){
  const material=new T.MeshStandardMaterial({...maps,roughness:1,vertexColors:true})
  material.customProgramCacheKey=()=>log?'trench-post':'trench-board'
  material.onBeforeCompile=s=>{
    s.uniforms.stains={value:wear}
    s.vertexShader='attribute vec2 surface;varying vec2 wood;varying vec3 localP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      wood=surface;
      localP=position+modelMatrix[3].xyz;
    `)
    s.fragmentShader='uniform sampler2D stains;varying vec2 wood;varying vec3 localP;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 dirt=texture2D(stains,(localP.xz+localP.y*vec2(.27,.56))*.118).rgb;
      vec3 fibre=texture2D(stains,vMapUv*vec2(6.3,.68)).rgb;
      float low=1.-smoothstep(.05,1.54,wood.x+.63*(dirt.g-.5));
      vec3 grit=texture2D(stains,localP.xz*.69+localP.y*vec2(.51,.23)).rgb;
      float damp=smoothstep(.39,.73,dirt.r+.126*low+.38*(fibre.g-.5)+.42*(grit.r-.5));
      float mud=smoothstep(.578,.717,dirt.g*.47+dirt.b*.25+grit.g*.28+.105*low);
      float spatter=smoothstep(.65,.77,grit.b*.68+grit.g*.32);
      ${log?`
        float radius=length(vMapUv-.5)+.029*(dirt.b-.5);
        vec3 end=vec3(.242,.146,.079)*(.79+.16*sin(radius*78.)+.27*dirt.g);
        end*=1.-.67*smoothstep(.37,.49,radius);
        diffuseColor.rgb=mix(diffuseColor.rgb,end,wood.y);
      `:`
        diffuseColor.rgb*=1.34;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.183,.083),wood.y*.81);
        diffuseColor.rgb*=1.-.52*smoothstep(.67,.76,fibre.g);
      `}
      diffuseColor.rgb*=.57+1.02*fibre.b;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.47,.52),damp);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.047,.032,.021)*(.31+grit.b),max(mud*.89,spatter*.81));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.97,.545,damp*(1.-mud))+.028*(fibre.g-.5);
    `)
  }
  return material
}
const boards=weathered(timberMaps,false),posts=weathered(barkMaps,true)
const plank=new T.BoxGeometry(1,1,1,3,1,7)
const trunk=new T.CylinderGeometry(.44,.52,1,12,2)

// Bake the irregular pieces into two meshes per line, with hard edges on
// split ends. All faces sharing a cut use the same fracture profile.
function batch(b,originY,template,material){
  const pos=[],uv=[],colors=[],surface=[],indices=[]
  const {position:p,normal:n}=template.attributes
  function add(tint,deform){
    const first=pos.length/3
    for(const i of template.index.array)indices.push(first+i)
    for(let i=0;i<p.count;i++){
      const [x,h,z,u,v,shade,cut]=deform(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i))
      const dx=x+b.xAt(b.z+z)-b.x
      pos.push(dx,altitude(b.x+dx,b.z+z)-originY+h,z)
      uv.push(u,v);surface.push(h,cut)
      colors.push(tint.r*shade*255,tint.g*shade*255,tint.b*shade*255)
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true))
    g.setAttribute('surface',new T.Float32BufferAttribute(surface,2))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices);g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
  return {add,finish}
}

export function trenchWood(group,b,nail){
  const r=random(Math.round(971*b.x+4723*b.z)),vary=a=>(r()*2-1)*a
  const planks=batch(b,group.position.y,plank,boards)
  const logs=batch(b,group.position.y,trunk,posts)
  const wood=[0xe0c29b,0xcac0aa,0xb69375,0xe6d4ae,0xb8b3a0,0xd5af89]
  const tint=()=>new T.Color(wood[Math.floor(r()*wood.length)]).multiplyScalar(.77+vary(.21))
  const point=new T.Vector3(),rotation=new T.Euler()
  function board(x,y,z,length,width,thickness,yaw,roll,pitch,broken=0,fasten=false,wall=0){
    const u=.117+.111*Math.floor(r()*8),v=r(),bow=vary(.105),twist=vary(.18)
    const cuts=Array.from({length:8},()=>r()**1.5)
    const depth=Math.min(.81,length*.35)
    rotation.set(roll,yaw,pitch,'YXZ')
    function place(a,h,c){
      const lift=bow*(1-4*a*a)+twist*a*c
      return point.set(a*length,h*thickness+lift,c*width).applyEuler(rotation)
    }
    planks.add(tint(),(a,h,c,nx,ny)=>{
      const split=broken*a>.49
      const chip=cuts[Math.round((c+.5)*7)]
      const notch=split?depth*chip:.06*chip
      const along=a-Math.sign(a)*notch*(2*a)**4/length
      const across=c*(1+.059*Math.sin(a*12+v*19))
      const q=place(along,h,across)
      const shade=(ny<0 ? .48 : ny>0 ? 1 : .71)*(1-.26*Math.abs(c))
      return [x+q.x+wall*mouthWidth(b,wall,z+q.z),y+q.y,z+q.z,u+(c+h*.2)*.092,v+along*length*.14,shade,split?(nx?1:.39):0]
    })
    if(fasten)for(const side of [-1,1]){
      if(r()<.15)continue
      const q=place(side*(broken===side ? .18 : .34),.51,vary(.17))
      nail(x+q.x,y+q.y,z+q.z,.135)
    }
  }
  function post(x,z,height,diameter,side,brace){
    x+=side*mouthWidth(b,side,z)
    height*=mouthRise(b,z)
    const u=r(),v=r(),lean=vary(.21),drift=vary(.19),bent=vary(.11)
    const snapped=r()<(brace ? .24 : .31),slant=vary(.29)
    const cuts=Array.from({length:12},()=>snapped?r()**1.6*height*.43:r()*.055)
    logs.add(tint(),(a,h,c,nx,ny)=>{
      const f=h+.5,angle=Math.atan2(a,c),cap=ny>0
      const index=(Math.round(angle*6/Math.PI)+12)%12
      const scale=diameter*(1+.069*Math.sin(angle*5+u*31+f)+.041*Math.cos(7*angle))
      const px=x+lean*f+bent*Math.sin(f*Math.PI)+a*scale
      const pz=z+drift*f+c*scale
      const cut=a===0&&c===0?(snapped ? .23*height : 0):cuts[index]
      const y=-.16+(height+.16)*f+f**4*(slant*a-cut)
      return [px,y,pz,cap ? .5+a : u+angle*.076,cap ? .5+c : v+f*height*.21,.55+.46*f,cap?1:0]
    })
    if(brace)for(const f of [.31,.61]){
      if(snapped&&f>.5)continue
      nail(x+lean*f+bent*Math.sin(f*Math.PI)-side*.48*diameter,-.16+(height+.16)*f,z+drift*f,.18)
    }
  }

  // Duckboards settle independently. A snapped tread has two splintered
  // ends, one still fixed in place and the other sinking into the mud.
  for(let start=-b.end-.88;start<b.end+.55;){
    const step=.98+vary(.18),z=start+step*.5,w=step-.075-r()*.076
    start+=step
    const entry=1-T.MathUtils.smoothstep(b.end-Math.abs(z),-1.15,3.6)
    const x=.19*b.face+vary(.27+entry*.48),y=.29+vary(.052)-.36*entry,length=4.6+vary(.56)-entry*1.35
    if(entry>.32){
      board(x,y,z,length,w,.2,vary(.27),vary(.18),vary(.07),r()<.5?-1:1)
      continue
    }
    if(r()<.18){
      const split=vary(.69)
      for(const side of [-1,1]){
        const len=length*.5-side*split
        board(x+split+side*len*.5,y+vary(.055),z,len,w,.224,vary(.125),vary(.16),side*.098,-side,true)
      }
    }else board(x,y,z,length,w,.21+vary(.04),vary(.059),vary(.18),vary(.042),r()<.29?(r()<.5?-1:1):0,true)
  }
  for(const side of [-1,1]){
    const front=side===b.face
    for(let row=0;row<(front?4:2);row++){
      const end=b.end-(front?1.42:1.98)-row*(front?.86:1.28)+vary(.26)
      for(let start=-end;start<end-.5;){
        const length=end-start<7.6?end-start:4.9+r()*1.96
        board(side*(3.68+vary(.065)),.25+row*.52+vary(.048),start+length*.5,
          length+.1,.51+vary(.042),.396,-Math.PI/2+vary(.023),side*Math.PI/2+vary(.13),vary(.033),
          start===-end?-1:start+length>=end-.01?1:r()<.29?(r()<.5?-1:1):0,false,side)
        start+=length
      }
    }
    for(let j=2.9-b.end;j<=b.end-2;j+=4)post(side*(3.11+vary(.085)),j+vary(.43),(front?2.38:1.28)+vary(.23),.72+vary(.12),side,true)
    for(let j=1.26-b.end;j<=b.end-1;j++)post(side*(4.22+vary(.09)),j+vary(.09),(front?2.21:1.18)+vary(front ? .2 : .29),1+vary(.14),side,false)
  }
  // Ladder rails lean against the rear wall. The rungs stay seated on them.
  for(const dz of [-1.4,1.4])board(-3.1*b.face,1.11,b.end-6.2+dz,3,.32,.32,0,0,Math.PI/2+.41*b.face)
  for(let i=0;i<5;i++)board((-2.45-i*.28)*b.face,.43+i*.48,b.end-6.2,3.13,.29,.19,
    -Math.PI/2+vary(.026),vary(.11),vary(.029))
  group.add(planks.finish(),logs.finish())
}
