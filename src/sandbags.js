import {mouthWidth,mouthRise} from './trench-line.js'
import * as T from 'three'
import {wear} from './weather-map.js'
import {altitude,random} from './world.js'

// Muted canvas, faded jute and old field sacks. A different part of the
// weather map is wrapped around every bag, including the ones underneath.
const cloth=[0x998363,0x807458,0x787057,0x847967,0x726554,0xa08e70,0x776d48]
const sand=new T.Color(0xa48256)
const burlap=new T.MeshStandardMaterial({vertexColors:true,roughness:1,bumpMap:wear,bumpScale:1.3})
burlap.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 pattern;varying vec2 stitchUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    stitchUV=pattern;
  `)
  s.fragmentShader='varying vec2 stitchUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 fabric=vBumpMapUv;
    vec3 stain=texture2D(bumpMap,fabric).rgb;
    vec3 grit=texture2D(bumpMap,fabric*3.81).rgb;
    float mud=smoothstep(.44,.625,stain.r+.42*(grit.g-.5));
    float speck=smoothstep(.59,.72,stain.g*.62+grit.b*.38);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.27,.226,.192),mud);
    diffuseColor.rgb*=(.47+1.01*stain.b)*(1.-.62*speck);
    // Rolled seam and short stitches. Fade below pixel size at tactical zoom.
    float edge=min(stitchUV.x,1.-stitchUV.x);
    vec2 pixel=fwidth(stitchUV);
    float detail=1.-smoothstep(.012,.047,pixel.x);
    float seam=1.-smoothstep(.008,.022,edge);
    float thread=smoothstep(-.4,.2,cos(stitchUV.y*54.))*seam;
    diffuseColor.rgb*=1.+detail*(thread*.86-.46*seam);
    float weave=1.-smoothstep(1.8,3.2,max(pixel.x*202.,pixel.y*76.));
    diffuseColor.rgb*=1.+weave*.14*sin(stitchUV.y*76.)*sin(stitchUV.x*202.);
  `)
}

