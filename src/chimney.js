import * as T from 'three'
import {wear} from './patina.js'
import {random} from './world.js'
import {deepenShade} from './shade.js'

const cache=new Map()
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.96})
finish.onBeforeCompile=s=>{
  deepenShade(s,.42)
  s.uniforms.erosion={value:wear}
  const vary='varying vec3 stackP; varying vec2 stainSeed; varying float ash;\n'
  s.vertexShader='attribute float deposit;'+vary+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    stackP=position; ash=deposit;
    stainSeed=fract(modelMatrix[3].xz*vec2(.049,.123));
  `)
  s.fragmentShader=vary+'uniform sampler2D erosion;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvRock=vec2(stackP.x+.78*stackP.z,stackP.y-.46*stackP.z)*.31+stainSeed;
    vec3 mottle=texture2D(erosion,uvRock*.57).rgb;
    vec3 grit=texture2D(erosion,uvRock*2.76).rgb;
    float run=texture2D(erosion,uvRock*vec2(2.19,.38)).r;
    float soot=smoothstep(.506,.735,.47*run+.36*mottle.r+.17*grit.g+.213*ash);
    float salt=smoothstep(.58,.69,mottle.g*.33+grit.g*.43+grit.b*.24);
    float pits=smoothstep(.57,.71,.68*grit.g+.32*grit.b);
    diffuseColor.rgb*=(.32+1.23*grit.b)*(.39+1.21*mottle.g)*(1.-.52*pits);
    diffuseColor.rgb=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb)*vec3(.91,.85,.71),salt*.53);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.113,.132,.154),soot);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.019,.016,.013)*grit.r,ash*ash*.77);
  `)
}

const brickColors=[
  [0xa36145,0x965139,0x894b38,0x774535,0xb37d5c],
  [0x88786a,0xa3927b,0x8b6a55,0x6b5c50,0x996349],
  [0x754135,0x803c2a,0x8a5039,0x9e6347,0x624536]
]
const tint=(c,f)=>new T.Color(c).multiplyScalar(f)
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

