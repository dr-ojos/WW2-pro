import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import stoneColor from '../assets/rock_01_diff.jpg'
import stoneNormal from '../assets/rock_01_nor_gl.jpg'
import stoneArm from '../assets/rock_01_arm.jpg'
import {bocage,random,river,H,lane} from './world.js'
import {winter,desert,front} from './theaters.js'
import {deepenShade} from './shade.js'
import {wear} from './patina.js'

// Same bank profile for the current, stone placement and shell impacts.
// At tight bends the painted river used to be wider than the impassable bed.
export const gradient=z=>(river(z+1)-river(z-1))*.5
export function bankWidth(z,side){
  if(bocage)return bocage.plain.width(z,side)
  const slope=gradient(z),s=side>0?4.9:1.7
  return 45+8*slope*slope+2.35*Math.sin(z*.061+s)+1.37*Math.sin(z*.157+s*1.7)
    +.73*Math.sin(z*.31+s*2.3)+.4*Math.sin(z*.69+s*3.1)
}

// Intersect a rounded body with a few tilted fracture planes. Weld the
// seams first so the normal remains continuous over worn corners.
function boulder(seed,detail){
  const r=random(seed),sphere=new T.IcosahedronGeometry(1,detail)
  sphere.deleteAttribute('normal');sphere.deleteAttribute('uv')
  const geo=mergeVertices(sphere),p=geo.attributes.position
  const cuts=Array.from({length:7},(_,j)=>{
    const a=j*2.4+r()
    return new T.Vector3(Math.cos(a),r()*1.65-.73,Math.sin(a)).normalize().multiplyScalar(1.04+r()*.58)
  })
  const shape=.56+r()*.41,tilt=r()*.44-.22,phase=r()*7
  const v=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    const {x,y,z}=v
    const edge=Math.pow(Math.abs(x)**(2/shape)+Math.abs(y)**(2/shape)+Math.abs(z)**(2/shape),shape*.5)
    let limit=Math.max(edge,(y+x*tilt)*1.24)
    for(const n of cuts)limit=Math.max(limit,v.dot(n))
    const split=Math.abs(x+.51*z+.26*y+.16*Math.sin(5*y+phase))
    const chips=.064*Math.sin(5*x+phase)*Math.cos(z*6-y*5)+.039*Math.sin(11*z+7*x+phase)
    v.multiplyScalar((.5+chips*.67-.046*Math.max(0,1-6*split))/limit)
    p.setXYZ(i,v.x+tilt*v.y,v.y,v.z)
  }
  geo.computeVertexNormals()
  return geo
}

function stoneMaterial(){
  const loader=new T.TextureLoader()
  function tile(url){
    const map=loader.load(url)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=4
    return map
  }
  const albedo=tile(stoneColor),relief=tile(stoneNormal),arm=tile(stoneArm)
  albedo.colorSpace=T.SRGBColorSpace
  const material=new T.MeshStandardMaterial({roughness:1})
  material.onBeforeCompile=s=>{
    deepenShade(s,.54)
    Object.assign(s.uniforms,{granite:{value:albedo},relief:{value:relief},mineral:{value:arm},stain:{value:wear}})
    const head='varying vec3 stoneP; varying vec2 stoneBase;\n'
    s.vertexShader=head+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      stoneP=(instanceMatrix*vec4(position,1.)).xyz;
      stoneBase=vec2(position.y,instanceMatrix[3].x*.29+instanceMatrix[3].z*.52);
    `)
    s.fragmentShader=head+`
      uniform sampler2D granite,relief,mineral,stain;
      vec3 rockSample(sampler2D tex,vec3 p,vec3 w){
        return texture2D(tex,p.zy).rgb*w.x+texture2D(tex,p.xz).rgb*w.y+texture2D(tex,p.xy).rgb*w.z;
      }
    `+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec3 n=transformDirectionByInverseViewMatrix(normal,viewMatrix);
      vec3 w=pow(abs(n),vec3(5.));
      w/=max(.0001,dot(w,vec3(1.)));
      vec3 p=stoneP*.092+fract(stoneBase.y)*vec3(1.3,1.,.8);
      vec3 stone=rockSample(granite,p,w);
      vec2 ar=rockSample(mineral,p,w).rg;
      vec3 flecks=rockSample(stain,p*1.37,w);
      vec3 bands=texture2D(stain,vec2(p.x+p.z*.61,p.y*1.65+p.x*.33)).rgb;
      float strata=stoneP.y*.98+stoneP.x*.21+stoneP.z*.13+bands.r*.62+flecks.g*.15;
      float vein=1.-smoothstep(.008,.046+fwidth(strata),abs(fract(strata)-.5));
      vein*=1.-smoothstep(.09,.34,fwidth(strata));
      float crack=(1.-smoothstep(.003,.022+fwidth(bands.r),abs(bands.r-.48)))*smoothstep(.32,.58,flecks.r);
      float highWater=stoneP.y+.29*(bands.r-.5)+.22*(flecks.b-.5);
      float damp=1.-smoothstep(.16,.76,highWater);
      float moss=smoothstep(.465,.665,flecks.r*.61+bands.g*.21+flecks.g*.18+.055*n.y);
      float salt=smoothstep(.69,.84,flecks.g*.61+flecks.b*.39);
      stone*=.24+.99*bands.r+.46*flecks.b;
      stone+=vec3(.23,.21,.17)*vein*smoothstep(.39,.68,bands.g);
      stone*=.57+.87*flecks.g;
      stone=mix(stone,vec3(.074,.088,.022)*(.4+flecks.b),moss*${desert?'.09':'.83'});
      stone+=vec3(.22,.21,.17)*salt;
      ${winter?'stone=mix(stone,vec3(.58,.65,.73)*(.64+.55*flecks.r),smoothstep(.49,.89,n.y+.61*(flecks.g-.5))*(1.-damp));':''}
      diffuseColor.rgb*=stone*ar.x*(1.-crack*.88)*mix(.41,1.,smoothstep(-.26,.33,stoneBase.x));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.43,.45),damp);
      roughnessFactor=mix(.61+.37*ar.y,.26+.22*ar.y,damp);
      vec2 dx=texture2D(relief,p.zy).xy*2.-1.;
      vec2 dy=texture2D(relief,p.xz).xy*2.-1.;
      vec2 dz=texture2D(relief,p.xy).xy*2.-1.;
      vec3 bump=w.x*vec3(0.,dx.yx)+w.y*vec3(dy.x,0.,dy.y)+w.z*vec3(dz,0.);
      normal=normalize(mat3(viewMatrix)*(n+bump*.98));
    `)
  }
  return material
}

