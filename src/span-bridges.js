import * as T from 'three'
import {lumber,barkMaps} from './farm.js'
import {wear} from './patina.js'
import {sandbags} from './sandbags.js'
import {deepenShade} from './shade.js'

const bar=new T.BoxGeometry()
const stud=new T.IcosahedronGeometry(.5,0)
const pile=new T.CylinderGeometry(.46,.52,1,10)

// Keep corrosion on the same face across the web, flange and rivet heads.
function paintedIron(){
  const m=new T.MeshStandardMaterial({metalness:.39,roughness:.68,bumpMap:wear,bumpScale:.1})
  m.onBeforeCompile=s=>{
    deepenShade(s,.51)
    s.vertexShader='varying vec3 steelP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      steelP=(instanceMatrix*vec4(position,1.)).xyz;
      vBumpMapUv=(steelP.xy+steelP.z*vec2(.61,.83))*.28;`)
    s.fragmentShader='varying vec3 steelP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 pits=texture2D(bumpMap,vBumpMapUv).rgb;
      vec3 rust=texture2D(bumpMap,steelP.xy*vec2(.061,.021)+steelP.z*.017).rgb;
      float seam=1.-smoothstep(7.,10.,steelP.y);
      float flake=smoothstep(.514,.64,.52*rust.g+.48*pits.r+.08*seam);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.207,.074,.029),flake);
      diffuseColor.rgb*=.38+.83*pits.b+.42*rust.g;`)
  }
  return m
}

// The retaining fill follows the road right down to grade. Separate pieces
// prevent the buried faces breaking through the top of the sloping ramps.
function approaches({block,slope,grade},start){
  for(const sign of [-1,1])for(let i=start+1;i<96;i+=2){
    const x=sign*i,h=grade(x)
    if(i<80)block(x,h-2.45,0,2.27,4,43.8,0x826d56,slope(x))
    else for(const side of [-1,1])block(x,h-1.18,side*21.2,2.17,2.19,1.48,0x826d56,slope(x))
    if(h>4)block(x,(h-5)*.5,0,2.04,h-3,43.75,0x8b7967)
  }
}

