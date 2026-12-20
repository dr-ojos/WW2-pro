import * as T from 'three'
import {random} from './world.js'

// Copy only the outside face, after cutting the windows and sloping gables.
// Both layers share the wall material, the building deformation and draw call.
// The recessed course remains visible wherever the render has fallen off.
export function coatWall(g,axis,side,barn,bucket){
  const {position,normal}=g.attributes
  const face=[]
  for(let i=0;i<position.count;i++)if(normal.getComponent(i,axis)*side>.99)face.push(i)
  const skin=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(g.attributes)){
    const copy=new T.BufferAttribute(new Float32Array(face.length*attr.itemSize),attr.itemSize)
    face.forEach((v,i)=>copy.copyAt(i,attr,v))
    skin.setAttribute(name,copy)
  }
  const ids=[]
  for(const index of g.index.array)if(face.includes(index))ids.push(face.indexOf(index))
  skin.setIndex(ids)
  const depth=new Float32Array(position.count),kind=barn?2:1
  face.forEach(i=>depth[i]=-kind)
  // Box corners are split for flat normals. Bring the returns back with
  // the brickwork so a joint never shows through a bare patch.
  const outside=position.getComponent(face[0],axis)
  for(let i=0;i<position.count;i++){
    if(position.getComponent(i,axis)===outside)position.setComponent(i,axis,outside-side*.078)
  }
  g.setAttribute('coat',new T.BufferAttribute(depth,1))
  skin.setAttribute('coat',new T.Float32BufferAttribute(new Float32Array(face.length).fill(kind),1))
  bucket.push(skin)
}

