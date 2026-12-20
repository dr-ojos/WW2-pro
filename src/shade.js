// Both the map and the workshop use one directional sun. Three evaluates it
// after the point lights, so directLight still contains its filtered shadow.
// Reuse that result without sampling the shadow map again. Only reduce the
// diffuse bounce, leaving direct light, flashes and reflections intact.
export function deepenShade(shader,strength,castOnly=false){
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    #if NUM_DIR_LIGHTS == 1
      float sunPower=dot(directionalLights[0].color,vec3(1.));
      float visibility=dot(directLight.color,vec3(1.))/max(sunPower,.0001);
      ${castOnly?'':'visibility*=smoothstep(0.,.38,dot(geometryNormal,directLight.direction));'}
      reflectedLight.indirectDiffuse*=1.-(${strength})*(1.-clamp(visibility,0.,1.));
    #endif
  `)
}
