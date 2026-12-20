import * as T from 'three'

// Shared by the visible and depth passes. Keep the moving pressure fronts
// in world coordinates even while their direction slowly veers.
const weather={value:new T.Vector4()}
export function windAt(time){
  const angle=.34+.19*Math.sin(.34*time)+.105*Math.sin(.73*time+.7)
  const strength=.83+.15*Math.sin(.46*time-.6)+.10*Math.sin(.27*time+1.2)
  weather.value.set(time,Math.cos(angle),Math.sin(angle),strength)
  return weather.value
}

// A narrow front separated by long lulls. Use the same phase for the CPU
// leaf release and the GPU branch motion, including the lag at the crown.
const speed=.84, east=.032, south=.013, variation=.43, frequency=.417, onset=.52
export function gustAt(time,x,z){
  const a=time*speed-x*east-z*south
  return T.MathUtils.smoothstep(Math.sin(a+variation*Math.sin(a*frequency)),onset,1)
}

const profiles={
  tree:{flex:.054,rate:2.4},
  bare:{flex:.017,rate:2.7},
  shrub:{flex:.16,rate:3.9},
  grass:{flex:.61,rate:5.5},
  reed:{flex:.26,rate:4.2},
  garden:{flex:.14,rate:4.3}
}

function bend(shader,kind,leaves){
  const {flex,rate}=profiles[kind]
  const woody=kind==='tree'||kind==='shrub'||kind==='bare'
  shader.uniforms.windWeather=weather
  if(kind==='grass')shader.vertexShader='attribute vec3 bladeAnchor;\n'+shader.vertexShader
  shader.vertexShader='uniform vec4 windWeather;\n'+shader.vertexShader
    .replace('#include <uv_vertex>',`
      #include <uv_vertex>
      mat3 frameWind=mat3(instanceMatrix);
      vec3 sizes2=vec3(dot(frameWind[0],frameWind[0]),dot(frameWind[1],frameWind[1]),dot(frameWind[2],frameWind[2]));
      float heightWind=sqrt(sizes2.y);
      vec2 rootWind=instanceMatrix[3].xz;
      vec3 armWind=frameWind*position;
      float riseWind=max(position.y,0.);
      float tWind=windWeather.x;
      vec2 dirWind=windWeather.yz;
      vec2 crossWind=vec2(-dirWind.y,dirWind.x);
      // A calm interval lets each spray settle before the next front.
      vec3 sampleWind=${kind==='grass'?'frameWind*bladeAnchor':'armWind'};
      vec2 patchWind=rootWind+${woody?'vec2(0.)':'sampleWind.xz'};
      float frontWind=tWind-${woody?'min(.55,heightWind*.013)':'0.'};
      float aWind=frontWind*${speed}-dot(patchWind,vec2(${east},${south}));
      float gustWind=smoothstep(${onset},1.,sin(aWind+${variation}*sin(aWind*${frequency})));
      float loadWind=(.052+.94*gustWind)*windWeather.w;
      float phaseWind=dot(rootWind,vec2(.61,.43))+frameWind[0].z*.13;
      float springWind=sin(tWind*${rate}+phaseWind-1.27*${kind==='grass'?'bladeAnchor.y':'riseWind'});
      float twigWind=sin(tWind*${rate*1.87}+phaseWind*.73+${woody?
        'dot(position,vec3(7.1,5.4,-9.2))':'dot(sampleWind,vec3(.46,1.28,-.65))'});
      float bendWind=loadWind*(.91+.19*springWind)+.019*springWind;
      float reachWind=${woody?'min(1.,length(position.xz)*2.7)':'1.'};
      float flexWind=${flex}*smoothstep(.30,.86,frameWind[1].y/max(.001,heightWind));
      // Keep the heavy central stem steady. Long lateral branches flex more.
      float swayWind=flexWind*riseWind*${!woody?'1.':kind==='shrub'?'(riseWind+.54*reachWind)':'(.57*riseWind+1.52*reachWind)'};
      float flutterWind=(.018+.30*loadWind)*twigWind*reachWind;
      vec2 driftWind=swayWind*(dirWind*(bendWind+.55*flutterWind)+crossWind*((.022+.12*loadWind)*springWind+flutterWind));
      ${leaves?`
        // Only the tip of a leaf card flutters. Its base follows the wood.
        float tipWind=uv.y*sin(10.9*tWind+phaseWind+dot(position,vec3(18.,6.7,11.)));
        driftWind+=flexWind*riseWind*tipWind*(.012+.18*loadWind)*crossWind;
      `:''}
      float dipWind=-.46*dot(driftWind,driftWind)/max(.25,riseWind);
      ${woody?'dipWind-=dot(driftWind,armWind.xz)/max(.01,heightWind);':''}
      vec3 offsetWind=heightWind*vec3(driftWind.x,dipWind,driftWind.y);
      ${kind==='grass'?`
        // Keep the blade length as it bows, even on pre-leaning stalks.
        vec3 stem=armWind-frameWind*vec3(bladeAnchor.x,0.,bladeAnchor.z);
        vec3 bent=stem+offsetWind;
        offsetWind=bent*sqrt(dot(stem,stem)/max(dot(bent,bent),.000001))-stem;
      `:''}
    `)
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      // Inverse of the rotated, non-uniformly scaled instance basis.
      transformed+=(offsetWind*frameWind)/max(sizes2,vec3(.000001));
    `)
    .replace('#include <normal_vertex>',`
      vec3 tiltWind=mat3(viewMatrix)*vec3(driftWind.x,0.,driftWind.y);
      vec3 upWind=viewMatrix[1].xyz;
      transformedNormal+=tiltWind*dot(transformedNormal,upWind)-upWind*dot(transformedNormal,tiltWind);
      #include <normal_vertex>
    `)
}

// One shared material pair per existing finish and stiffness. The workshop
// specimens, broken wood and fallen branches keep their original materials.
const variants=new WeakMap()
export function sway(mesh,kind){
  const base=mesh.material
  if(!variants.has(base))variants.set(base,new Map())
  const cache=variants.get(base)
  if(!cache.has(kind)){
    const surface=base.clone(),depth=new T.MeshDepthMaterial()
    surface.color=base.color
    const leaves=!!base.alphaTest
    const key=base.customProgramCacheKey()+'-wind-'+kind
    surface.customProgramCacheKey=()=>key
    surface.onBeforeCompile=(s,r)=>{base.onBeforeCompile(s,r);bend(s,kind,leaves)}
    depth.customProgramCacheKey=()=>kind+'-wind-depth-'+leaves
    depth.onBeforeCompile=s=>bend(s,kind,leaves)
    cache.set(kind,{surface,depth})
  }
  const {surface,depth}=cache.get(kind)
  mesh.material=surface
  mesh.customDepthMaterial=depth
}