export function steelBridge(kit){
  const {block,grade,deck,r,slope,stone,cap}=kit
  const iron=paintedIron(),blue=0x54716f,rim=0x80918a,shadow=0x30413e
  const steel=(x,y,z,w,h,d,color=blue,tilt=0,geo=bar)=>block(x,y,z,w,h,d,color,tilt,0,geo,iron)
  const rivet=(x,y,z)=>steel(x,y,z,.42,.42,.28,rim,0,stud)
  const level=grade(0)
  approaches(kit,56)
  // Plate girders below the macadam, transverse floor beams and bearings.
  steel(0,level-.75,0,112,1.38,44,shadow)
  for(let x=-56;x<=56;x+=14){
    steel(x,level-1.84,0,1.16,1.88,46,shadow)
    steel(x,level-2.79,0,1.82,.22,46,blue)
  }
  for(const sign of [-1,1]){
    block(sign*57,2.07,0,8,6.1,48,0xa89980)
    block(sign*57,5.05,0,8.7,.72,48.7,cap())
    for(const z of [-21,21])steel(sign*56,5.66,z,4.1,.56,3.8,shadow)
    for(let z=-21;z<=21;z+=2){
      steel(sign*56,deck(56,z)+.04,z,.68,.09,2.02,shadow)
      steel(sign*56.47,deck(56,z)+.05,z,.17,.1,2.02,rim)
    }
  }
  for(const side of [-1,1]){
    const z=21.4*side
    const chord=(x,y,a,b,w,d,color)=>{
      const len=Math.hypot(a-x,b-y),angle=Math.atan2(b-y,a-x)
      steel((x+a)/2,(y+b)/2,z,len+.3,w,d,color,angle)
      for(const sign of [-1,1]){
        const offset=sign*w*.48
        steel((x+a)/2-Math.sin(angle)*offset,(y+b)/2+Math.cos(angle)*offset,z,
          len+.32,w*.17,d+.62,sign>0?rim:shadow,angle)
      }
    }
    // Bowstring pony truss. Paired diagonals meet the gussets at the
    // panel points. The two trusses leave the entire overhead space clear.
    const crown=x=>level+.6+18*(1-(x/56)**2)
    chord(-56,level-.49,56,level-.49,2.64,1.48,blue)
    for(let x=-56;x<=56;x+=14){
      const y=crown(x)
      if(x<56){
        chord(x,y,x+14,crown(x+14),1.48,1.62,blue)
        if(x>-56&&x<42){
          const left=x<0?y:level,right=x<0?level:crown(x+14)
          chord(x,left,x+14,right,.76,.53,blue)
        }
      }
      if(Math.abs(x)<56)chord(x,level,x,y,1.01,.88,blue)
      for(const face of [-1,1]){
        for(const h of Math.abs(x)===56?[level]:[level,y]){
          const zz=z+face*1.16
          steel(x,h-.23,zz,3.15,2.19,.21,blue)
          for(const dx of [-1,0,1])for(const dy of [-.88,.49])rivet(x+dx,h+dy,zz+face*.14)
        }
      }
      steel(x,level-1.66,z,1.12,2.22,2.92,shadow)
    }
    // Narrow service kerbs and a low guard rail behind the open lattice.
    steel(0,level+.24,side*18.95,112,.5,2.6,0x716960)
    for(const h of [1.85,3.68])steel(0,level+h,side*20,112,.32,.36,rim)
    for(let x=-56;x<=56;x+=7)steel(x,level+1.8,side*20,.36,3.74,.4,blue)
    for(const sign of [-1,1]){
      const x=sign*59
      block(x,grade(x)+1.45,z,4.6,6.15,4.75,stone())
      block(x,grade(x)+4.58,z,5.3,.81,5.42,cap())
      block(x,grade(x)+5.1,z,4.6,.36,4.82,stone())
      steel(x,grade(x)+2.66,z+side*2.41,2.65,1.36,.11,shadow)
      for(let i=62;i<94;i+=4){
        const a=sign*i,angle=slope(a),w=4.07/Math.cos(angle)
        block(a,grade(a)-.22,z,w,1.61,2.66,stone(),angle)
        if(i%8===6)steel(a,grade(a)+1.88,z,.72,3.36,.72,shadow)
        for(const h of [1.75,3.52])steel(a,grade(a)+h,z,w,.38,.4,blue,angle)
        if(i===90)block(a,grade(a)+1.27,z,2.7,4.26,2.74,cap())
      }
      for(let i=0;i<8;i++){
        const a=sign*(62+r()*23)
        block(a,grade(a)-.88,z+side*1.06,1.24+r()*1.24,1.2,1.18,stone(),slope(a))
      }
    }
  }
}