function build(style,damaged,slope){
  const r=random(34172+style*7933)
  const vertices=[],colors=[],indices=[],deposits=[]
  const single=style===1||style===4||style===7
  const w=single?.84:1.19,d=.82+r()*.106
  const courses=23+style%4,step=.248
  const base=-2,top=base+courses*step
  const palette=brickColors[style%3]
  let potHeight=0

  function vertex(p,c){
    vertices.push(...p);colors.push(c.r,c.g,c.b)
    const y=p[1]-top
    // Soot follows the mouth, with a lighter stain on the crown and down
    // the windward face. Preserve the deep black of the flue below its lip.
    deposits.push(potHeight?Math.max(0,(y-.322)/potHeight)**2:
      Math.max(0,Math.min(.49,.35+y*.23)))
    return vertices.length/3-1
  }
  function triangle(a,b,c,color){
    indices.push(vertex(a,color),vertex(b,color),vertex(c,color))
  }
  function quad(a,b,c,d,low,high=low){
    const i=vertex(a,low)
    vertex(b,low);vertex(c,high);vertex(d,high)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  // Walk clockwise as seen from below, starting at the street side.
  function band(a,b,c1,c2=c1){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      quad(a[i],a[j],b[j],b[i],c1,c2)
    }
  }
  function rim(y,x,z,cut=.055){
    return [[-x+cut,y,z],[x-cut,y,z],[x,y,z-cut],[x,y,-z+cut],
      [x-cut,y,-z],[-x+cut,y,-z],[-x,y,-z+cut],[-x,y,z-cut]]
  }

  // Broken mortar follows the beds, occasionally cutting through a brick.
  // Coordinates stay on each individual face, even when it is recessed.
  function crack(a,b,c,d,u,v,du,dv,size){
    const at=(x,y)=>mix(mix(a,b,x),mix(d,c,x),y)
    const origin=new T.Vector3(...a)
    const n=new T.Vector3(...b).sub(origin).cross(new T.Vector3(...d).sub(origin))
      .normalize().multiplyScalar(.012)
    function point(x,y){
      const p=at(x,y)
      return [p[0]+n.x,p[1]+n.y,p[2]+n.z]
    }
    const char=new T.Color(0x241b17)
    let last
    for(let j=0;j<=7;j++){
      const t=j/7,x=u+t*du+(j&&j!==7?(r()-.5)*.097:0),y=v+t*dv
      const width=size*(1-.6*t)
      const pair=[point(x-width,y),point(x+width,y)]
      if(last)quad(pair[0],pair[1],last[1],last[0],char)
      last=pair
    }
  }

  // Mortar core and staggered courses, including a projecting brick crown.
  const mortar=new T.Color(0x796b59)
  band(rim(base,w-.025,d-.025),rim(top,w-.025,d-.025),mortar)
  const split=.13+r()*.58
  for(let j=0;j<courses;j++){
    const y=base+step*j
    const ledge=j>=courses-2?(j===courses-1?.117:.071):0
    const row=rim(y,w+ledge,d+ledge,.012)
    if(ledge)band(row,row.map(([x,y,z])=>[x,y+step,z]),tint(mortar,.58))
    for(let face=0;face<4;face++){
      const a=row[face*2],b=row[face*2+1],nx=a[2]-b[2],nz=b[0]-a[0]
      const length=Math.hypot(nx,nz),count=face%2||single?3:4
      const shift=(j+face)%2?.5:0
      for(let i=0;i<count+shift;i++){
        const joint=.011+r()*.009
        const l=i===0?-.017:(i-shift)/count+joint/length
        const h=i+1-shift>=count?1.017:(i+1-shift)/count-joint/length
        const depth=.014+r()*.045,chip=r()<.29?.035+r()*.068:.01+r()*.018
        const col=tint(palette[Math.floor(r()*palette.length)],(.77+r()*.49)*(j===courses-3?.56:1))
        function p(u,v,out=depth){
          const [x,,z]=mix(a,b,u)
          return [x+nx*out/length,y+v,z+nz*out/length]
        }
        const cap=step-.009-r()*.022
        const bl=p(l,.01+r()*.016),br=p(h,.008+r()*.011),tr=p(h,cap-chip),tl=p(l,cap+r()*.024-.012)
        const edge=p(h-chip/length,cap)
        quad(bl,br,tr,tl,tint(col,.7),col)
        triangle(tl,tr,edge,col)
        quad(tl,edge,p(h-chip/length,cap+.006,-.034),p(l,cap+.006,-.034),tint(col,1.26))
        quad(tr,p(h,cap-chip,-.034),p(h-chip/length,cap,-.034),edge,tint(col,1.13))
        quad(p(l,.01,-.034),bl,tl,p(l,cap,-.034),tint(col,.76))
        quad(br,p(h,.01,-.034),p(h,cap-chip,-.034),tr,tint(col,.7))
        if((face===0||face===3)&&j>courses-9&&j<courses-1){
          const u=(split+.024*Math.sin(j*1.7)-l)/(h-l)
          if(u>.12&&u<.83)crack(bl,br,tr,tl,u,.99,(r()-.5)*.22,-.99,.034)
        }
      }
    }
  }

  // A lead apron folds out onto the roof, following its pitch.
  const sheet=(pad,dy)=>rim(0,w+pad,d+pad,.09).map(([x,,z])=>[x,1.03-(2+z)*slope+dy,z])
  const lead=new T.Color(0x534f46)
  band(sheet(.33,.03),sheet(.091,.13),tint(lead,.47),lead)
  band(sheet(.091,.13),sheet(.091,.39),lead,tint(lead,.71))
  band(sheet(.091,.39),sheet(0,.4),tint(lead,1.3))

  const stone=new T.Color(style%2?0x9c8970:0x857362)
  const seat=rim(top-.07,w+.14,d+.14,.095)
  const skirt=rim(top+.047,w+.215,d+.215,.083)
  const edge=rim(top+.238,w+.196,d+.196,.12)
  const crown=rim(top+.327,w+.116,d+.116,.13)
  for(let i=0;i<8;i++)edge[i][1]-=r()*(i===1?.134:.061)
  band(seat,skirt,tint(stone,.34),tint(stone,.76))
  band(skirt,edge,stone);band(edge,crown,tint(stone,1.14),stone)
  for(let i=0;i<crown.length;i++)triangle(crown[i],crown[(i+1)%8],[0,top+.336,0],stone)
  crack(skirt[0],skirt[1],edge[1],edge[0],split,1,.07,-1,.006)

  // Continuous profile from bedding mortar over the rolled clay lip, then
  // down the inside of the flue. A broken lip cuts both walls at once.
  function pot(x,radius,height,broken,profile){
    potHeight=height
    const n=profile===2?10:24,tilt=(r()-.5)*.124,offset=r()*6.28
    const clay=new T.Color([0xb76a44,0x955434,0x896552,0x734130][profile])
    const coal=new T.Color(0x181614)
    const teeth=Array.from({length:n},(_,k)=>{
      const angle=k*2*Math.PI/n
      const bite=broken?Math.max(0,Math.cos(angle-offset)-.38)*(.54+r()*.46):0
      return [Math.sin(angle),Math.cos(angle),bite+r()*.035,.974+r()*.053]
    })
    let last,shade
    function ring(level,width,color,damage=0){
      const ring=teeth.map(([sin,cos,bite,f])=>{
        const y=level-bite*damage*Math.min(1,(height-.79)*1.7)
        return [x+radius*width*sin*f+tilt*y,top+.322+y,radius*width*cos*f]
      })
      if(last)band(last,ring,shade,color)
      last=ring;shade=color
    }
    const flare=[.78,.98,.85,.88][profile]
    ring(.0,1.25,tint(stone,.46))
    ring(.102,1.13,tint(stone,.91))
    ring(.171,.991,tint(clay,.61))
    ring(.223,1.036,tint(clay,1.09))
    ring(.287,.953,clay)
    if(profile===0||profile===3){
      ring(.373,.885,tint(clay,.71))
      ring(.405,.981,clay)
      ring(.463,.969,tint(clay,1.18))
    }
    ring(height*.54,flare,clay,.23)
    const lip=profile===2?.05:profile===3?.21:.135
    ring(height-.247,flare,tint(clay,.79),.82)
    ring(height-.193,flare+lip*.86,tint(clay,.71),.91)
    ring(height-.075,flare+lip,tint(clay,.95),1)
    ring(height,flare+lip*.77,tint(clay,.79),1)
    ring(height-.012,flare-.091,tint(clay,.29),1)
    ring(height-.053,flare-.13,tint(coal,1.8),1)
    ring(.22,flare-.14,tint(coal,.18))
    for(let i=0;i<n;i++)triangle(last[i],last[(i+1)%n],[x,top+.43,0],tint(coal,.06))
  }
  if(single)pot(0,.593,1.37+r()*.48,damaged,style%4)
  else{
    pot(-.555,.464,1.48+r()*.34,style===6,style%4)
    pot(.555,.445,1.1+r()*.29,damaged||style===3,(style+1)%4)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('deposit',new T.Float32BufferAttribute(deposits,1))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}

export function chimney(type,stage,variant,peak,slope){
  const style=(type*3+variant)%8,key=[style,stage,slope].join()
  if(!cache.has(key))cache.set(key,build(style,stage===1,slope))
  const mesh=new T.Mesh(cache.get(key),finish)
  const settle=(1-121/280)*(.58+.23*Math.cos(type-3.63)+.12*Math.sin(1.28))
  mesh.position.set(-11+.015*peak*Math.cos(type*7)+.038*Math.sin(peak*.86),peak-settle,2)
  mesh.rotation.z=.014*Math.sin(style*3.8)
  mesh.name='Chimenea'
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
