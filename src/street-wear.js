import {enamel} from './railway.js'
import {dustTrails,burntTrees} from './street-collapse.js'
import {streetSack} from './sandbags.js'
import {block as brick,masonryFinish} from './street-stone.js'
import * as T from 'three'
import {random,houses,craters,road,ruins} from './world.js'
import {streets,segments,nearRails,gap,worldPoint,wallDistance,plaza,shore} from './stalingrad-map.js'

const lanes=streets.flatMap(s=>segments(s.points).map(l=>({...l,r:s.width/2})))
const onLane=(l,u,v)=>({x:l.x+l.dx*u-l.dz*v,z:l.z+l.dz*u+l.dx*v})
const nearCross=(l,x,z,r)=>lanes.some(o=>o!==l&&gap(x,z,o)<r)||nearRails(x,z,8)
const pebbles=[0x985537,0x814b35,0xaa8f71,0x757266,0x453a33,0x61534a]
const cylinder=new T.CylinderGeometry(.5,.5,1,14)
const wheel=new T.TorusGeometry(.46,.046,5,18)
const bags=[streetSack(962,false),streetSack(317,true)]
const clay=[0x814531,0x694437,0x955643,0x774736,0x623b31,0x88543c,0x724333]

// A sparse transparent layer over the paving. The channels encode soot,
// mud and brick dust; alpha controls the amount of surviving surface.
export function streetScars(){
  const c=document.createElement('canvas')
  c.width=3600;c.height=2400
  const ctx=c.getContext('2d'),r=random(1942119)
  ctx.translate(1800,1200);ctx.lineCap=ctx.lineJoin='round'
  function patch(x,z,a,b,color,strength,angle=0){
    ctx.save();ctx.translate(x,z);ctx.rotate(angle);ctx.scale(a,b)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(.52,color+'ad');g.addColorStop(1,color+'00')
    ctx.fillStyle=g;ctx.globalAlpha=strength;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  // Powder radiates from each breach and collects at the gutter.
  for(const b of houses){
    const hits=b.stage?7:2
    for(let i=0;i<hits;i++){
      const q=worldPoint(b,(r()-.5)*b.w,(i%2?1:-1)*(b.h/2+r()*13))
      patch(q.x,q.z,12+r()*23,5+r()*14,b.stage?'#873e17':'#65533c',b.stage?.71:.48,b.angle+r()-.5)
      patch(q.x-3,q.z,8+r()*10,4+r()*5,'#1d1914',.72,b.angle)
    }
  }
  for(const l of lanes){
    ctx.save();ctx.translate(l.x,l.z);ctx.rotate(l.angle)
    for(let u=r()*15;u<l.length;u+=7+r()*16){
      const v=(r()<.5?1:-1)*(l.r-1+r()*5)
      patch(u,v,12+r()*13,2+r()*5,'#241f17',.35+r()*.61,r()*.14-.07)
      if(r()<.6)patch(u+3,v+3,8+r()*12,3+r()*4,'#a47b4c',.29+r()*.49)
    }
    for(let u=r()*50;u<l.length;u+=39+78*r()){
      const v=(r()-.5)*l.r*1.73
      // Scuffed patch with radial fissures, broken aggregate and grit.
      const radius=1.7+r()*4
      patch(u,v,radius*2.9,radius*2,'#443a2c',.86,r()*3)
      ctx.fillStyle='#221d19ca'
      ctx.beginPath()
      for(let j=0;j<19;j++){
        const t=j*6.283/19,d=radius*(.37+.71*r())
        ctx.lineTo(u+Math.cos(t)*d,v+Math.sin(t)*d*.62)
      }
      ctx.closePath();ctx.fill()
      for(let j=0;j<6;j++){
        let x=u,z=v,t=r()*6.28
        ctx.beginPath();ctx.moveTo(x,z)
        for(let k=0;k<4;k++){
          t+=r()*1.45-.72
          x+=Math.cos(t)*(1+r()*3.3);z+=Math.sin(t)*(1+r()*2.1)
          ctx.lineTo(x,z)
        }
        ctx.strokeStyle='#180f0abe';ctx.lineWidth=.43+r()*.55;ctx.stroke()
      }
      for(let j=0;j<39;j++){
        const t=r()*6.28,d=r()*radius*2.25
        ctx.fillStyle=j%3?'#baa17f95':'#100d08cc'
        ctx.fillRect(u+d*Math.cos(t),v+d*Math.sin(t)*.73,.3+r()*1.2,.46+r()*.86)
      }
    }
    if(l.r>=8)for(let u=8;u<l.length-35;u+=66+r()*110){
      const v=(r()-.5)*l.r,bend=(r()-.5)*l.r,len=31+r()*56
      for(const side of [-2.9,2.9]){
        ctx.beginPath();ctx.moveTo(u,v+side)
        ctx.quadraticCurveTo(u+len*.67,v+side+bend,u+len,v+side+bend*.6)
        ctx.lineWidth=.8+r()*.94;ctx.strokeStyle='#16100d8c';ctx.stroke()
      }
    }
    ctx.restore()
  }
  for(const {x,z,r:rad} of craters){
    patch(x,z,rad*2.3,rad*1.8,'#4c3320',.81,r()*6)
    patch(x,z,rad,rad*.86,'#161515',.92)
  }
  // Overlapping patches follow the wind and the long axis of each wreck.
  function burn(x,z,angle,scale){
    patch(x,z,scale*1.15,scale*.78,'#55321c',.81,angle)
    for(let j=0;j<19;j++){
      const a=r()*6.283,d=r()*scale*.73,u=x+d*Math.cos(a),v=z+d*Math.sin(a)
      const size=scale*(.21+r()*.4)
      patch(u,v,size,size*(.32+.37*r()),j%4?'#140f0c':'#362620',.87,angle+.57*r())
    }
    patch(x,z,scale*.78,scale*.4,'#0b0c0d',.96,angle)
  }
  for(const b of houses)if(b.stage===2||b.stage===1&&b.id%5===1){
    const q=worldPoint(b,(r()-.5)*b.w,b.h/2)
    burn(q.x,q.z,b.angle,20+r()*29)
  }
  // Windrows of powdered brick, ash and shattered glass along both gutters.
  // Gaps in the streaks leave the wheel paths readable.
  const grit=random(551)
  for(const l of lanes){
    ctx.save();ctx.translate(l.x,l.z);ctx.rotate(l.angle)
    for(const side of [-1,1])for(let i=8;i<l.length-6;i+=13+grit()*32){
      const v=side*(l.r-1.8),q=onLane(l,i,v)
      if(nearCross(l,q.x,q.z,5)||plaza(q.x,q.z))continue
      const long=11+grit()*21,w=2.2+grit()*5
      patch(i,v,long,w,grit()<.48?'#572d18':'#211a14',.74,.18*grit()-.09)
      for(let j=0;j<55;j++){
        const u=i+(grit()-.5)*long*1.6,t=v+(grit()-.5)*w*1.75
        ctx.fillStyle=['#311e15d4','#110f0de3','#a68662b2','#bda581bd'][j%4]
        ctx.fillRect(u,t,.45+grit()*1.95,.31+grit()*1.36)
      }
    }
    ctx.restore()
  }
  dustTrails(ctx,patch)
  for(const t of burntTrees)burn(t.x,t.z,t.x*.12,8)
  for(const p of ruins)burn(p.x,p.z,p.angle,p.kind==='tip'?16:25)
  return new T.CanvasTexture(c)
}
export const scarGLSL=`
  vec4 trace=texture2D(scarTex,vMapUv+(grit.rg-.5)*vec2(.00037,.00055));
  vec3 patina=pow(trace.rgb,vec3(2.12))*(.38+1.15*grit.b+.54*sod.r);
  float stain=clamp(trace.a*(.74+.6*(sod.g-.5)+.54*(grit.b-.5)),0.,.91);
  base=mix(base,patina,stain*(1.-ballast*.68)*(1.-ash*.8));
  float charred=trace.a*(1.-smoothstep(.074,.22,trace.r));
  float pools=smoothstep(.56,.67,.38*trace.a+.36*field.r+.27*sod.g+.12*(grit.r-.5));
  pools*=(1.-charred)*smoothstep(.17,.52,trace.a)*(1.-ballast)*(1.-walkway*.73);
  base=mix(base,vec3(.08,.093,.099)*(.56+.87*sod.b),pools*.82);
  // Settling snow survives in the lee of walls. Roads, wheel ruts, blast
  // marks and the riverbank retain their exposed, wet material.
  float flurry=.45*field.r+.26*sod.r+.18*sod.g+.11*grit.b;
  float settled=smoothstep(.49,.621,flurry+.038*walkway-.09*intact*(1.-walkway)-.057*ballast);
  settled*=1.-clamp(stain*1.36+charred+depth+ash+mask.b+pools*.91,0.,1.);
  vec3 frost=vec3(.59,.69,.78)*(.61+.66*grit.b+.18*sod.g);
  base=mix(base*vec3(.94,.99,1.065),frost,.84*settled);
`

export function streetFurniture(put,shadows,box,stone,plants,chips){
  const r=random(8236),iron=0x332e2a,oak=0x76533a
  function clear(x,z,margin){
    return x<shore(z)-39&&!ruins.some(b=>wallDistance(b,x,z)<margin+2)&&!houses.some(b=>Math.abs(b.x-x)<85&&Math.abs(b.z-z)<85&&wallDistance(b,x,z)<margin)
  }
  function debris(x,z,n,size){
    for(let j=0;j<n;j++){
      const t=6.28*r(),d=size*r(),u=x+d*Math.cos(t),v=z+d*Math.sin(t)
      const s=(.24+r()**2*1.38)*(1-.49*d/size)
      if(j%13===0)put(u,.068,v,1+r(),.035,.74+r()*.59,0x998971,0,r()*5,.033,box,chips)
      else put(u,.095,v,s*1.67,s*.55,s,pebbles[j%6],r()*.6,r()*6,r()-.5,stone,chips)
    }
    shadows.push([x,z,size*.85,null,.51])
  }
  function cluster(x,z,angle,kind){
    const c=Math.cos(angle),s=Math.sin(angle)
    const piece=(u,y,v,w,h,d,color,rz=0,geo=box,rx=0,ry=0,mat)=>
      put(x+c*u-s*v,y,z+s*u+c*v,w,h,d,color,rx,-angle+ry,rz,geo,mat)
    const wear=random(Math.round(657*x+187*z))
    function sack(u,y,v,length,tilt,yaw,torn=false){
      const {geometry,material}=bags[+torn]
      const tint=[0xc6bdac,0xb4ada2,0xb2ad91,0xdbd0bf,0x989483][Math.floor(wear()*5)]
      piece(u,y,v,length,.66+.13*wear(),1.36+wear()*.2,tint,tilt,geometry,(wear()-.5)*.3,yaw,material)
    }
    if(kind===0){
      put.prop('cart',x+c*2.3,z+s*2.3,13.6,5.4,angle,()=>{
        // A damaged handcart, spoked wheels and projecting shafts.
        for(const sign of [-1,1]){
          piece(0,1.58,sign*2.5,3.42,3.42,3.42,iron,0,wheel)
          for(let j=0;j<5;j++)piece(0,1.58,sign*2.5,3.02,.17,.17,oak,j*.628)
          piece(0,1.58,sign*2.5,.64,.64,.8,iron)
          piece(3.1,1.35,sign*1.7,12,.41,.39,oak,-.128)
          for(let j=0;j<3;j++)piece(-.7,2.4+j*.59,sign*2.07,7.38,.51,.26,oak,-.128)
        }
        for(let j=0;j<8;j++)piece(j-4.1,2-j*.118,0,.92,.36,4.45,0x9b724e,-.128)
        piece(-4.15,3,0,.27,1.66,4.2,oak,-.14)
        for(let j=0;j<5;j++)sack(r()*4-2,2.25+r(),r()*2-1,2.45,r()-.5,wear()*1.4,j===1)
      })
    }else if(kind===1){
      // Slumped courses against the surviving brickwork. Use a separate
      // random stream for wear so the other street positions stay fixed.
      for(const side of [-1,1]){
        const u=side*4.2,v=-1.56
        put.prop('sacks',x+c*u,z+s*u,8.4,3.3,angle,()=>{
          for(let row=0;row<3;row++)for(let j=0;j<4-row;j++){
            const layout=row===1?wear:r
            const along=u+2.1*(j-1.5+row*.5),cross=layout()*.57-.65
            const tilt=(layout()-.5)*.25,yaw=(layout()-.5)*.56
            if(row===2&&wear()<.45)continue
            sack(along,.32+.51*row,cross,2.48+wear()*.24,tilt,yaw,wear()<.23)
            if(!row&&wear()<.7)sack(along,.29,cross+1.34,2.16,tilt,yaw*2.5,true)
          }
          // Bridge the joint in the second course, attached to one half
          // so tracks can still break through either end independently.
          if(side<0)sack(0,.83,-.39,2.57,.04,-.06)
        })
        // Two independently breakable wall sections. Offset the joints, cut
        // an irregular breach and spill brick, mortar and ash at the foot.
        put.prop('wall',x+c*u-s*v,z+s*u+c*v,8.4,1.2,angle,()=>{
          const breach=wear()*6-3
          for(let j=0;j<9;j++){
            const offset=(j-4)*.93
            const rows=Math.floor(3+Math.min(4,Math.abs(offset-breach))+wear()*2)
            for(let row=0;row<rows;row++){
              const loose=row===rows-1
              const col=clay[Math.floor(wear()*clay.length)]
              piece(u+offset+.44*(row%2),.174+row*.35,v+wear()*.09,
                .93,.357,.55+wear()*.12,col,(wear()-.5)*(loose?.36:.055),brick,
                (wear()-.5)*.12,(wear()<.5?Math.PI:0)+(wear()-.5)*(loose?.29:.085),masonryFinish)
            }
          }
        })
        for(let j=0;j<38;j++){
          const f=wear(),size=.19+wear()*.79
          piece(u+wear()*9-4.5,.1+.26*(1-f),v+(j%5? -2.2:3.5)*f,size*1.3,size*.62,size,
            pebbles[j%6],wear()-.5,j%3?stone:brick,wear()-.5,wear()*4,chips)
        }
      }
    }else if(kind===2){
      for(const t of [-.76,.76])piece(0,2,0,6.6,.66,.69,iron,t)
      piece(0,2,0,.62,.63,6.2,iron,0,box,.64)
      piece(0,2,0,1.61,1.45,1.45,0x503b2d)
      for(let j=0;j<4;j++)piece(j*2.63-4,.25,.93*r(),7,.38,.89,oak,.1*r(),box,0,r()-.5)
    }else{
      put.prop('fence',x,z,12,1,angle,()=>{
        // Split the faded boards at the top and leave gaps at broken slats.
        for(const u of [-5,5])piece(u,1.7,0,.31,3.52,.34,0x605142,.05,box,0,0,enamel)
        for(let j=0;j<10;j++){
          const h=1.27+r()*2.09,lean=(r()-.5)*.19
          const wood=j%3?0x6b5948:0x776550
          for(const side of [-1,1]){
            const height=h+wear()*.29
            piece(j*1.13-5+side*.219,height/2,.22,.44,height,.145,wood,lean,box,0,0,enamel)
          }
        }
        for(const y of [.65,1.58])piece(0,y,0,11.6,.22,.17,0x554334,.015,box,0,0,enamel)
        piece(-1,.16,1.4,7.2,.18,.48,0x715b44,0,box,0,.29,enamel)
      })
    }
    shadows.push([x,z,7,null,.84]);debris(x,z,18,8)
  }
  for(const l of lanes){
    // Cast iron gutters and utility covers follow the edge of the pavement.
    if(l.r>=8)for(let u=21;u<l.length-6;u+=51+r()*36){
      const v=(r()<.5?1:-1)*(l.r-1.08),{x,z}=onLane(l,u,v)
      if(nearCross(l,x,z,6)||plaza(x,z))continue
      put(x,.068,z,3.7,.136,1.62,iron,0,-l.angle)
      for(let j=-3;j<=3;j++)put(x+j*l.dx*.47,.16,z+j*l.dz*.47,.16,.1,1.45,0x887c68,0,-l.angle)
      if(r()<.46){
        const q=onLane(l,u+6,v*.42)
        put(q.x,.073,q.z,3.5,.14,3.5,iron,0,0,0,cylinder)
        put(q.x,.154,q.z,2.88,.05,2.88,0x66594d,0,0,0,cylinder)
      }
    }
    for(let u=11;u<l.length;u+=12+r()*18){
      const side=r()<.5?-1:1
      const p=onLane(l,u,side*(l.r-3.1+r()*5.14))
      if(nearCross(l,p.x,p.z,3)||plaza(p.x,p.z))continue
      debris(p.x,p.z,13+Math.floor(r()*17),4+r()*5)
      const q=onLane(l,u,side*(l.r+10+r()*8))
      if(!clear(q.x,q.z,9)||road(q.x,q.z)||nearCross(l,q.x,q.z,9))continue
      if(r()<.67)cluster(q.x,q.z,l.angle+(r()-.5)*.62,Math.floor(r()*4))
      else for(let j=0;j<4;j++){
        const h=1.51+r()*3.8
        plants.push({type:3,x:q.x+j*l.dx*3,z:q.z+j*l.dz*3,size:h,width:h*1.35,h,color:0xbc9a62,spin:r()*6})
      }
    }
  }
}