// A shared, seamless fracture mask. Branches taper and break off, unlike
// a noise threshold which tends to close every crack into a loop.
function fractures(){
  const size=1024,r=random(41852),data=new Uint8Array(size*size)
  function mark(x,y,width){
    for(let j=Math.floor(y-width);j<=Math.ceil(y+width);j++)
      for(let i=Math.floor(x-width);i<=Math.ceil(x+width);i++){
        const id=((j+size)%size)*size+(i+size)%size
        const strength=Math.max(0,Math.min(1,width+.35-Math.hypot(x-i,y-j)))
        data[id]=Math.max(data[id],strength*255)
      }
  }
  function split(x,y,direction,length,width,order){
    let angle=direction
    for(let t=0;t<length;){
      angle+=(direction-angle)*.24+(r()-.5)*.99
      const a=angle+(r()-.5)*.92
      const step=2+r()*9,dx=Math.cos(a),dy=Math.sin(a)
      for(let f=0;f<step;f+=.61)mark(x+dx*f,y+dy*f,width*(1-.76*t/length))
      x+=step*dx;y+=step*dy;t+=step
      if(order&&r()<.105)split(x,y,a+(r()<.5?-1:1)*(.5+r()*.76),length*(.13+r()*.36),width*.62,order-1)
    }
  }
  for(let i=0;i<31;i++){
    const x=r()*size,y=r()*size,angle=.36+r()*2.44
    split(x,y,angle,65+r()*146,1.13+r()*.83,2)
    split(x,y,angle+Math.PI,36+r()*91,.84+r()*.49,1)
  }
  const map=new T.DataTexture(data,size,size,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
export const fissures=fractures()

// Face UVs are saved before applying the grain or rotating a sash. Fade the
// bevel with distance to avoid outlining each plank at tactical zoom.
export function joineryEdges(s){
  s.vertexShader='attribute vec2 faceCoord; varying vec2 edgeCoord;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    edgeCoord=faceCoord;
  `)
  s.fragmentShader='varying vec2 edgeCoord;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 footprint=max(fwidth(edgeCoord),vec2(.0001));
    vec2 bevelWidth=min(vec2(.24),footprint*1.75);
    vec2 lip=1.-smoothstep(vec2(0.),bevelWidth,edgeCoord);
    vec2 bevel=1.-smoothstep(vec2(0.),bevelWidth,1.-edgeCoord);
    float strength=1.-smoothstep(.24,.67,max(footprint.x,footprint.y));
    diffuseColor.rgb*=1.+strength*(.61*max(lip.x,bevel.y)-.48*max(lip.y,bevel.x));
  `)
}

// The two layers evaluate the same moisture front and fracture field.
// A chipped edge reveals grey render before the deeper clay courses.
export const wallColor=`
  vec2 faceUV=uvStone*vec2(.056,.069)+seedUV;
  vec3 lime=texture2D(weather,faceUV*1.87).rgb;
  vec3 sand=texture2D(weather,faceUV*6.4).rgb;
  float fracture=texture2D(faults,uvStone/27.+seedUV+vec2(.13,.19)*sign(localN.x+localN.z)).r;
  float washLine=1.92+3.41*(patchy.r-.45)+1.26*(lime.r-.5)+.52*(grit.g-.5);
  float rising=1.-smoothstep(washLine-.66,washLine+.61,yWall);
  float bloom=1.-smoothstep(.03,.41,abs(yWall-washLine-.26+.21*sand.g));
  float salt=bloom*smoothstep(.43,.69,sand.g);
  wetness=clamp(wetness*.68+.58*rising,0.,1.);
  float barn=step(1.5,abs(layer));
  float damage=.47*patchy.r+.35*lime.r+.13*grit.g+.05*sand.g
    +.055*rising+.053*drain+.044*fracture+.052*(lot-.5)+.143*barn-.017;
  float mortarLoss=smoothstep(.551,.581,damage);
  float paintLoss=smoothstep(.507,.536,damage);
  float chipping=1.-smoothstep(.001,.023,abs(damage-.551));
  vec3 pigment=mix(vec3(.69,.86,.97),vec3(1.24,1.025,.79),lot);
  vec3 chalk=mix(aged,vec3(dot(aged,vec3(.26,.61,.13))),.48)*pigment;
  vec3 render=vec3(.265,.215,.167)*(.32+grit.b+lime.g*.36);
  aged=mix(chalk,mix(chalk*.76,render,.57),paintLoss);
  aged=mix(aged,render,mortarLoss);
  aged*=1.+chipping*.29-.47*smoothstep(.572,.588,damage);
  float heightWall=.008*(1.-paintLoss)+.021*(1.-mortarLoss)+.004*sand.g;
  float baseLayer=1.-step(-.5,layer);
  if(layer<-.5){
    // Uneven running bond, recessed joints and warmer faces where
    // the lime coat broke away. Keep courses aligned across wall cuts.
    vec2 block=uvStone/vec2(.71,.287)+seedUV;
    block+=vec2(.089,.154)*(lime.rg-.5)+.034*(sand.rg-.5);
    block.x+=.5*mod(floor(block.y),2.);
    float kiln=fract(sin(dot(floor(block),vec2(7.53,51.87)))*973.7);
    vec2 cell=fract(block);
    vec2 margin=min(cell,1.-cell)*vec2(.71,.287);
    float d=min(margin.x,margin.y)-.009*grit.g-.006*kiln;
    float brick=smoothstep(.004,.032,d);
    vec3 grain=texture2D(undercoat,brickUV).rgb;
    vec3 fired=mix(vec3(.187,.073,.042),vec3(.42,.186,.081),kiln);
    fired*=.34+grain*.84+grit.r*.53+sand.b*.28;
    vec3 joint=vec3(.151,.122,.087)*(.49+grit.b);
    aged=mix(joint,fired,brick)*(.78+.32*lime.r);
    aged=mix(aged,render,smoothstep(.51,.71,grit.g*.52+sand.g*.29+patchy.g*.19)*.63);
    aged*=.65+.35*smoothstep(.583,.635,damage);
    aged*=1.+.27*brick*(1.-smoothstep(.022,.055,1.-cell.y));
    heightWall=.022*brick+.007*kiln+.004*sand.r;
  }
  float fissure=fracture*smoothstep(.22,.59,lime.g+.18);
  heightWall-=.019*fissure;
  aged*=1.-.90*fissure;
  aged=mix(aged,vec3(.49,.44,.338),salt*.42);
  float algae=rising*smoothstep(.36,.69,grit.g*.62+patchy.r*.38);
  aged=mix(aged,vec3(.083,.092,.042)*(.46+grit.b),algae*.72);
  aged*=1.18;
`

export const wallNormal=`
  #include <normal_fragment_maps>
  vec3 unitFace=normalize(normal);
  vec3 brickNormal=texture2D(masonry,brickUV).rgb*2.-1.;
  normal=normalize(mix(unitFace,tbn*brickNormal,.36*baseLayer));
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 tx=cross(dy,normal),ty=cross(normal,dx);
  float area=dot(dx,tx);
  vec3 grad=dFdx(heightWall)*tx+dFdy(heightWall)*ty;
  vec3 rise=sign(area)*grad/max(abs(area),.000001);
  normal=normalize(normal-rise*(.56/(1.+length(rise))));
  if(layer>.5&&damage>.594)discard;
`
