import {fissures,wallColor,wallNormal,joineryEdges} from './facade.js'
import {deepenShade} from './shade.js'
import {wear} from './weather-map.js'
import {winter,desert} from './theaters.js'
export {wear}

export function weatherBuildings(mats){
  mats.forEach((m,kind)=>{
    const wall=kind===1||kind===2
    m.customProgramCacheKey=()=> 'farm-'+kind
    m.onBeforeCompile=s=>{
      if(kind===0||kind===4)joineryEdges(s)
      if(kind===1){
        s.uniforms.faults={value:fissures}
        s.vertexShader='attribute float coat; varying float layer;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlayer=coat;')
        s.fragmentShader='uniform sampler2D faults; varying float layer;\n'+s.fragmentShader
      }
      deepenShade(s,wall?.58:kind===3?.44:.49)
      s.uniforms.weather={value:wear}
      s.uniforms.undercoat={value:mats[2].map}
      s.uniforms.masonry={value:mats[2].normalMap}
      const clearance=wall?'varying float clearance; ':''
      s.vertexShader=clearance+(wall?'attribute float eaveDistance; ':'')+'varying vec3 localP; varying vec3 localN; varying vec2 seedUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localP=position; localN=normal;
        seedUV=fract(modelMatrix[3].xz*vec2(.0713,.162));
        ${wall?'clearance=eaveDistance;':''}
        ${wall?'vMapUv+=seedUV; vNormalMapUv+=seedUV;':''}
        ${kind===3?`
          vec2 grid=vec2(22.,12.);
          vec2 offset=floor(seedUV*grid)/grid;
          vMapUv+=offset; vNormalMapUv+=offset;
        `:''}
      `)
      s.fragmentShader=clearance+'varying vec3 localP; varying vec3 localN; varying vec2 seedUV; uniform sampler2D weather,undercoat,masonry;\n'+s.fragmentShader.replace('#include <color_fragment>',`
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
        if(abs(localN.z)>.92){
          float sill=mod(localP.x+14.,6.)-3.;
          float fall=max(0.,3.35-yWall);
          float streaks=1.-smoothstep(.11,.46,abs(abs(sill)-1.55)+.2*grit.g);
          wetness+=streaks*step(yWall,3.35)*(.57-.12*fall);
        }
        vec2 brickUV=uvStone/10.5+seedUV;
        vec3 aged=diffuseColor.rgb;
        float lot=fract(dot(seedUV,vec2(4.37,7.11))+12.5*seedUV.x*seedUV.y);
        #if ${kind} == 1
          ${kind===1?wallColor:''}
        #endif
        #if ${kind} == 3
          // Colour changes follow individual pans. Dirt and moss instead
          // spread across neighbours, following wet seams and the roof plane.
          vec2 sampleCell=vMapUv*vec2(22.,12.);
          vec2 inTile=fract(sampleCell);
          float batch=fract(sin(dot(floor(sampleCell),vec2(37.3,18.7))+lot)*827.1);
          float value=dot(aged,vec3(.34,.55,.11));
          vec3 slate=value*mix(vec3(.74,1.04,1.26),vec3(1.,1.01,1.04),batch*.84);
          vec3 clay=value*mix(vec3(2.06,.61,.258),vec3(1.62,.92,.45),.67*batch+.33*lot);
          float cold=step(vColor.r,vColor.b);
          aged=mix(clay,slate,cold);
          aged*=mix(.96,1.21,cold)*(.72+.54*batch)*(.89+.28*lot);
          float seam=1.-smoothstep(.08,.21,min(inTile.x,1.-inTile.x));
          float overlap=smoothstep(.71,.92,inTile.y);
          float runoff=smoothstep(6.,11.45,abs(localP.z));
          float soot=1.-smoothstep(1.25,4.4,length(localP.xz-vec2(-11.,2.))+grit.r);
          vec2 roofUV=(localP.xz+vec2(.0,abs(localP.y)*.14))*.093+seedUV;
          vec3 growth=texture2D(weather,roofUV).rgb;
          vec3 fleck=texture2D(weather,roofUV*6.2).rgb;
          float wet=growth.r*.72+growth.g*.16+fleck.g*.12+.098*runoff+.052*soot;
          float moss=smoothstep(.588,.69,wet+.062*seam+.053*overlap+.108*(lot-.5));
          ${desert?'moss*=.045;':''}
          float lichen=smoothstep(.645,.724,fleck.g)*smoothstep(.49,.66,wet);
          aged*=1.-soot*.58-runoff*.11;
          aged*=.62+.76*growth.g;
          aged=mix(aged,vec3(.123,.124,.037)*(.09+1.28*fleck.b)*(.32+growth.g),moss*.85);
          aged=mix(aged,vec3(.35,.343,.224),lichen*.46);
          float rimLight=1.-smoothstep(.09,.157,inTile.y);
          aged*=(1.-.67*overlap)*(1.-.46*seam)*(1.+.28*rimLight);
          ${winter?'aged=mix(aged,vec3(.58,.66,.72),smoothstep(.32,.64,patchy.g)*max(0.,localN.y));':''}
        #else
          aged*=mix(vec3(1.),vec3(.32,.37,.29),wetness);
          aged*=.55+.84*patchy.r;
        #endif
        #if ${kind} == 3
          aged*=vec3(.86,.91,.96);
        #else
          #if ${kind} == 1 || ${kind} == 2
            float eaves=1.-smoothstep(.0,2.15,abs(clearance));
            aged*=1.-.53*eaves;
          #endif
          // Recessed walls and the underside of overhangs see little sky.
          aged*=.66+.34*smoothstep(-.86,.25,localN.y);
          aged*=.61+.39*smoothstep(0.,2.8,yWall);
        #endif
        float edge=smoothstep(.61,.95,grit.b);
        diffuseColor.rgb=aged*(.67+.59*patchy.b+edge*.14)*(.85+seedUV.x*.25);
      `)
      if(kind===4)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=max(.81,roughnessFactor);
      `)
      if(wall||kind===3)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        // Rain darkens exposed surfaces. Moss and the lime crust stay matte.
        ${wall?'roughnessFactor=.97-.19*clamp(wetness,0.,1.);':
          'roughnessFactor=mix(.89-.14*runoff,.98,moss);'}
      `)
      if(kind===1)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',wallNormal)
    }
  })
}
