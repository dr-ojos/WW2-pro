import {ShaderChunk} from 'three'
import {front} from './theaters.js'
import {sunBearing,sunSlope,daylightTime} from './daylight.js'
import {wear} from './weather-map.js'

// Project soft cloud shadows down the sun direction. Roofs, moving units,
// ground and water sample the same wind-driven field, independent of zoom.
// Modulate only the directional light, leaving flashes and point lights alone.
const cover={stalingrado:.44,normandia:.61,ardenas:.38,este:.49,africa:.16}[front.id]
const lightCall='getDirectionalLightInfo( directionalLight, directLight );'
const lights=ShaderChunk.lights_fragment_begin.replace(lightCall,`
  ${lightCall}
  directLight.color*=sunThroughCloud;
`)
export function cloudShadow(shader){
  shader.uniforms.cloudTime=daylightTime
  shader.uniforms.cloudMap={value:wear}
  shader.fragmentShader='uniform sampler2D cloudMap; uniform float cloudTime;\n'+
    shader.fragmentShader.replace('#include <lights_fragment_begin>',`
    float sunThroughCloud=1.;
    if(isOrthographic){
      vec3 pointWS=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec2 intercept=pointWS.xz-pointWS.y*vec2(${sunBearing.x/sunSlope},${sunBearing.z/sunSlope});
      vec2 pCloud=(intercept-cloudTime*vec2(1.86,.63))*vec2(.00078,.00121);
      vec2 clouds=texture2D(cloudMap,pCloud+vec2(.37,.57)).rg;
      float billow=texture2D(cloudMap,pCloud*2.37+.05*clouds).r;
      sunThroughCloud-=${cover}*smoothstep(.375,.626,mix(clouds.r,billow,.31));
    }
    ${lights}
  `)
}

// Three evaluates the directional light last. Recover the actual cast shadow
// separately so broad cloud shadows do not also extinguish diffuse sky light.
export function deepenShade(shader,strength,castOnly=false){
  cloudShadow(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    #if NUM_DIR_LIGHTS == 1
      float sunPower=dot(directionalLights[0].color,vec3(1.))*sunThroughCloud;
      float visibility=dot(directLight.color,vec3(1.))/max(sunPower,.0001);
      ${castOnly?'':'visibility*=smoothstep(0.,.38,dot(geometryNormal,directLight.direction));'}
      reflectedLight.indirectDiffuse*=1.-(isOrthographic?.78:1.)*(${strength})*(1.-clamp(visibility,0.,1.));
    #endif
  `)
}
