import * as T from 'three'
import {wear} from './weather-map.js'
import {deepenShade} from './shade.js'
import {chippedBrick} from './masonry.js'

export const block=chippedBrick()
export const masonryFinish=new T.MeshStandardMaterial({roughness:1,bumpMap:wear,bumpScale:.32})
masonryFinish.onBeforeCompile=s=>{
  deepenShade(s,.56)
  // Keep stains attached to a fragment as it tumbles. Use the large
  // patches for smoke, smaller ones for lime and individual pits.
  s.vertexShader='varying vec3 unitP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    unitP=position;
    vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 grainP=position*extent;
    vBumpMapUv=(grainP.xz+grainP.y*vec2(.61,.86))*.29+fract(float(gl_InstanceID)*vec2(.37,.613));
  `)
  s.fragmentShader='varying vec3 unitP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec4 dirt=texture2D(bumpMap,vBumpMapUv);
    vec3 pits=texture2D(bumpMap,vBumpMapUv*2.73).rgb;
    float soot=smoothstep(.46,.64,dirt.r+.4*(pits.g-.5));
    float edge=max(abs(unitP.y),max(abs(unitP.x),abs(unitP.z)));
    float corner=dot(abs(unitP),vec3(1.))-edge-min(abs(unitP.x),min(abs(unitP.y),abs(unitP.z)));
    float lime=smoothstep(.54,.65,dirt.g+.49*(pits.b-.5)+.29*(corner-.34));
    vec3 pigment=diffuseColor.rgb;
    vec3 mortar=vec3(.26,.224,.18);
    diffuseColor.rgb=mix(pigment,mortar,lime*.79);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.21,.26,.31),soot);
    diffuseColor.rgb*=(.31+1.18*dirt.b+.41*(pits.g-.5))*(.61+.39*smoothstep(-.48,.24,unitP.y));
    diffuseColor.rgb*=1.-.47*(1.-dirt.a);
  `)
}