// Saw marks and grain follow each board. The traffic and mud layers instead
// use deck coordinates so the same wheel marks run over successive boards.
function wetOak(){
  const wood=lumber.clone()
  wood.onBeforeCompile=s=>{
    lumber.onBeforeCompile(s)
    deepenShade(s,.48)
    s.uniforms.patina={value:wear}
    s.vertexShader='varying vec3 spanP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      spanP=(instanceMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader='uniform sampler2D patina;varying vec3 spanP;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 fleck=texture2D(patina,spanP.xz*.24).rgb;
      vec3 stain=texture2D(patina,spanP.xz*vec2(.012,.033)).rgb;
      float line=abs(abs(spanP.z+.31*sin(spanP.x*.14))-4.8);
      float wheel=1.-smoothstep(.64,2.76,line+.48-fleck.g);
      float ends=smoothstep(45.,68.,abs(spanP.x));
      float mud=smoothstep(.54,.71,.29*fleck.g+.71*stain.r+.17*ends+.07*wheel);
      float wet=1.-smoothstep(.42,3.78,spanP.y+fleck.r);
      diffuseColor.rgb*=vec3(1.12,1.04,.94)*(.24+1.41*stain.b+.36*fleck.b)*(1.-.48*wet);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.066,.052,.04)*(.41+fleck.b),mud*.86);
      diffuseColor.rgb*=1.-.49*wheel;
      roughnessFactor=clamp(.86-.22*wheel-.31*wet+.12*stain.g,.33,1.);`)
  }
  return wood
}

export function timberBridge(kit){
  const {block,grade,slope,r,wake,add}=kit
  const wood=wetOak(),bark=new T.MeshStandardMaterial({...barkMaps,roughness:.95})
  const nails=new T.MeshStandardMaterial({color:0x443d32,metalness:.47,roughness:.73})
  const nail=(x,y,z)=>block(x,y,z,.29,.12,.29,0xffffff,0,0,stud,nails)
  const oak=()=>[0xc4a583,0xcfb89d,0xaea08d,0xe0c5a6,0xc2aa8b][Math.floor(r()*5)]
  const beam=(x,y,z,w,h,d,tint=oak(),tilt=0,yaw=0)=>block(x,y,z,w,h,d,tint,tilt,yaw,bar,wood)
  const floor=grade(0)
  approaches(kit,60)
  // Low sacks partly cover the exposed edge of the crossing at each end.
  for(const [x,z] of [[-49,18.62],[44,-18.73]]){
    const row=sandbags({x,z},0,true)
    row.rotation.y=Math.PI/2
    row.position.set(x,floor+.02,z)
    row.scale.set(1.27,1.44,.89)
    add(row)
  }
  // Six lines of stringers and closely spaced pile bents. Batter the outside
  // piles and lash the cap beams together with diagonal wind bracing.
  for(const z of [-20,-12,-5,5,12,20])beam(0,floor-1.52,z,121,1.94,2.15,0x887564)
  for(let x=-60;x<=60;x+=15){
    beam(x,floor-2.94,0,2.34,1.03,47.6,0xb3a38d)
    for(const z of [-22,-13,-5,5,13,22]){
      const d=1.66+r()*.5
      block(x,1.38,z,d,5.24,d,0x84765f,0,0,pile,bark,z*.005)
    }
    for(const side of [-1,1]){
      if(x<60){
        for(const dx of [-1,1])beam(x+7.5,1.96,(22+dx*.46)*side,15.88,.63,.49,0x98836b,dx*.235)
      }
      if(Math.abs(x)<60)wake(x,23*side)
    }
  }
  // Uneven cross boards. A dark bed shows through the gaps, well below
  // the two longitudinal wheelways. Offset joints in neighbouring boards.
  for(let i=-32;i<32;i++){
    const x=(i+.5)*2,h=grade(x),tilt=slope(x)
    const extent=22.46+r()*.74
    beam(x,h-.38+r()*.046,r()*.56-.28,1.91+r()*.06,.79,extent*2,oak(),tilt,(r()-.5)*.007)
    for(const sign of [-1,1]){
      for(const a of [12,19])nail(x,h+.08,sign*(a+r()*.23))
    }
  }
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const z=side*(2.41+j*1.62)
      for(let a=-64;a<64;){
        const b=Math.min(64,a+14+r()*10)
        const x=(a+b)/2
        beam(x,floor+.079,z,b-a-.11,.153,1.57,r()<.19?0xffe7c6:oak())
        for(const edge of [a+.48,b-.48])nail(edge,floor+.17,z)
        a=b
      }
    }
    // Wheel stops and field-built rails with a damaged bay on either side.
    const breach=side>0?-24:36
    for(let x=-60;x<=60;x+=12){
      const z=side*21.64
      const broken=x===breach,h=broken?1.75:4.58+r()*.79
      beam(x,floor+h*.5-.75,z,1.04,h,1.22,oak(),(r()-.5)*(broken?.42:.08))
      if(x===60)continue
      beam(x+6,floor+.53,side*20,11.87,1,1.27,0x99836b)
      if(x===breach||x+12===breach){
        beam(x+6,floor+2.22,side*21,12.59,.69,.44,oak(),x===breach?.23:-.23)
        continue
      }
      for(const dy of [1.84,3.72])beam(x+6,floor+dy,side*21,12.07,.59,.38,oak(),r()*.012-.006)
    }
    for(const sign of [-1,1]){
      // Stacked sleepers retain the earthen approach, with driven stakes
      // and a few blunt pale ends to mark the edge of the crossing.
      for(let i=0;i<3;i++){
        const x=sign*(66+i*10),a=slope(x)
        for(let j=0;j<6;j++){
          const y=grade(x)+.28-j*1.13
          if(y< -1)break
          beam(x,y,side*21.6,10.24/Math.cos(a),1.1,1.53,oak(),a)
        }
        const h=grade(x)+2.5
        block(x,h*.5-1,side*22.65,1.47,h,1.47,0xb69b77,0,0,pile,bark)
        beam(x,grade(x)+1.57,side*22.65,1.11,.26,1.12,0xf9ebc4)
      }
    }
  }
}
