import {deepenShade} from './shade.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {wear} from './patina.js'
import {random} from './world.js'
import {desert} from './theaters.js'

const box=new T.BoxGeometry(),drum=new T.CylinderGeometry(.5,.5,1,16)
const ironHandle=new T.TorusGeometry(.49,.026,5,16,Math.PI)
const plain=new T.MeshStandardMaterial({roughness:.9})
const rope=new T.MeshStandardMaterial({map:wear,roughness:1})
const mortar=new T.CylinderGeometry(.5,.5,1,24,1,true)
const core=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1})

// Wedge-shaped blocks with softened arrises and chipped corners.
// Local +Z is the outside of the ring. Its inner face sees much less light.
function block(seed){
  const g=new RoundedBoxGeometry(1,1,1,1,.147),p=g.attributes.position
  const shade=[],corner=seed%2?-1:1
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const chip=Math.max(0,corner*x+y+z-1.01)
    const grit=Math.sin(x*17+seed+z*21)*Math.cos(12*y+z*11)
    p.setXYZ(i,x*(1+z*.43)+.029*grit,y+.047*grit-.57*chip,z+.044*Math.sin(x*18+y*13+seed)-chip*.36)
    const seam=Math.max(0,Math.abs(x)+Math.abs(y)+Math.abs(z)-1.21)
    const v=(.17+.83*(z+.5))*(.64+.36*(y+.5))*(1-.57*chip-1.7*seam)
    shade.push(v,v,v)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  g.computeVertexNormals()
  return g
}
const stones=[block(172),block(1317),block(3561)]
const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.98,bumpMap:wear,bumpScale:.14})
stone.onBeforeCompile=s=>{
  deepenShade(s,.64)
  s.vertexShader='varying vec3 rockP;\n'+s.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    rockP=(instanceMatrix*vec4(position,1.)).xyz;
    vBumpMapUv=(rockP.xz+rockP.y*vec2(.56,.87))*.63;
  `)
  s.fragmentShader='varying vec3 rockP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 st=rockP.xz+rockP.y*vec2(.17,.77);
    vec3 p=texture2D(bumpMap,st*.25).rgb;
    vec3 grit=texture2D(bumpMap,vBumpMapUv).rgb;
    float damp=smoothstep(.44,.67,p.r*.66+grit.g*.34);
    float lichen=smoothstep(.522,.624,p.g*.51+grit.r*.29+grit.g*.2);
    vec4 grain=texture2D(bumpMap,st*1.62);
    float fissure=(1.-grain.a)*smoothstep(.47,.69,grit.g);
    diffuseColor.rgb*=.21+.78*grit.b+.34*p.g+.54*grain.b;
    diffuseColor.rgb*=1.-.41*fissure;
    diffuseColor.rgb*=1.-.47*damp;
    vec3 growth=${desert?'vec3(.23,.15,.091)':'vec3(.064,.085,.024)'};
    diffuseColor.rgb=mix(diffuseColor.rgb,growth*(.27+grit.g),lichen*.8);
  `)
}
const water=new T.MeshPhongMaterial({color:0x182927,specular:0x394746,shininess:32,bumpMap:wear,bumpScale:.06})
water.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float radius=length(vBumpMapUv-.5);
    float sparkle=texture2D(bumpMap,vBumpMapUv).g;
    float reflection=smoothstep(.38,.65,sparkle)*smoothstep(.17,.81,vBumpMapUv.y);
    float ripples=smoothstep(.72,1.,cos(radius*94.+sparkle*2.));
    diffuseColor.rgb*=.55+sparkle*.91;
    diffuseColor.rgb+=vec3(.032,.059,.066)*reflection*(.46+.54*ripples);
    diffuseColor.rgb*=1.-.88*smoothstep(.23,.47,radius);
  `)
}

export function well(add,shade,ax,az,i,wood,oxide){
  const r=random(10127+i*731)
  const part=(x,y,z,...args)=>add(ax+x,y,az+z,...args)
  const stonesPalette=desert?[0xb79e79,0xc3a577,0x907655,0xb18661,0x907961]:
    [0x9b917d,0x767365,0xa89e8a,0x867260,0x75685d,0x817d72,0x68665b]
  const timber=[0xb39d7a,0x846c55,0x998574,0x7b654e,0xa09076]
  const pick=palette=>palette[Math.floor(r()*palette.length)]
  const metal=0x948471
  // The mortar is recessed behind the faces. Vary the joints but close
  // each course exactly, even with a different number of stones per layer.
  part(0,1.03,0,5.75,2.47,5.75,0x38332c,mortar,core)
  part(0,.51,0,4.59,.089,4.59,0xffffff,drum,water)
  const offset=r()*6.28
  for(let row=0;row<4;row++){
    const cap=row===3,count=(cap?10:13)+Math.floor(r()*3)
    const step=Math.PI*2/count
    let start=offset+.5*step*row
    for(let j=0;j<count;j++){
      const end=offset+step*(j+1+row*.5+(j===count-1?0:(r()-.5)*.39))
      const a=(start+end)/2,radius=2.54+(r()-.5)*.16
      const x=radius*Math.sin(a),z=radius*Math.cos(a)
      const width=2*radius*Math.tan((end-start)/2)
      const y=.191+row*.674+(r()-.5)*.103
      const tint=new T.Color(pick(stonesPalette)).multiplyScalar([.54,.71,.88,1.07][row])
      part(x,y,z,width*(.97+r()*.055),cap?.52+r()*.17:.715+r()*.13,cap?1.31+r()*.13:1.08+r()*.14,
        tint,pick(stones),stone,(r()-.5)*.123,a,(r()-.5)*.129)
      start=end
    }
  }
  // Damp rubble and loose chips around the foot of the curb.
  for(let j=0;j<19;j++){
    const a=offset+j*2.41,rad=3.11+r()*.66,k=.19+r()*.62
    part(Math.sin(a)*rad,.01,Math.cos(a)*rad,k,k*.59,k*.76,pick(stonesPalette),pick(stones),stone,r(),r()*6,r())
  }
  shade(ax,az,4.62)
  for(const sign of [-1,1]){
    const x=sign*2.55
    part(x,5.06,0,.46,5.42,.56,pick(timber),box,wood,0,0,sign*.026)
    for(const y of [2.84,3.19,5.12,7.31])part(x,y,0,.57,.127,.64,metal,box,oxide)
    part(x,5.12,0,.69,.69,.69,metal,drum,oxide,0,0,Math.PI/2)
    for(const side of [-1,1]){
      part(x,7.735,side*1.18,.27,.29,2.97,pick(timber),box,wood,side*.49)
      part(x,6.79,side*.73,.2,.22,2.14,pick(timber),box,wood,-side*.72)
    }
    part(0,7.11,sign*2.16,7.23,.22,.29,pick(timber),box,wood)
  }
  // Overlapping shingles, shortened at the eaves where boards have split.
  const missing=r()<.45?Math.floor(r()*9):-1
  for(const side of [-1,1])for(let row=0;row<3;row++){
    const run=.49+row*.91
    for(let j=0;j<10;j++){
      if(side>0&&row===2&&j===missing)continue
      const x=(j-4.5)*.723+(row%2?.095:0)
      const d=1.17+r()*.21-(row===2&&r()<.17?.35:0)
      part(x,8.64-run*.47-row*.048,side*run*.88,.696+r()*.036,.147,d,pick(timber),box,wood,
        side*.49+(r()-.5)*.086,(r()-.5)*.055,(r()-.5)*.059)
      if(row===2)part(x,7.27,side*2.27,.076,.125,.076,metal,drum,oxide,side*.49)
    }
  }
  part(0,8.68,0,7.51,.23,.45,pick(timber),box,wood,0,0,.009)
  // Windlass, iron collars, hand crank and coiled hemp line.
  const axis=Math.PI/2
  part(0,5.12,0,.46,7.06,.46,0x897254,drum,wood,0,0,axis)
  for(const x of [-3.3,-2.03,-.92,.86,2.14,3.21])part(x,5.12,0,.55,.156,.55,metal,drum,oxide,0,0,axis)
  for(let j=0;j<14;j++)part(-.74+j*.108,5.12,0,.66+r()*.09,.107,.69,0xb39771,drum,rope,0,0,axis)
  part(-3.56,4.62,.18,.16,1.27,.19,metal,box,oxide,-.34)
  part(-3.96,4.04,.38,.226,.94,.226,0xa37e53,drum,wood,0,0,axis)
  // A stave bucket, either raised from the shaft or resting on the rim.
  const raised=r()<.44
  const x=raised?.21:-.79,z=raised?.27:2.36,y=raised?1.09+r()*.98:2.49
  part(.21,raised?(5.12+y+1.63)/2:2.77,.279,.093,raised?5.12-y-1.63:4.7,.093,0xb7956c,drum,rope)
  part(x,y+.13,z,1.02,.17,1.02,0x27221e,drum,plain)
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    part(x+.49*Math.sin(a),y+.575,z+.49*Math.cos(a),.263,1.11+r()*.096,.091,pick(timber),box,wood,.073,a)
  }
  for(const h of [.21,.89,1.12])part(x,y+h,z,1.09+h*.15,.083,1.09+h*.15,metal,mortar,oxide)
  part(x,y+1.02,z,1.11,1.22,1.11,metal,ironHandle,oxide)
}
