import {cloudShadow} from './shade.js'
import * as T from 'three'
import {random,river,H} from './world.js'
import {bankWidth,gradient} from './riverbank.js'
import {winter,desert,front} from './theaters.js'
import {metre} from './scale.js'

// Adapted from Ronin ASCII's river.glsl, water.ts and river-reflection.ts
// (d9a85fb). Water coordinates are in metres, world positions in map units.
const level=.038
function tileNoise(width, height, random) {
  const grid = Float32Array.from({ length: width * height }, random);
  return (u, v) => {
    const x = u * width, y = v * height;
    const i = Math.floor(x), j = Math.floor(y);
    const at = (c, r) => grid[(r+height)%height * width + (c+width)%width];
    const tx = T.MathUtils.smoothstep(x - i, 0, 1), ty = T.MathUtils.smoothstep(y - j, 0, 1);
    const mix = T.MathUtils.lerp;
    return mix(mix(at(i, j), at(i + 1, j), tx), mix(at(i, j + 1), at(i + 1, j + 1), tx), ty);
  };
}

// One mipmapped tile packs broad stains, mineral grit and curved wood fibres into RGB.
function currentTile() {
  const size = 512, data = new Uint8Array(size * size * 4), rng = random(6162);
  const stain = tileNoise(5, 5, rng), patches = tileNoise(17, 17, rng);
  const chips = tileNoise(38, 38, rng), dust = tileNoise(91, 91, rng);
  const rings = tileNoise(38, 4, rng), fibres = tileNoise(85, 9, rng);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = 4 * (y * size + x), u = x / size, v = y / size;
    const broad = stain(u, v), medium = patches(u, v);
    const grit = chips(u + broad * 0.023, v + medium * 0.033);
    const bend = u + 0.11 * stain(u, v + 0.2); // horizontal displacement varies slowly along the grain
    data[i] = 255 * (broad * 0.61 + medium * 0.39);
    data[i + 1] = 255 * (grit * 0.74 + dust(u, v) * 0.26);
    data[i + 2] = 255 * (rings(bend, v) * 0.62 + fibres(bend, v) * 0.38);
    data[i + 3] = 255;
  }
  const texture = new T.DataTexture(data, size, size, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const waterGLSL=`
${front.id==='normandia'?'#define SILT_RIVER':''}
uniform sampler2D obstacles;
uniform float uWTime,uRain,uDetail;
uniform vec4 uRip[8];
varying vec3 vWp; varying vec4 vChannel;
float wHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 rainRings(vec2 p, float t, float amt) {
  vec3 r = vec3(0.0);
  if (amt < 0.02) return r;
  for (int L = 0; L < 2; L++) {
    float sc = L == 0 ? 1.05 : 1.6;                               // cells of ~1 m and ~0.6 m
    vec2 g = p * sc + float(L) * 7.31, id = floor(g), f = g - id;
    float ph = t * (1.2 + 0.6 * wHash(id + 3.1)) + wHash(id) * 9.0, cyc = floor(ph), age = fract(ph);
    vec2 seed = id + cyc * vec2(1.37, 2.71);
    if (wHash(seed + 0.5) > amt * 0.9) continue;                  // a drizzle drops on fewer cells
    vec2 c = 0.3 + 0.4 * vec2(wHash(seed), wHash(seed + 11.0));
    vec2 dv = f - c; float d = length(dv) + 1e-4;
    float x = d - age * 0.3;                                      // the ring never leaves its cell
    float env = exp(-x * x * 500.0) * (1.0 - age) * (1.0 - age);
    float wave = sin(x * 70.0 + 1.2);
    r.xy += dv / d * cos(x * 70.0 + 1.2) * env * 0.5 * sc;
    r.z += max(wave, 0.0) * env;
  }
  return r * amt;
}
vec3 touchRipples(vec2 p, float t, vec2 velocity) {
  vec3 r = vec3(0.);
  for (int i = 0; i < 8; i++) {
    vec4 R = uRip[i]; float age = t - R.z;
    if (age < 0.0 || age > 2.4) continue;
    vec2 dv = p - R.xy - velocity * age; float d = length(dv) + 1e-4, x = d - (0.2 + age * 3.8);
    float env = smoothstep(-1.4, -0.05, x) * (1.0 - smoothstep(-0.05, 0.2, x));
    float k = 1.0 - age / 2.4, a = R.w * k * k / (1.0 + d * 0.24) * env;
    r.xy += dv / d * (-sin(x * 9.0)) * a * 0.35;
    r.z += max(0.0, cos(x * 9.0)) * a;
  }
  return r;
}
uniform vec3 uWaterTint;
const float SCALE = ${metre.toFixed(3)}, MAP_HEIGHT = ${H.toFixed(1)};
uniform sampler2D uCurrentTile, uMirror;
uniform mat4 uMirrorVP;
uniform float uMirrorFade;
varying vec2 vDownstream;

// The ribbon coordinates are in metres. Advect two independent patterns
// instead of multiplying time by local speed, which stretches waves forever.
void riverWater(vec3 wp, vec2 slow, vec2 fast, float shore, float flow, float t,
                inout vec3 viewNormal, inout vec3 albedo, inout float rough,
                inout float metal, inout vec3 radiance, out vec4 reflected, out float skyVisibility) {
  vec2 p = wp.xz / SCALE, down = normalize(vDownstream), across = vec2(down.y, -down.x);
  mat2 basis = mat2(across, down);
  float channel = smoothstep(.12, 3.6, shore);
  float shallows = 1. - smoothstep(.05, 2.4, shore);
  float detail = uDetail;

  vec3 curl = texture2D(uCurrentTile, slow * vec2(.094,.064)).rgb - .5;
  vec2 warp = vec2(.83 * curl.x + .15 * curl.z, .74 * curl.y);
  vec2 s = slow + warp, f = fast + warp * .64;
  vec3 pool = texture2D(uCurrentTile, s * vec2(.14,.067)).rgb;
  vec3 rush = texture2D(uCurrentTile, f * vec2(.19,.092)).rgb;
  vec3 stream = mix(pool, rush, .16 + .67 * channel);
  // Crosswaves break the long strands of the current into shifting facets.
  vec2 chop = texture2D(uCurrentTile, vec2(f.y + .23*f.x, f.x - .23*f.y)*vec2(.26,.16)).gb;
  vec2 local = vec2(stream.b - .5, chop.y - .5) * vec2(.26,.295)
             + (stream.rg - .5) * vec2(.19,.22) + vec2(curl.x, chop.x - .5)*.11;
  local *= (.63 + .68 * flow) * (.72 + .28 * detail);
  vec2 velocity = down * (.38 + .59 * flow);
  vec3 impact = touchRipples(p + basis * local * .52, t, velocity);
  vec3 rain = rainRings(p, t, uRain * detail);
  vec2 slope = basis * local + impact.xy * .65 + rain.xy * .72;
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
  viewNormal = normalize(mat3(viewMatrix) * n);
  vec3 eye = vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  float fresnel = pow(1. - clamp(dot(n, eye), 0., 1.), 4.);

  // The grassy bank blocks the low sky in the direction of reflection.
  // Vary the height along the shore and break its outline with the ripples.
  vec3 ray = reflect(-eye,n);
  float towardBank = dot(ray.xz, across) * clamp(slow.x, -1., 1.);
  vec2 bankUV = (p + ray.xz * (1.1 + shore)) * vec2(.095,.14);
  vec3 reeds = texture2D(uCurrentTile, bankUV).rgb;
  float height = .35 + .93*reeds.r + .42*reeds.g;
  float shelter = 1. - smoothstep(-.18,.45, shore * max(.05,ray.y) - height * towardBank);
  skyVisibility = (1. - .68*shelter) * (1. - .43*uRain) * smoothstep(-.42,.35,shore);

  // The bed stays fixed. Only refraction and refracted sunlight move.
  vec2 bedUV = p - slope * (.28 + .42 * channel);
  vec3 gravel = texture2D(uCurrentTile, bedUV * .19).rgb;
  float sand = smoothstep(.21,.77, gravel.r*.42 + gravel.g*.58);

  #ifdef SILT_RIVER
  // Suspended sediment catches diffuse light on the inside of a bend.
  // Darker water in the main channel receives most of its colour from
  // the reflected sky. Let little of the bed show through at this depth.
  vec3 meander=texture2D(uCurrentTile,vec2(s.x*.019,s.y*.008)).rgb;
  float shoal=1.-smoothstep(.22,4.9,shore+.92*curl.x+1.35*(meander.r-.5));
  float clay=clamp(.34*(1.-smoothstep(72.,101.,vChannel.z+vChannel.w))+
                   .46*shoal+.16*meander.r+.14*stream.b,0.,1.);
  vec3 channelColor=mix(vec3(.005,.013,.011),vec3(.017,.035,.028),meander.r);
  vec3 silt=mix(vec3(.017,.024,.014),vec3(.056,.05,.025),gravel.r);
  albedo=mix(channelColor,silt,clay)*(.52+.61*stream.r+.28*pool.b);
  albedo=mix(albedo,vec3(.056,.043,.027)*(.42+.94*gravel.g),shallows*.64*sand);
  albedo*=1.-.52*shelter;
  albedo*=.56+.44*smoothstep(0.,.84,shore);
  albedo*=1.-.26*(1.-smoothstep(19.,32.,abs(mod(wp.z+400.,800.)-400.)));
  skyVisibility*=.46+.28*meander.r;
  #else
  float caustic = 1. - smoothstep(.015,.11, abs(pool.g + .55 * rush.g - .78));
  vec3 bed = mix(vec3(.026,.049,.042), vec3(.115,.145,.091), sand);
  bed *= .7 + .62 * gravel.g + caustic * .43 * (1.-uRain);
  vec3 deep = mix(vec3(.003,.019,.029), vec3(.017,.069,.075), stream.r);
  albedo = mix(deep, bed, shallows * (.82 - .58*fresnel));
  albedo = mix(albedo, vec3(.013,.044,.024) * (.65 + reeds.g), .56*shelter);

  #endif

  // Detached patches of aerated water on the edges and the breaking wake.
  float lace = smoothstep(.53,.82, pool.b*.41 + rush.g*.29 + chop.x*.30);
  float edge = 1. - smoothstep(.03,.58, shore + .26*curl.y);
  float strands = smoothstep(.61,.83,stream.b*.67 + stream.g*.33) * smoothstep(.39,.74, .6*rush.r + .4*chop.x);
  vec2 atlasUV = vec2(.5+vChannel.x/160.,.5+wp.z/MAP_HEIGHT);
  vec3 obstruction = texture2D(obstacles,atlasUV).rgb;
  float contact=obstruction.r;
  vec2 lee = texture2D(obstacles, atlasUV+local*vec2(.034,.002)).rg;
  float whitewater = smoothstep(.095,.74,lee.g) * smoothstep(.31,.74,rush.g*.51+chop.x*.49);
  float crest = smoothstep(.66,.87,stream.b*.53+chop.y*.19+pool.g*.28);
  float glint = crest*smoothstep(.44,.77,rush.g)*channel;
  float churn = min(1., impact.z);
  float foam = clamp(lace * edge * .83 + strands * .33 + whitewater*.72 + lee.r*lace*.44 +
                     churn * (.045 + .68 * smoothstep(.4,.77,chop.x)) + rain.z * .34, 0., 1.);
  foam *= 1.-.92*smoothstep(.32,.89,contact);
  #ifdef SILT_RIVER
  // No luminous base or sun caustics in turbid water under cloud.
  float cover=obstruction.b;
  skyVisibility*=1.-.79*cover;
  float eddy=smoothstep(.31,.73,rush.g*.43+pool.b*.57);
  foam*=.26+.49*churn+.24*whitewater;
  foam+=.42*smoothstep(.04,.57,lee.g)*eddy*(1.-contact);
  albedo*= (1.-.8*contact)*(1.-.55*cover);
  albedo=mix(albedo,vec3(.24,.245,.216),foam);
  rough=.34+.12*shoal+.087*uRain+.15*foam;
  metal=0.;
  float overcast=mix(.32,.94,smoothstep(.19,.87,ray.y));
  radiance+=vec3(.063,.077,.092)*overcast*(.055+2.15*fresnel)*skyVisibility;
  vec3 streak=texture2D(uCurrentTile,f*vec2(.034,.053)+slope*.019).rgb;
  float facet=smoothstep(.62,.81,.48*streak.g+.35*streak.b+.17*pool.r);
  radiance+=vec3(.109,.117,.126)*(glint+.78*facet*channel)*skyVisibility;
  #else
  albedo *= uWaterTint * vec3(.78,.56,.51) * (1. - .86*contact);
  albedo = mix(albedo, vec3(.51,.67,.68), foam * .84);
  rough = mix(.155 + .06*shallows + .052*uRain + .035*(1.-detail), .54, foam);
  metal = (.045 + .15*fresnel) * (1. - foam);
  radiance += vec3(.048,.054,.053)*foam + vec3(.004,.009,.008)*caustic*shallows;

  // Sky gradient and reflected banks share the same normal field.
  float sky = mix(.38,1.,smoothstep(.2,.84,ray.y));
  radiance += vec3(.066,.092,.115)*sky*(.064+fresnel*2.26)*skyVisibility*(1.-foam);
  radiance += vec3(.12,.14,.14)*glint;
  #endif
  radiance *= 1.-.84*contact;
  reflected = vec4(0.);
  if (uMirrorFade > 0.) {
    vec4 clip = uMirrorVP * vec4(wp + vec3(slope.x,0.,slope.y)*3.9, 1.);
    vec2 uv = .5 + .5 * clip.xy / max(.001,clip.w);
    if (clip.w > 0. && all(lessThan(abs(uv - .5),vec2(.5)))) {
      vec4 pose = texture2D(uMirror, uv);
      float border = 1. - smoothstep(.43,.5,max(abs(uv.x - .5),abs(uv.y - .5)));
      float rim = pow(1. - abs(pose.b * 2. - 1.), 2.);
      #ifdef SILT_RIVER
      reflected.rgb=vec3(.004,.008,.007)+vec3(.034,.039,.036)*rim;
      #else
      reflected.rgb = vec3(.003,.011,.017) + vec3(.078,.10,.115) * rim;
      #endif
      reflected.a = pose.a * border * uMirrorFade * (.57 + .36*fresnel) * (1.-foam);
    }
  }
}
`

// A padded ribbon stores signed across-channel position, arc length and
// the two independent bank widths. The current follows every bend.
const rowStep=front.id==='normandia'?1:2
function ribbon(){
  const pos=[],flow=[],channel=[],indices=[]
  let length=0
  for(let z=-H/2;z<=H/2;z+=rowStep){
    const x=river(z),slope=gradient(z)
    if(z>-H/2)length+=Math.hypot(rowStep,x-river(z-rowStep))
    const i=pos.length/3
    for(const side of [-1,1]){
      pos.push(x+side*(bankWidth(z,side)+4),level,z)
      flow.push(slope,1)
      channel.push(side*(bankWidth(z,side)+4),length,bankWidth(z,-1),bankWidth(z,1))
    }
    if(i)indices.push(i-2,i,i-1,i-1,i,i+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('channel',new T.Float32BufferAttribute(channel,4))
  g.setAttribute('downstream',new T.Float32BufferAttribute(flow,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

export function riverWater(scene,clock,bank,objects,treeBatches){
  const target=new T.WebGLRenderTarget(640,400)
  const mirror=new T.OrthographicCamera(),reflected=new T.Scene(),clear=new T.Color()
  const normal=new T.MeshNormalMaterial({side:T.DoubleSide})
  normal.onBeforeCompile=s=>{
    s.vertexShader='varying float waterHeight;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      waterHeight=dot(mvPosition.xyz-viewMatrix[3].xyz,viewMatrix[1].xyz);
    `)
    s.fragmentShader='varying float waterHeight;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      if(waterHeight<.1)discard;
    `)
  }
  // Share the existing instanced batches without changing their parents.
  reflected.overrideMaterial=normal
  reflected.children.push(...objects,...treeBatches)
  const ripples=Array.from({length:8},()=>new T.Vector4(0,0,-99,0))
  const uniforms={
    uWTime:clock,uRain:{value:front.id==='normandia'?.52:0},uRip:{value:ripples},uDetail:{value:1},
    obstacles:{value:bank.map},uCurrentTile:{value:currentTile()},
    uMirror:{value:target.texture},uMirrorVP:{value:new T.Matrix4()},uMirrorFade:{value:0},
    uWaterTint:{value:new T.Vector3(...(winter?[.8,.97,1.3]:desert?[2.6,1.1,.66]:[1.2,1.,.91]))}
  }
  const material=new T.MeshStandardMaterial()
  material.onBeforeCompile=s=>{
    cloudShadow(s)
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=`attribute vec4 channel; attribute vec2 downstream;
      varying vec3 vWp; varying vec4 vChannel; varying vec2 vDownstream;\n`+
      s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vWp=position; vChannel=channel; vDownstream=downstream;
      `)
    s.fragmentShader=waterGLSL+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec2 q=vChannel.xy/SCALE;
      float bankDistance=min(vChannel.z+vChannel.x,vChannel.w-vChannel.x);
      vec2 grit=texture2D(uCurrentTile,vWp.xz*.047).rg;
      float lap=.21*sin(vChannel.y*.92+uWTime*2.14+grit.g*5.);
      float shore=(bankDistance+lap+dot(grit-.5,vec2(2.8,1.26)))/SCALE;
      if(shore<0.)discard;
      float flow=.35+.65*clamp(bankDistance/46.,0.,1.);
      vec2 slow=q-vec2(0.,uWTime*.544), fast=q-vec2(0.,uWTime*1.105);
      vec4 reflection; float skyVisibility;
      riverWater(vWp,slow,fast,shore,flow,uWTime,normal,diffuseColor.rgb,
        roughnessFactor,metalnessFactor,totalEmissiveRadiance,reflection,skyVisibility);
    `).replace('#include <opaque_fragment>',`
      // The sky reflection follows sky irradiance. It cannot light the
      // river by itself at night or under a sheltered overhang.
      #if NUM_HEMI_LIGHTS == 1
        float skyPower=clamp(dot(hemisphereLights[0].skyColor,vec3(.18,.52,.08)),0.,1.);
        outgoingLight-=totalEmissiveRadiance*(1.-skyPower);
        reflection.rgb*=skyPower;
      #endif
      outgoingLight-=totalSpecular*(1.-skyVisibility);
      outgoingLight/=1.+.59*max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
      outgoingLight=mix(outgoingLight,reflection.rgb,reflection.a);
      #include <opaque_fragment>
    `)
  }
  const mesh=new T.Mesh(ribbon(),material)
  mesh.name='Corriente';mesh.receiveShadow=true;scene.add(mesh)
  const drift=desert?null:floatingLeaves(scene,mesh.geometry)
  const aim=new T.Vector3()
  let next=0,lastKey=''
  return {
    impact(x,z,time,strength){
      ripples[next].set(x/metre,z/metre,time,strength)
      next=(next+1)%ripples.length
    },
    reflect(renderer,cam,center,layout){
      const {k,span,widthX,widthZ}=layout
      uniforms.uDetail.value=T.MathUtils.smoothstep(k,3,13)
      uniforms.uMirrorFade.value=T.MathUtils.smoothstep(k,1.6,4.3)
      const near=Math.abs(center.x-river(center.z))<widthX*.5+widthZ*.57+bankWidth(center.z,-1)+30
      mesh.visible=near
      drift?.(clock.value,near?uniforms.uDetail.value:0)
      if(!near||!uniforms.uMirrorFade.value)return
      // Moving ripples distort this static projection in the fragment shader.
      // Redraw only on camera changes and when an impact moves the tree batches.
      const version=treeBatches.reduce((n,m)=>n+m.instanceMatrix.version,0)
      const key=[center.x,center.z,span,layout.depth,layout.yaw,version].join()
      if(lastKey===key)return
      lastKey=key
      mirror.copy(cam)
      mirror.position.y=2*level-cam.position.y
      mirror.lookAt(aim.set(center.x,2*level-layout.elevation,center.z))
      mirror.updateMatrixWorld()
      uniforms.uMirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
      renderer.getClearColor(clear)
      try{
        renderer.setRenderTarget(target);renderer.setClearColor(0,0)
        renderer.render(reflected,mirror)
      }finally{
        renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha)
      }
    }
  }
}

// A folded leaf blade with a dark underside. Travel along the same arc
// length as the two advected wave layers, including on tight bends.
function floatingLeaves(scene,geometry){
  const r=random(front.seed+182)
  const blade=new T.BufferGeometry()
  blade.setAttribute('position',new T.Float32BufferAttribute([
    0,0,-.55,-.23,.04,-.14,-.17,0,.24,0,.018,.49,.19,.03,.26,.26,0,-.1,0,.081,0
  ],3))
  blade.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6])
  blade.computeVertexNormals()
  const channel=geometry.getAttribute('channel')
  const length=channel.getY(channel.count-1)
  const drift=Array.from({length:winter?230:1050},()=>{
    const side=r()<.5?-1:1,d=.96-.77*r()**2
    return {offset:side*d,origin:r()*length,speed:metre*.85*(1.23-.75*d)*(.82+r()*.4),
      phase:r()*6.28,spin:r()*.54-.27,size:.34+r()*.45}
  })
  const mat=new T.MeshLambertMaterial()
  const mesh=new T.InstancedMesh(blade,mat,drift.length)
  const colors=[0x985530,0xd5a247,0x977432,0x91723c,0xb95725,0x807338]
  drift.forEach((d,i)=>mesh.setColorAt(i,new T.Color(colors[i%colors.length])))
  mesh.frustumCulled=false;mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const dummy=new T.Object3D()
  let previous=-1,scale=0
  return (time,detail)=>{
    mesh.visible=detail>.02
    if(!mesh.visible||time===previous&&detail===scale)return
    previous=time;scale=detail
    drift.forEach((d,i)=>{
      const distance=(d.origin+time*d.speed)%length
      let lo=0,hi=channel.count/2-1
      while(hi-lo>1){
        const m=(lo+hi)>>1
        if(channel.getY(m*2)<distance)lo=m
        else hi=m
      }
      const u=(distance-channel.getY(lo*2))/(channel.getY(hi*2)-channel.getY(lo*2))
      const z=rowStep*(lo+u)-H/2
      const x=river(z)+d.offset*bankWidth(z,d.offset)+.31*Math.sin(d.phase+time*.89)
      dummy.position.set(x,level+.027,z)
      dummy.rotation.y=d.phase+time*d.spin+.22*Math.sin(time*1.3+d.phase)
      dummy.scale.setScalar(d.size*Math.sqrt(detail))
      dummy.updateMatrix()
      mesh.setMatrixAt(i,dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate=true
  }
}
