import * as T from 'three'
import {W,H,clamp,onBridge,river,surface,random} from './world.js'
import {bankWidth} from './riverbank.js'
import {wear} from './patina.js'
import {desert} from './theaters.js'

export function inWater(x,z){
  const d=x-river(z)
  return !onBridge(x,z)&&Math.abs(d)<bankWidth(z,d)
}

// Scar coordinates are measured in radii. Keep the centre dark, but let
// existing shadows and the sun reveal the height of the broken rim.
function earthMaterial(deck){
  const mat=new T.MeshStandardMaterial({roughness:1,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  mat.customProgramCacheKey=()=>deck?'deck-scorch':'shell-hole'
  mat.onBeforeCompile=s=>{
    s.uniforms.grain={value:wear}
    s.vertexShader='varying vec2 scar;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      scar=uv;
    `)
    s.fragmentShader='uniform sampler2D grain; varying vec2 scar;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec4 soil=texture2D(grain,scar*1.45);
      vec3 grit=texture2D(grain,scar*6.4).rgb;
      float d=length(scar);
      float a=atan(scar.y,scar.x+.0001);
      float grooves=texture2D(grain,vec2(a*1.59155,d*.43)).g;
      float cut=d+(.5-soil.r)*.24+(.5-grit.b)*.097;
      float spray=1.-smoothstep(.44,.94,cut+.97*(grooves-.5)+.3*(soil.g-.5));
      float rim=1.-smoothstep(.008,.127,abs(cut-.46));
      float coals=smoothstep(.47,.71,soil.g+.38*(grit.b-.5));
      float fleck=smoothstep(.65,.8,grit.g*.68+soil.b*.32);
      vec3 soot=vec3(.009,.007,.006)+vec3(.042,.037,.032)*coals;
      vec3 clod=${desert?'vec3(.24,.135,.062)':'vec3(.103,.058,.032)'};
      vec3 mixSoil=mix(soot,clod,rim*(.18+.8*soil.g));
      vec3 dirt=mix(mixSoil,vec3(.007,.004,.003)+coals*vec3(.024,.018,.013),1.-smoothstep(.16,.4,cut));
      dirt*=.12+1.14*grit.b+.44*soil.g;
      dirt+=vec3(.14,.113,.081)*fleck;
      diffuseColor.rgb=${deck?'soot*(.42+grit.g)':'dirt'};
      diffuseColor.a=(1.-smoothstep(.85,1.,d))*max(1.-smoothstep(.44,.56,cut),spray*(.63+.55*grit.b));
      if(diffuseColor.a<.015)discard;
    `)
  }
  return mat
}

// The landscape uses the same diagonal in every cell. Subdivide it for the
// rim so even small marks sit flush on slopes. Only the render mesh changes.
export function impactGround(scene,plane,refitDebris){
  const p=plane.attributes.position,cols=plane.parameters.widthSegments,rows=plane.parameters.heightSegments
  const step=W/cols,stride=cols+1
  const earth=earthMaterial(false),metal=earthMaterial(true),marks=[]
  const original=new Map()
  function height(x,z){
    if(onBridge(x,z))return surface(x,z)+.12
    const u=clamp((x+W/2)/step,0,cols-.00001),v=clamp((z+H/2)/step,0,rows-.00001)
    const i=Math.floor(u),j=Math.floor(v),k=i+j*stride,a=u-i,b=v-j
    return a+b<=1?p.getZ(k)*(1-a-b)+p.getZ(k+1)*a+p.getZ(k+stride)*b:
      p.getZ(k+stride+1)*(a+b-1)+p.getZ(k+stride)*(1-a)+p.getZ(k+1)*(1-b)
  }
  function sculpt(mark,sign){
    if(!mark.depth)return
    const {x,z,radius,depth}=mark
    const reach=radius*.48
    for(let j=Math.max(0,Math.ceil((z+H/2-reach)/step));j<=Math.min(rows,(z+H/2+reach)/step);j++){
      for(let i=Math.max(0,Math.ceil((x+W/2-reach)/step));i<=Math.min(cols,(x+W/2+reach)/step);i++){
        const k=i+j*stride,px=p.getX(k),pz=-p.getY(k)
        const f=1-((px-x)**2+(pz-z)**2)/(reach*reach)
        if(f<=0||onBridge(px,pz)||inWater(px,pz))continue
        if(!original.has(k))original.set(k,{y:p.getZ(k),cut:0})
        const base=original.get(k)
        base.cut+=sign*depth*f*f
        p.setZ(k,base.y-Math.min(2.7,base.cut))
        if(base.cut<.00001)original.delete(k)
        p.addUpdateRange(k*3+2,1)
      }
    }
    p.needsUpdate=true
  }
  function fit(mark){
    const g=mark.mesh.geometry,pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      pos.setY(i,height(pos.getX(i),pos.getZ(i))+mark.lip[i]+.027)
    }
    pos.needsUpdate=true
    g.computeVertexNormals()
    g.computeBoundingSphere()
  }
  function refresh({x,z,radius}){
    for(const m of marks)if(Math.hypot(m.x-x,m.z-z)<m.radius+radius+step)fit(m)
    refitDebris(x,z,radius+step)
  }
  function mark(e){
    const {x,z,seed,deck}=e,r=random(seed+679)
    const radius=(e.burning?17:e.shell?24:e.grenade?5:10)*(.87+r()*.29)
    const depth=deck?0:e.shell?2.18:e.burning?.56:e.grenade?.13:.35
    const cell=step/(radius>14?4:6),n=Math.ceil(radius/cell)+1
    const g=new T.PlaneGeometry(2*n*cell,2*n*cell,2*n,2*n).rotateX(-Math.PI/2)
    const {position:pos,uv}=g.attributes,lip=new Float32Array(pos.count)
    const a=r()*6.28,c=Math.cos(a),s=Math.sin(a),stretch=.91+r()*.36
    const keep=new Uint8Array(pos.count)
    for(let i=0;i<pos.count;i++){
      const px=pos.getX(i)+Math.round(x/cell)*cell,pz=pos.getZ(i)+Math.round(z/cell)*cell
      pos.setXYZ(i,px,0,pz)
      keep[i]=onBridge(px,pz)===deck&&!inWater(px,pz)
      const dx=(px-x)/radius,dz=(pz-z)/radius
      const u=dx*c-dz*s,v=(dx*s+dz*c)*stretch
      const theta=Math.atan2(v,u)
      const skew=1+.075*Math.sin(5*theta+a)+.052*Math.cos(9*theta)-.043*Math.sin(13*theta)
      uv.setXY(i,u*skew,v*skew)
      const rim=1-Math.min(1,Math.abs(Math.hypot(u,v)*skew-.46)/.186)
      lip[i]=deck?0:rim*rim*radius*(.018+.101*r())
    }
    const index=g.index.array,faces=[]
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      if(keep[a]&&keep[b]&&keep[c])faces.push(a,b,c)
    }
    g.setIndex(faces)
    const mesh=new T.Mesh(g,deck?metal:earth)
    mesh.name=deck?'Hollín en el puente':'Cráter'
    mesh.renderOrder=1;mesh.receiveShadow=true
    const m={x,z,radius,depth,mesh,lip}
    if(marks.length===140){
      const old=marks.shift()
      scene.remove(old.mesh);old.mesh.geometry.dispose()
      sculpt(old,-1);refresh(old)
    }
    marks.push(m);sculpt(m,1);refresh(m);scene.add(mesh)
    return radius
  }
  return {mark,height}
}
