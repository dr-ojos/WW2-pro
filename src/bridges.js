import {stoneBridge} from './stone-bridge.js'
import {steelBridge,timberBridge} from './span-bridges.js'
import * as T from 'three'
import {deepenShade} from './shade.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {carriageway,random,altitude,river} from './world.js'
import {wear} from './patina.js'

// Pale dressed limestone against a darker rubble core. The waterline and
// vertical runoff are in bridge coordinates, independent of the block size.
function limestone(map,ashlar=false){
  const mat=new T.MeshStandardMaterial({map,vertexColors:ashlar,side:ashlar?T.DoubleSide:T.FrontSide,
    roughness:.92,bumpMap:wear,bumpScale:.26})
  mat.customProgramCacheKey=()=>ashlar?'arch-rubble':'arch-stone'
  mat.onBeforeCompile=s=>{
    deepenShade(s,.55)
    s.uniforms.weather={value:wear}
    if(ashlar){
      s.vertexShader='attribute float dressed; varying float trim;\n'+s.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        trim=dressed;
      `)
      s.fragmentShader='varying float trim;\n'+s.fragmentShader
    }
    s.vertexShader='varying vec3 stoneP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        stoneP=(instanceMatrix*vec4(position,1.)).xyz;
        vMapUv=uv*.26+fract(instanceMatrix[3].xy*.173);
      #else
        stoneP=position;
      #endif
      vBumpMapUv=(stoneP.xy+stoneP.zy*vec2(.37,.15)+stoneP.zz*vec2(.1,.66))*.23;
    `)
    s.fragmentShader='uniform sampler2D weather; varying vec3 stoneP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 at=stoneP.xy+stoneP.z*vec2(.26,.74);
      vec3 rock=texture2D(weather,at*.188).rgb;
      ${ashlar?`if(trim>.5)diffuseColor.rgb=vColor.rgb*(.24+.27*rock.g);`:''}
      float stain=texture2D(weather,vec2(stoneP.x*.082,stoneP.y*.012)+rock.rg*.035).r;
      float moss=smoothstep(.52,.67,stain*.63+rock.r*.37+.095*(1.-smoothstep(1.,7.,stoneP.y)));
      float damp=1.-smoothstep(.3,3.9,stoneP.y+2.7*rock.r-1.4);
      diffuseColor.rgb*=vec3(.95,.98,1.)*(.49+rock.b*.85+.31*rock.g)*(1.-damp*.57);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.043,.053,.021)*(.36+rock.b),moss*.72);
    `)
  }
  return mat
}

// Individual granite setts with chipped corners. Their relief doubles as a
// wetness mask so the grooves catch differently from the worn wheel paths.
function setts(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=512
  const ctx=c.getContext('2d'),r=random(4844)
  ctx.fillStyle='#34322f';ctx.fillRect(0,0,c.width,c.height)
  for(let x=0;x<2048;){
    const width=8+Math.floor(r()*5)
    for(let y=-r()*15;y<512;){
      const length=12+r()*12,tone=94+r()*72
      ctx.fillStyle='rgb('+tone+','+(tone-3)+','+(tone-9)+')'
      ctx.beginPath()
      ctx.roundRect(x+.45,y+.38,width-.76,length-.94,[1+r()*2,1,1+r()*2,1])
      ctx.fill()
      ctx.fillStyle='#ddd3b966';ctx.fillRect(x+1.3,y+2,.9,length-5)
      if(r()<.28){
        ctx.fillStyle='#27271d88'
        ctx.fillRect(x+.6,y+1,r()*3,r()*4)
      }
      y+=length
    }
    x+=width
  }
  const map=new T.CanvasTexture(c)
  map.anisotropy=8;map.colorSpace=T.SRGBColorSpace
  return map
}

function paving(map,span){
  const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.19,roughness:.76,transparent:true})
  mat.customProgramCacheKey=()=>span
  mat.onBeforeCompile=s=>{
    deepenShade(s,.3,true)
    s.uniforms.patina={value:wear}
    s.fragmentShader='uniform sampler2D patina;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=(vMapUv-.5)*vec2(192.,44.);
      vec3 coarse=texture2D(patina,p*vec2(.012,.034)).rgb;
      vec3 grit=texture2D(patina,p*.18).rgb;
      float drift=(.82*sin(p.x*.093)+.46*cos(p.x*.18))*(1.-smoothstep(61.,90.,abs(p.x)));
      float wheel=abs(abs(p.y+drift)-4.8);
      float rut=1.-smoothstep(.2,3.9,wheel+.6-grit.r);
      float side=smoothstep(12.,21.,abs(p.y)+coarse.g*3.);
      float end=smoothstep(60.,99.,abs(p.x)+grit.g*7.);
      float silt=smoothstep(.32,.67,coarse.r*.65+grit.g*.35+.26*end-.14);
      ${span==='vault'?`vec3 rock=texture2D(map,vMapUv+(coarse.rg-.5)*vec2(.0016,.004)).rgb;`:`
      vec3 gravel=texture2D(map,p*.043+coarse.rg*.035).rgb;
      float aggregate=dot(gravel,vec3(.28,.54,.18));
      vec3 rock=vec3(.127,.139,.14)*(.49+2.1*aggregate);
      silt*=.36+end*.64;
      `}
      vec3 soil=vec3(.121,.097,.071)*(.15+1.63*grit.b+.26*coarse.g);
      vec3 stones=mix(rock,soil,.24+silt*.69);
      stones*=.50+.73*grit.b+.34*coarse.r;
      stones=mix(stones,vec3(.047,.043,.038)*(.56+grit.b),rut*(.39+.46*coarse.g));
      stones=mix(stones,vec3(.042,.051,.028)*(.24+grit.b),side*.87);
      ${span==='trestle'?`stones=mix(vec3(.021,.014,.009),stones,smoothstep(60.,66.,abs(p.x)));`:''}
      ${span==='vault'?'':`
        vec3 grit2=texture2D(patina,p*.0093).rgb;
        float ravel=smoothstep(.53,.66,grit2.r*.65+coarse.g*.35+.38*(grit2.b-.5));
        float chips=texture2D(map,p*.0077+coarse.rg*.002).r;
        float soilEdge=smoothstep(11.,20.,abs(p.y)+4.*(grit2.g-.5));
        float mudPatch=smoothstep(.49,.68,grit2.g+.38*(chips-.2)+.24*soilEdge);
        stones*=clamp(.17+chips*1.55+grit2.b*1.28+.48*(grit2.g-.5),.48,1.94);
        stones=mix(stones,soil*(.3+grit2.b),mudPatch*(.52+.42*end));
        stones*=1.-.23*ravel-.19*rut;
      `}
      float edge=abs(p.x)+max(0.,abs(p.y)-9.)*.62;
      float fade=smoothstep(81.,96.,edge+7.*(grit.r-.5)+4.*(coarse.g-.5));
      ${span==='vault'?'':`
        fade=smoothstep(77.,95.,edge+15.*(grit2.g-.5)+16.*(grit2.r-.5));
      `}
      diffuseColor.a*=1.-max(fade,smoothstep(94.,96.,abs(p.x)));
      if(diffuseColor.a<.01)discard;
      diffuseColor.rgb*=stones;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.86-.32*rut-.29*silt+.18*grit.g,.35,1.);
    `)
  }
  return mat
}

