import {wear} from './weather-map.js'
import {deepenShade} from './shade.js'
import * as T from 'three'
import {crossings,railways,segments,wallDistance,nearRails} from './stalingrad-map.js'
import {altitude,houses,random} from './world.js'

const iron=0x423832,rust=0x70412b,bone=0xb3a58b,red=0x854737,tar=0x362f28
const railHead=new T.MeshStandardMaterial({roughness:.31,metalness:.45})
const glass=new T.MeshStandardMaterial({roughness:.2,metalness:.14})
const hub=new T.CylinderGeometry(.5,.5,1,16).rotateZ(Math.PI/2)
export const enamel=new T.MeshStandardMaterial({roughness:.93,bumpMap:wear,bumpScale:.18})
enamel.onBeforeCompile=s=>{
  deepenShade(s,.48)
  // Flaked paint exposes dark timber and iron. Use local coordinates so
  // wear stays attached to the beam when a tank knocks it over.
  s.vertexShader='varying vec3 timberP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 ext=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 lp=position*ext;
    float along=ext.z>ext.y?lp.z:lp.y;
    float across=position.x+(ext.z>ext.y?position.y:position.z);
    vBumpMapUv=vec2(.19*across,.135*along)+fract(float(gl_InstanceID)*vec2(.183,.739));
    timberP=abs(position);
  `)
  s.fragmentShader='varying vec3 timberP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec4 grain=texture2D(bumpMap,vBumpMapUv);
    float streak=texture2D(bumpMap,vBumpMapUv*vec2(3.9,.37)).g;
    float rim=max(timberP.x+timberP.y,max(timberP.x+timberP.z,timberP.y+timberP.z));
    float bare=smoothstep(.52,.67,grain.r+.37*(streak-.5)+.12*smoothstep(.86,.99,rim));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.059,.035),bare*.85);
    diffuseColor.rgb*=(.36+.76*grain.b+.41*streak)*(.74+.26*grain.a);
  `)
}
const round=new T.CylinderGeometry(.5,.5,1,12)
function inDeck(x,z){
  return crossings.some(c=>{
    const dx=x-c.x,dz=z-c.z
    return Math.abs(dx*c.dx+dz*c.dz)<c.half+3&&Math.abs(dx*c.dz-dz*c.dx)<c.r+5
  })
}
export function railway(put,shadows,box,ties,stone){
  // Keep the workshop wood tint on the sleepers and timber deck.
  ties.bumpMap=wear
  ties.bumpScale=.14
  ties.onBeforeCompile=enamel.onBeforeCompile
  const r=random(4326)
  for(const [index,points] of railways.entries()){
    const path=segments(points)
    let travel=0,nextTie=.76
    for(const l of path){
      const point=(t,d)=>({x:l.x+t*l.dx-d*l.dz,z:l.z+t*l.dz+d*l.dx})
      // A continuous distance counter keeps identical sleeper spacing
      // through the transition curves and short lengths next to a switch.
      for(;nextTie<travel+l.length;nextTie+=1.85){
        const t=nextTie-travel,{x,z}=point(t,0)
        if(index===2&&nearMain(x,z,6.4))continue
        const deck=inDeck(x,z)
        if(deck){
          // Roadway planks sit flush with the rail head. Leave the flange
          // channels open and provide check rails on the inside.
          for(const d of [0,-2.96,2.96,-4.7,4.7]){
            const q=point(t,d)
            put(q.x,.24,q.z,1.79,.51,d?1.65:2.71,r()<.4?0x5d5044:0x776855,0,-l.angle,0,box,ties)
          }
        }else{
          const a=point(t,-3),b=point(t,3),roll=-Math.atan((altitude(b.x,b.z)-altitude(a.x,a.z))/6)
          put(x,.18,z,.64,.37,6.45+r()*.35,r()<.5?0x554639:0x6a584a,roll,-l.angle,0,box,ties)
          for(const s of [-1,1]){
            const q=point(t,s*1.94)
            put(q.x,.39,q.z,.55,.1,.89,iron,0,-l.angle)
            const bolt=point(t,s*2.26)
            put(bolt.x,.47,bolt.z,.18,.14,.18,0x887963,0,-l.angle)
          }
        }
        for(let j=0;j<(deck?0:8);j++){
          const q=point(t+r(),(j%2?1:-1)*(2.8+r()*2.9)),size=.19+r()*.49
          put(q.x,.08,q.z,size,size*.57,size*.75,[0x89786b,0x696463,0x48413c,0x574c40][j%4],r(),r()*4,0,stone)
        }
      }
      travel+=l.length
      const n=Math.ceil(l.length/3)
      for(let i=0;i<n;i++)for(const s of [-1,1]){
        function beam(d,y,w,h,color,mat){
          const a=point(i*l.length/n,s*d),b=point((i+1)*l.length/n,s*d)
          const x=(a.x+b.x)/2,z=(a.z+b.z)/2
          const ya=altitude(a.x,a.z),yb=altitude(b.x,b.z)
          put(x,(ya+yb)/2-altitude(x,z)+y,z,Math.hypot(l.length/n,yb-ya)+.09,h,w,color,
            0,-l.angle,Math.atan2(yb-ya,l.length/n),box,mat)
        }
        beam(1.94,.45,.42,.22,rust)
        beam(1.94,.61,.265,.135,0xcac4b9,railHead)
        const q=point((i+.5)*l.length/n,0)
        if(inDeck(q.x,q.z))beam(1.48,.52,.15,.18,iron)
      }
    }
  }
  function nearMain(x,z,margin){
    return main.some(l=>{
      const t=(x-l.x)*l.dx+(z-l.z)*l.dz
      return t>=0&&t<=l.length&&Math.abs((x-l.x)*l.dz-(z-l.z)*l.dx)<margin
    })
  }
  // A sign faces each approach. Paired lines share the same gate.
  for(const c of crossings)for(const side of [-1,1]){
    const along=side*(c.half+5)
    const right=-side*(c.r+2.55)
    const x=c.x+c.dx*along-c.dz*right,z=c.z+c.dz*along+c.dx*right
    const base=altitude(x,z)
    function part(u,y,v,w,h,d,color,angle=0,geo=box,mat){
      const px=x+c.dx*u-c.dz*v,pz=z+c.dz*u+c.dx*v
      put(px,y+base-altitude(px,pz),pz,w,h,d,color,angle,-c.angle,0,geo,mat)
    }
    const age=random(Math.round(x*631+z*127))
    // Two narrow planks bolted to a tarred post, with a hooded reflector.
    // The rear plank sits behind the front one, clear of the centre bolt.
    put.prop('sign',x,z,.86,.86,c.angle,()=>{
      part(0,.2,0,.86,.44,.86,0x776b57,0,box,enamel)
      part(0,3.91,0,.4,7.8,.42,0x73614c,0,box,enamel)
      part(0,1.13,0,.44,1.54,.46,tar,0,box,enamel)
      for(const y of [1.8,5.6,7.12])part(0,y,0,.48,.105,.5,iron)
      const skew=(age()-.5)*.19
      for(const sign of [-1,1]){
        const theta=sign*.55+skew,offset=(sign===1?.43:.27)*side
        const broken=age()<.21
        for(const edge of [-1,1]){
          const length=broken&&edge===-1?1.52:2.54
          const strip=(a,b,col)=>part(offset,7.13-(a+b)*.5*edge*Math.sin(theta),
            (a+b)*.5*edge*Math.cos(theta),.145,.48,b-a,col,theta,box,enamel)
          if(length<2)strip(0,length,bone)
          else{strip(0,1.82,bone);strip(1.82,2.45,red);strip(2.45,length,0x89755b)}
        }
      }
      part(.54*side,7.13,0,.17,.25,.25,iron,0,hub)
      part(.4*side,5.09,0,.56,1.41,1.41,tar,0,hub,enamel)
      part(.7*side,5.09,0,.12,1.07,1.07,0x635345,0,hub)
      part(.78*side,5.09,0,.09,.83,.83,0x591d15,0,hub,glass)
      part(.85*side,5.81,0,1.1,.095,1.35,iron)
      for(const sign of [-1,1])part(.86*side,5.65,sign*.63,.95,.33,.07,iron)
    })
    for(const k of [1,2,3]){
      const u=side*(1.7+4.5*k),lean=(age()-.5)*.18,h=1.84+.56*age()
      if(houses.some(b=>wallDistance(b,x+u*c.dx,z+u*c.dz)<2)||nearRails(x+u*c.dx,z+u*c.dz,1))continue
      put.prop('marker',x+u*c.dx,z+u*c.dz,.42,.42,c.angle,()=>{
        part(u,h*.5,0,.42,h,.42,0x55483b,lean,round,enamel)
        part(u,h*.83,h*.33*Math.sin(lean),.43,.4,.43,0xa09276,lean,round,enamel)
      })
    }
    if(c.r>=10){
      const u=side*2.65,pivot=2.92,tilt=1.15+age()*.23
      const along=Math.sin(tilt),across=Math.cos(tilt)
      const length=10.3+age()*1.86
      put.prop('gate',x+u*c.dx,z+u*c.dz,1.29,1.08,c.angle,()=>{
        // Forked pivot, through axle and a short iron counterweight.
        part(u,.19,0,1.29,.43,1.08,0x645d50,0,box,enamel)
        for(const edge of [-1,1]){
          part(u+edge*.36,1.74,0,.24,2.86,.48,0x62513d,0,box,enamel)
          part(u+edge*.36,2.89,0,.3,.65,.61,iron,0,box,enamel)
          part(u+edge*.56,pivot,0,.16,.33,.33,0x796956,0,hub)
        }
        part(u,pivot,0,1.1,.25,.25,tar,0,hub)
        function arm(a,b,w,h,col){
          const d=(a+b)/2
          part(u,pivot+d*along,side*d*across,w,h,b-a,col,-side*tilt,box,enamel)
        }
        arm(-2.31,-.62,.78,.68,iron)
        arm(-.62,.76,.41,.45,0x58483b)
        for(let j=0;j<7;j++){
          const a=.76+(length-.76)*j/7,b=.76+(length-.76)*(j+1)/7
          arm(a,b,.25-j*.012,.36-j*.019,j%2?red:bone)
        }
        for(const d of [-1.97,-.95])arm(d,d+.12,.82,.72,0x746653)
        for(const d of [.28,.77,3.61])arm(d,d+.1,.44,.47,0x423e36)
      })
    }
    shadows.push([x,z,3,null,.83])
  }
}
const main=segments(railways[1])