function sackBuilder(r,fray,line){
  const positions=[],colors=[],uv=[],pattern=[],indices=[]
  const point=new T.Vector3(),rotation=new T.Euler()
  function strip(start,columns,rows){
    for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++){
      const a=start+j*columns+i,c=a+columns
      indices.push(a,c,a+1,a+1,c,c+1)
    }
  }
  function sack(x,y,z,width,height,length,tilt,yaw,roll,exposure,torn){
    const tint=new T.Color(cloth[Math.floor(r()*cloth.length)]).multiplyScalar(exposure)
    const u=r(),v=r(),phase=r()*6.28,bulge=r()*.38-.19,skew=r()*.25-.125
    const ripAt=r()*.56-.28,ripSize=.41+r()*.37,angle=(r()-.76)*.8
    const segments=12,rows=torn?17:11,start=positions.length/3
    rotation.set(tilt,yaw,roll,'YXZ')
    function vertex(px,py,pz,color,shade,s,t){
      point.set(px,py,pz).applyEuler(rotation)
      const dz=z+point.z,dx=line?line.xAt(line.z+dz)-line.x:0
      positions.push(x+point.x+dx,y+point.y,dz)
      colors.push(color.r*shade,color.g*shade,color.b*shade)
      uv.push(u+s*.56,v+t*.23)
      pattern.push(s,t)
    }
    const opening=[]
    for(let j=0;j<rows;j++){
      const t=j*2/(rows-1)-1
      // Pinch the sewn ends shut. The middle sags and the fill collects
      // at one end. Rip the top seam apart along two ragged, raised lips.
      const full=Math.sqrt(1-t**6),end=t**4
      const split=torn?Math.max(0,1-((t-ripAt)/ripSize)**2):0
      const gap=split*(.4+r()*.32),twist=full*(angle+skew*t+.11*Math.sin(7*t+phase))
      const shift=.072*Math.sin(3*t+phase)+skew*t
      const pinch=.08*end*Math.cos(phase+3*t)
      const lips=torn?[]:null
      for(let i=0;i<=segments;i++){
        const s=i/segments,a=twist+gap+(Math.PI-gap)*2*s
        const dx=Math.sin(a),dy=Math.cos(a)
        const fold=.046*Math.sin(11*t+3*dx+phase)+.034*Math.sin(24*t-4*dx+phase)
        const edge=i===0||i===segments
        const px=shift+width*.5*dx*(1+bulge*t-.13*end+fold)
        const py=pinch+height*(.5*dy*full*(1+bulge*t+fold)-.065*(1-t*t)+fold*full)
          +(edge ? .019*full+split*(.045+.102*r()):0)
        const pz=t*length*.5+skew*dx+end*(.077*dx*dx*t+.04*Math.sin(9*dx+phase))
        const shade=(.68+.32*dy)*(.98+fold*1.9)*(1-.38*end)
        vertex(px,py,pz,tint,shade*(edge&&split>0?1.48:1),s,t)
        if(edge&&torn)lips.push([px,py,pz])
      }
      if(torn)opening.push({lips,split,t})
    }
    strip(start,segments+1,rows)
    if(!torn)return
    // Return the frayed lips into the tear, with recessed loose fill between.
    const inner=positions.length/3
    for(const {lips,split,t} of opening){
      const [left,right]=[lips[1],lips[0]]
      for(const f of [0,.08,.5,.92,1]){
        const rim=f===0||f===1,center=f===.5
        const [px,py,pz]=left.map((a,i)=>a+(right[i]-a)*f)
        const drop=rim ? 0 : split*(center ? .083+r()*.043 : .16)
        vertex(px,py-drop,pz,rim?tint:sand,rim ? .47 : center ? 1.19 : .52,f,t)
      }
    }
    strip(inner,5,rows)
    for(const {lips,split,t} of opening){
      if(split<.31)continue
      for(const [side,[px,py,pz]] of lips.entries()){
        if(fray()<.36)continue
        const tip=positions.length/3
        const dx=(side?1:-1)*(.038+fray()*.12)
        vertex(px,py,pz,tint,1.2,.5,t)
        vertex(px+dx,py+.063*fray(),pz+fray()*.16-.08,tint,1.9,.5,t)
        vertex(px,py,pz+.038,tint,1.25,.5,t)
        if(side)indices.push(tip,tip+2,tip+1)
        else indices.push(tip,tip+1,tip+2)
      }
    }
  }

  function finish(){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setAttribute('pattern',new T.Float32BufferAttribute(pattern,2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  }
  return {sack,finish}
}

// Street barricades use the same fabric as firing positions. Keep each
// sack separate so a passing track can push it away from the pile.
export function streetSack(seed,torn){
  const {sack,finish}=sackBuilder(random(seed),random(seed+29))
  sack(0,0,0,1,1,1,0,Math.PI/2,0,1,torn)
  return {geometry:finish(),material:burlap}
}

// One indexed mesh per firing position, with the shape, tint and damage
// baked into its vertices. No per-bag meshes or per-frame deformation.
export function sandbags(b,originY,roof=false){
  const r=random(Math.round(8713*b.x+2371*b.z))
  const {sack,finish}=sackBuilder(r,random(Math.round(43*b.x+373*b.z)),roof?null:b)
  // Rest each bag on the two points below its shoulders. Follow the terrain
  // and the actual settled height of the previous course, including slumps.
  let below=[]
  const breach=(r()-.5)*(roof?22:2*b.end-8),phase=r()*6.28
  for(let level=0;level<(roof?2:4);level++){
    const end=roof?10.8:b.end-.57-level*1.32
    const row=[]
    let cursor=.1-end+(level%2)*.72+r()*.38
    const support=z=>{
      if(!level)return roof?0:altitude(b.xAt(b.z+z)+b.face*(4.3+mouthWidth(b,b.face,z)),b.z+z)-originY+1.99*mouthRise(b,z)
      const base=below.find(bag=>Math.abs(bag.z-z)<=bag.span*.5+.01)
      return base?base.y-(z-base.z)*base.slope:null
    }
    while(cursor<end-.99){
      const remaining=end-cursor
      const span=remaining<2.55?remaining:Math.min(remaining-1.19,1.37+r()*.69),z=cursor+span*.5
      cursor+=span
      if((level>=2&&Math.abs(z-breach)<1.25)||(level===3&&r()<.28))continue
      const lo=support(z-span*.31),hi=support(z+span*.31)
      if(lo===null||hi===null)continue
      const torn=r()<(level<2 ? .07 : level===2 ? .21 : .36)
      const loose=level>=2&&r()<.22
      const height=(.46+r()*.21)*(torn ? .75 : 1)
      const width=1.19+r()*.41+(torn ? .13 : 0)
      const flare=roof?0:mouthWidth(b,b.face,z)
      const yaw=(r()-.5)*(loose?1.5:.63)+(roof?0:Math.sign(z)*b.face*.39*flare)
      const tilt=T.MathUtils.clamp((lo-hi)/(.62*span)+(r()-.5)*.16,-.54,.54)
      const x=(roof?1:b.face)*((roof?0:4.26+flare)+.12*level+.16*Math.sin(z*.63+phase)+(r()-.5)*(loose ? .91 : .44))
      const y=(lo+hi)*.5+height*.39
      sack(x,y,z,width,height,span*1.24,tilt,yaw,(r()-.5)*(loose ? .57 : .28),.55+level*.115,torn)
      row.push({z,span,y:y+height*.34,slope:tilt})
    }
    below=row
  }
  const mesh=new T.Mesh(finish(),burlap)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
