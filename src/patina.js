import {deepenShade} from './shade.js'
import * as T from 'three'
import {random} from './world.js'
import {winter,desert} from './theaters.js'

// A tileable height field. Different frequencies describe broad damp areas,
// eroded edges, fine grit and hairline cracks. Shared by every village.
function weatherMap(){
  const n=512,r=random(936),data=new Uint8Array(n*n*4)
  const layers=[4,8,16,32,64,128,256].map(size=>{
    const grid=Float32Array.from({length:size*size},r)
    const get=(x,y)=>grid[(y%size)*size+x%size]
    return (u,v)=>{
      const a=u*size,b=v*size,x=Math.floor(a),y=Math.floor(b)
      const s=a-x,t=b-y,f=s*s*(3-2*s),g=t*t*(3-2*t)
      return (1-g)*(get(x,y)*(1-f)+get(x+1,y)*f)+g*(get(x,y+1)*(1-f)+get(x+1,y+1)*f)
    }
  })
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,i=4*(y*n+x)
    const [a,b,c,d,e,f,h]=layers.map(fn=>fn(u,v))
    data[i]=255*(a*.35+b*.23+c*.16+d*.1+e*.07+f*.05+h*.04)
    data[i+1]=255*(a*.2+c*.28+e*.26+h*.26)
    data[i+2]=255*(h*.3+f*.2+e*.19+r()*.31)
    data[i+3]=255*Math.min(1,Math.abs(a*.72+b*.18+d*.07+e*.03-.49)*90)
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
  return tex
}
export const wear=weatherMap()

export function weatherBuildings(mats){
  mats.forEach((m,kind)=>{
    m.customProgramCacheKey=()=> 'farm-'+kind
    m.onBeforeCompile=s=>{
      deepenShade(s,kind===1?.58:kind===3?.44:.49)
      s.uniforms.weather={value:wear}
      s.uniforms.undercoat={value:mats[2].map}
      s.uniforms.masonry={value:mats[2].normalMap}
      s.vertexShader='varying vec3 localP; varying vec3 localN; varying vec2 seedUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localP=position; localN=normal;
        seedUV=fract(modelMatrix[3].xz*vec2(.0713,.162));
      `)
      s.fragmentShader='varying vec3 localP; varying vec3 localN; varying vec2 seedUV; uniform sampler2D weather,undercoat,masonry;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvStone=abs(localN.x)>.64?localP.zy:localP.xy;
        if(abs(localN.y)>.61)uvStone=localP.xz;
        vec2 stainUV=uvStone*.055+seedUV;
        vec4 patchy=texture2D(weather,stainUV);
        vec4 grit=texture2D(weather,stainUV*3.72);
        float yWall=localP.y;
        float damp=1.-smoothstep(.1,3.+patchy.r*4.,yWall);
        float gutter=texture2D(weather,stainUV*vec2(4.9,.42)).g;
        float drain=smoothstep(.41,.72,gutter)*smoothstep(.39,.69,patchy.g);
        float wetness=damp*.57+drain*.42;
        float chip=patchy.r*.76+grit.g*.24+damp*.117+drain*.04;
        if(abs(localN.z)>.92){
          float sill=mod(localP.x+14.,6.)-3.;
          float fall=max(0.,3.35-yWall);
          float streaks=1.-smoothstep(.11,.46,abs(abs(sill)-1.55)+.2*grit.g);
          wetness+=streaks*step(yWall,3.35)*(.57-.12*fall);
        }
        float peel=smoothstep(.588,.612,chip);
        vec2 brickUV=uvStone/10.5+seedUV;
        vec3 aged=diffuseColor.rgb;
        #if ${kind} == 1
          vec3 fired=texture2D(undercoat,brickUV).rgb*vec3(.87,.63,.51);
          aged=mix(aged,vec3(.31,.256,.192)*(.61+grit.g),smoothstep(.55,.59,chip));
          aged=mix(aged,fired,peel);
          aged*=1.-.48*(1.-patchy.a)*smoothstep(.36,.7,grit.r);
        #endif
        #if ${kind} == 3
          float moss=smoothstep(.48,.725,patchy.r*.72+grit.g*.28);
          float soot=1.-smoothstep(1.,4.8,length(localP.xz-vec2(-11.,2.))+grit.r);
          aged*=1.-soot*.63;
          aged*=.64+.61*patchy.g;
          aged=mix(aged,vec3(.064,.077,.036)*(.34+grit.b),moss*.84);
          aged*=.62+.69*grit.r;
          ${winter?'aged=mix(aged,vec3(.58,.66,.72),smoothstep(.32,.64,patchy.g)*max(0.,localN.y));':''}
        #else
          aged*=mix(vec3(1.),vec3(.32,.37,.29),wetness);
          aged*=.55+.84*patchy.r;
        #endif
        float edge=smoothstep(.61,.95,grit.b);
        diffuseColor.rgb=aged*(.65+.68*patchy.b+edge*.35)*(.85+seedUV.x*.25);
      `)
      if(kind===1)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 brickNormal=texture2D(masonry,brickUV).rgb*2.-1.;
        normal=normalize(mix(normal,tbn*brickNormal,peel));
        vec2 bevel=vec2(dFdx(peel),dFdy(peel));
        normal=normalize(normal+vec3(bevel*.54,0.));
      `)
    }
  })
}

// Two overlapping low mist layers in world space. Roofs and tree crowns
// intersect them naturally because the depth test is left on.
export function atmosphere(scene){
  const layers=[9,38].map((y,i)=>{
    const clock={value:0}
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{noiseTex:{value:wear},time:clock},
      vertexShader:`varying vec2 p;void main(){
        p=(modelMatrix*vec4(position,1.)).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`uniform sampler2D noiseTex; uniform float time; varying vec2 p;
      void main(){
        vec2 q=p/vec2(510.,290.)-vec2(.008,.003)*time;
        float bank=texture2D(noiseTex,q).r*.76+texture2D(noiseTex,q*2.3).r*.24;
        float a=.016+smoothstep(.35,.74,bank)*${i?'.086':'.14'};
        gl_FragColor=vec4(${desert?'vec3(.77,.65,.48)':'vec3(.64,.69,.72)'},a);
      }`
    })
    const mesh=new T.Mesh(new T.PlaneGeometry(5400,4300),mat)
    mesh.rotation.x=-Math.PI/2;mesh.position.y=y;mesh.renderOrder=2;scene.add(mesh)
    return clock
  })
  return time=>{layers[0].value=time;layers[1].value=1.6*time+154}
}