export function riverbank(put,shadows){
  const r=random(8303+front.seed),material=stoneMaterial()
  const shapes=Array.from({length:11},(_,i)=>boulder(4381+i*89,i<6?6:i<9?3:1))
  const palette=[0xdddaca,0xd2cbc1,0xc4cbd6,0xf2d8b4,0xb7babf,0xd6b59f]
  // A narrow atlas follows the channel, with one texel per half unit.
  // Red is contact and green is the lee of each stone, elongated downstream.
  const canvas=document.createElement('canvas')
  canvas.width=320;canvas.height=2*H
  const c=canvas.getContext('2d')
  c.scale(2,2);c.translate(80,H*.5)
  c.fillStyle='black';c.fillRect(-80,-H/2,160,H)
  c.globalCompositeOperation='lighter'
  function mark(x,z,w,d,yaw,color){
    c.save();c.translate(x,z);c.rotate(-yaw);c.scale(w,d)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,'#0000')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  function cluster(x,z,side,width,height,depth,yaw){
    const distance=bankWidth(z,side)
    const bar=bocage?bocage.plain.bank(z,side).rock:.5+.5*Math.sin(z*.044+side*2.4)
    const center=bocage?x:river(z)+side*(distance+(Math.abs(x-river(z))-51)*1.12+2.4*(bar-.5))
    const size=width*(bocage?1:.64+.68*bar)*(.72+r()*.68)
    const tint=palette[Math.floor(r()*palette.length)]
    function lay(px,pz,w,h,d,angle,col){
      if(Math.abs(pz-lane(pz).z)<31)return
      const across=px-river(pz),shore=Math.abs(across)-bankWidth(pz,side)
      const geo=shapes[w>3?Math.floor(r()*6):w>1?6+Math.floor(r()*3):9+Math.floor(r()*2)]
      const tone=new T.Color(col).multiplyScalar(.68+r()*.57)
      put(px,h*(.08+r()*.17),pz,w,h,d,tone,(r()-.5)*.44,angle,(r()-.5)*.41,geo,material)
      if(w>.55)shadows.push([px,pz,w*.93,'#35271778',.69])
      if(shore<w&&w>.65){
        mark(across,pz,w*.92,d*.91,angle,'#ff0000')
        mark(across,pz+w*.72,w*.84,w*1.94,0,'#00ac00')
      }
    }
    lay(center,z,size,size*(.25+.46*height/3.6),size*(.19+.11*depth),yaw,tint)
    const count=3+Math.floor(bar*7+r()*5)
    for(let i=0;i<count;i++){
      const a=r()*6.28,reach=size*(.33+r()*.75)+r()*2.1
      const px=center+Math.cos(a)*reach,pz=z+Math.sin(a)*reach
      const w=.31+Math.pow(r(),2.4)*Math.min(4.7,size*.73)
      lay(px,pz,w,w*(.26+r()*.52),w*(.48+r()*.42),yaw+r()*1.8,r()<.6?tint:palette[Math.floor(r()*palette.length)])
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.flipY=false
  function abutment(x,z,size,tint,roll,yaw){
    const geo=shapes[(size>1?6:9)+Math.floor(r()*(size>1?3:2))]
    put(x,size*.14,z,size*1.3,size*.65,size,tint,0,yaw,roll*.47,geo,material)
    if(Math.abs(x-river(z))<60)mark(x-river(z),z,size*1.1,size,yaw,'#ff0000')
  }
  function shade(x,z,radius){
    mark(x-river(z),z,radius,radius*1.15,0,'#0000db')
  }
  return {cluster,map,material,abutment,shade}
}