export function normandyBridges(masonry,gravel){
  const core=limestone(masonry,true),dressed=limestone(gravel)
  const map=setts()
  const roads={vault:paving(map,'vault'),truss:paving(gravel,'truss'),trestle:paving(gravel,'trestle')}
  const cube=new RoundedBoxGeometry(1,1,1,.055)
  const rock=new T.DodecahedronGeometry(.5)
  const foliage=new T.MeshLambertMaterial({side:T.DoubleSide})
  const leaf=new T.OctahedronGeometry(.5)
  const matrix=new T.Object3D(),time={value:0}
  // Short broken wakes around the upstream and downstream ends of each pier.
  const ripple=new T.PlaneGeometry(31,28).rotateX(-Math.PI/2)
  const foam=new T.ShaderMaterial({
    uniforms:{time,noiseTex:{value:wear}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D noiseTex;uniform float time;varying vec2 p;
      void main(){
        float d=length(p*vec2(1.,.74));
        vec2 drift=vec2(.09,.32)*time;
        vec3 swirl=texture2D(noiseTex,p*.078-drift*.1).rgb;
        float wave=sin(d*2.48-time*1.85+swirl.r*16.);
        float crest=smoothstep(.08,.95,wave)*smoothstep(.41,.61,swirl.g);
        float fade=(1.-smoothstep(4.,10.,d))*smoothstep(1.,3.,d);
        gl_FragColor=vec4(.68,.75,.71,fade*(.05+.46*crest));
      }`
  })
  function build(scene,site,shadows,bank){
    const r=random(4471+site.z),root=new T.Group(),parts=new Map()
    root.position.set(site.bridge,0,site.z);root.name='Pont · '+site.name
    scene.add(root)
    function add(m){
      m.receiveShadow=m.castShadow=true
      root.add(m)
    }
    const deck=(x,z)=>carriageway(site,x,z)
    // A continuous crown, shared with the path surface. Normals follow the
    // approach gradient and the shallow fall from the centre to the drains.
    const top=new T.PlaneGeometry(192,44,192,22).rotateX(-Math.PI/2)
    const pos=top.attributes.position
    for(let i=0;i<pos.count;i++)pos.setY(i,deck(pos.getX(i),pos.getZ(i)))
    top.computeVertexNormals()

    const grade=x=>deck(x,22)
    const slope=x=>Math.atan((grade(x+1)-grade(x-1))*.5)
    const palette=[0xc6b599,0xb7a989,0xccc1a8,0xaba28e,0xbfb6a2,0x9b937f]
    const stone=()=>palette[Math.floor(r()*palette.length)]
    const cap=()=>[0xd4c7a6,0xcabca1,0xbcb298][Math.floor(r()*3)]
    function wake(x,z){
      if(Math.abs(site.bridge+x-river(site.z+z))>=43)return
      const patch=new T.Mesh(ripple,foam)
      patch.position.set(site.bridge+x,.13,site.z+z)
      scene.add(patch)
    }
    const kit={add,block,r,grade,slope,stone,cap,deck,wake,cube,leaf,foliage,rock,core}
    if(site.span==='truss')steelBridge(kit)
    else if(site.span==='trestle')timberBridge(kit)
    else stoneBridge(kit)
    const pavingMesh=new T.Mesh(top,roads[site.span])
    pavingMesh.renderOrder=-5
    add(pavingMesh)
    function block(x,y,z,w,h,d,tint,rz=0,ry=0,geo=cube,mat=dressed,rx=0){
      const key=geo.id+':'+mat.id
      if(!parts.has(key))parts.set(key,{geo,mat,items:[]})
      matrix.position.set(x,y,z);matrix.rotation.set(rx,ry,rz,'YXZ');matrix.scale.set(w,h,d);matrix.updateMatrix()
      parts.get(key).items.push([matrix.matrix.clone(),new T.Color(tint)])
    }
    // Gravel washed against the abutment toes, beyond the carriageway.
    for(const end of [-1,1])for(const side of [-1,1]){
      for(let i=0;i<72;i++){
        const x=end*(57+r()*39),z=side*(23+r()**2*10+.4*Math.max(0,Math.abs(x)-74))
        const size=.36+r()**2*3.05
        const wx=x+site.bridge,wz=z+site.z
        if(Math.abs(wx-river(wz))<39)continue
        bank.abutment(wx,wz,size,stone(),r(),r()*6)
        shadows.push([wx,wz,size*1.64,null,.46])
      }
    }
    // Weeds, broken setts and silt collect outside the worn traffic lanes.
    for(const end of [-1,1])for(const side of [-1,1]){
      for(let i=0;i<65;i++){
        const x=end*(73+r()*28),z=side*(13+r()*6+.27*(Math.abs(x)-73))
        const y=Math.abs(x)<96?deck(x,z):altitude(site.bridge+x,site.z+z)
        const size=.19+r()**3*1.16
        block(x,y+.07,z,size*1.3,size*.57,size,stone(),r(),r()*6,rock)
        if(Math.abs(z)<17||r()<.62)continue
        for(let k=0;k<11;k++){
          const h=.54+r()*1.6
          block(x+r()-.5,y+h*.28,z+r()-.5,.13,h,.085,k%3?0x625e29:0x938045,
            r()*1.2-.6,r()*5,leaf,foliage,r()-.5)
        }
      }
    }
    for(const {geo,mat,items} of parts.values()){
      const m=new T.InstancedMesh(geo,mat,items.length)
      items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)})
      add(m)
    }
    for(let x=-90;x<=90;x+=5)for(const side of [-1,1])
      shadows.push([site.bridge+x,site.z+side*21,10,null,.37])
    return root
  }
  return {build,time,tint:color=>Object.values(roads).forEach(road=>road.color.set(color))}
}
