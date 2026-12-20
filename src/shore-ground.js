import * as T from 'three'
import {bocage,river} from './world.js'

// The ground mesh is much coarser than the water ribbon. Interpolate the
// distance to each shore and break the high-water mark with soil noise.
export function shoreGround(plane){
  const p=plane.attributes.position,values=new Float32Array(p.count*4)
  for(let i=0;i<p.count;i++){
    const z=-p.getY(i),dx=p.getX(i)-river(z)
    const {width,rock,marsh,bar}=bocage.plain.bank(z,dx)
    values.set([Math.abs(dx)-width,rock,marsh,bar],4*i)
  }
  plane.setAttribute('bankProfile',new T.BufferAttribute(values,4))
}

export const shoreGLSL=`
  float shoreRoughness=roughness;
  if(shoreData.x<56.){
    // Ragged fans of silt on low bars, narrower exposed shingle on scarps.
    float gravel=shoreData.y;
    float marsh=shoreData.z;
    float bar=shoreData.w;
    float reach=8.+10.*marsh+18.*bar+4.*gravel;
    float ragged=16.*(sod.r-.5)+8.*(sod.g-.5)+4.*(grit.g-.5);
    float dist=shoreData.x+ragged;
    float shoreMix=1.-smoothstep(.36*reach,reach+5.,dist);
    float soak=1.-smoothstep(.3,reach*.73+2.,dist);
    vec3 mud=mix(earth*.9,clay*.57,.38)*vec3(1.24,.84,.52);
    mud*=.21+.78*sod.g+.89*grit.b;
    float scuff=smoothstep(.48,.71,.41*sod.g+.31*sod.r+.28*grit.b);
    mud*=.72+.63*scuff;
    mud=mix(mud,mud*vec3(.31,.39,.43),soak);
    float pools=soak*smoothstep(.58,.71,.79*sod.r+.21*grit.b+.08*marsh);
    mud=mix(mud,vec3(.031,.039,.033)*(.63+.6*grit.g),pools);
    float stones=smoothstep(.41,.77,gravel*.68+.31*sod.g+.26*grit.b);
    vec3 bank=mix(mud,shingle*(1.-.54*soak),stones);
    base=mix(base,bank,shoreMix);
    shoreRoughness=mix(roughness,.86-.23*soak-.23*pools,shoreMix);
  }
`
