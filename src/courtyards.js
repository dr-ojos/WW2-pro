import {block,masonryFinish} from './street-stone.js'
import * as T from 'three'
import {houses,random} from './world.js'
import {worldPoint,windowCount,wallDistance,nearRails,streets,segments,gap} from './stalingrad-map.js'

// Local axes are shared by the foundation, paved approaches and furniture.
function door(b){
  const n=windowCount(b.kind,b.w)
  return n%2?0:b.w/(2*n)
}
export function apronMap(){
  const c=document.createElement('canvas')
  c.width=2400;c.height=1600
  const ctx=c.getContext('2d'),r=random(71846)
  ctx.scale(2/3,2/3);ctx.translate(1800,1200)
  ctx.fillStyle='#000';ctx.fillRect(-1800,-1200,3600,2400)
  function axes(b,draw){
    ctx.save();ctx.translate(b.x,b.z);ctx.rotate(b.angle);draw();ctx.restore()
  }
  for(const b of houses){
    axes(b,()=>{
      ctx.fillStyle=b.stage?'#dc4119':'#8f3932'
      ctx.fillRect(-b.w/2-6,-b.h/2-6,b.w+12,b.h+12)
      for(const s of [-1,1])for(let j=0;j<6;j++){
        ctx.fillStyle=j%3?'#4238b7ac':'#be5314a8'
        ctx.beginPath()
        ctx.ellipse((r()-.5)*b.w,s*(b.h/2+3+r()*8),3+r()*9,2+r()*5,r()-.5,0,6.29)
        ctx.fill()
      }
    })
    if(!b.yard)continue
    const y=b.yard
    axes(y,()=>{
      const w=y.w,h=y.h
      ctx.fillStyle=['#99421b','#775722','#9b6312','#824025'][b.id%4]
      ctx.fillRect(-w/2,-h/2,w,h)
      ctx.strokeStyle='#32cf27';ctx.lineWidth=6
      ctx.strokeRect(-w/2+4,-h/2+4,w-8,h-8)
      for(const s of [-1,1]){
        ctx.fillStyle='#341bd6'
        ctx.fillRect(s*w*.25-w*.136,-h*.28,w*.272,h*.56)
      }
      ctx.fillStyle='#28c412'
      ctx.fillRect(-w/2,-3,w,6)
      ctx.fillRect(-4,-h/2-14,8,h+14)
      ctx.fillStyle='#1a6d27'
      for(let j=0;j<32;j++)ctx.fillRect((r()-.5)*w,(r()-.5)*h,1+r()*3,1+r()*3)
    })
  }
  for(const b of houses)if(b.stage<2)axes(b,()=>{
    for(const s of [-1,1])if(!(b.shared&(s>0?1:4))){
      ctx.fillStyle='#22cb18'
      ctx.fillRect(s*door(b)-3.6,s>0?b.h/2-1:-b.h/2-11,7.2,12)
      ctx.fillStyle='#17821a'
      ctx.fillRect(-b.w/2,s>0?b.h/2:-b.h/2-2.8,b.w,2.8)
    }
  })
  return new T.CanvasTexture(c)
}
export const apronGLSL=`
  vec3 apron=texture2D(apronTex,vMapUv+(sod.rg-.5)*vec2(.00053,.0008)).rgb;
  vec3 dust=vec3(.26,.147,.077)*(.31+.73*grit.b+.58*sod.g);
  base=mix(base,dust,apron.r*.74);
  vec3 grassBed=mix(vec3(.052,.061,.027),vec3(.255,.204,.079),smoothstep(.33,.69,sod.r+.46*(grit.b-.5)));
  base=mix(base,grassBed*(.38+1.25*grit.g),apron.b*smoothstep(.26,.61,field.g+.44*(grit.g-.5)));
  vec2 slab=metres/vec2(2.8,2.2);
  vec2 sides=abs(fract(slab)-.5);
  float joint=smoothstep(.425,.5,max(sides.x,sides.y))*(1.-smoothstep(.24,1.1,fwidth(slab.y)));
  float chip=fract(sin(dot(floor(slab),vec2(11.12,72.4)))*7882.51);
  vec3 footpath=vec3(.35,.306,.246)*(.45+.38*chip+.56*grit.b-.42*joint);
  base=mix(base,footpath,apron.g*(1.-smoothstep(.5,.73,sod.g+.38*(grit.b-.5))));
`

const cylinder=new T.CylinderGeometry(.5,.5,1,12)
const grey=0x978974,iron=0x373532,wood=0x805638
export function courtyards(put,shadows,plants,box,stone){
  const r=random(60928),roads=streets.flatMap(s=>segments(s.points).map(l=>({...l,r:s.width/2})))
  function clear(p){
    return !nearRails(p.x,p.z,1)&&!roads.some(l=>gap(p.x,p.z,l)<1.5)&&
      !houses.some(o=>Math.abs(o.x-p.x)<75&&Math.abs(o.z-p.z)<75&&wallDistance(o,p.x,p.z)<1)
  }
  function local(b){
    const basis={...b,c:Math.cos(b.angle),s:Math.sin(b.angle)}
    const point=(u,v)=>worldPoint(basis,u,v)
    function piece(u,y,v,w,h,d,color,spin=0,geo=box,roll=0){
      const p=point(u,v)
      put(p.x,y,p.z,w,h,d,color,0,spin-b.angle,roll,geo,geo===block?masonryFinish:undefined)
    }
    function shadow(u,v,size){
      const p=point(u,v)
      shadows.push([p.x,p.z,size,null,.78])
    }
    function brush(u,v,size){
      const p=point(u,v)
      plants.push({type:3,...p,size,h:size*.86,width:size*1.31,color:r()>.5?0xbfa45f:0xacb06f,spin:r()*6})
    }
    function prop(kind,u,v,w,d,build){
      const p=point(u,v)
      put.prop(kind,p.x,p.z,w,d,b.angle,build)
    }
    function barrel(x,z){
      prop('barrel',x,z,2.4,2.4,()=>{
        piece(x,1.48,z,2.3,2.96,2.3,r()<.5?0x74604b:0x6f3726,0,cylinder)
        for(const y of [.31,1.54,2.76])piece(x,y,z,2.4,.18,2.4,iron,0,cylinder)
        piece(x,3,z,1.97,.12,1.97,0x4d4038,0,cylinder)
      })
      shadow(x,z,2.8)
    }
    function crate(x,z,y=0){
      prop('crate',x,z,4.37,3.8,()=>{
        piece(x,y+1.33,z,4.1,2.66,3.4,wood)
        for(const s of [-1,1]){
          piece(x+s*1.54,y+1.34,z,.37,2.85,3.6,0xb4966c)
          piece(x,y+1.32,z+s*1.79,4.37,.39,.19,0xaa845b,0,box,s*.5)
        }
      })
      shadow(x,z,4.1)
    }
    return {point,piece,shadow,brush,barrel,crate,prop}
  }
  for(const b of houses){
    if(b.stage===2)continue
    const {piece,point,shadow,brush,barrel,crate,prop}=local(b)
    const a=b.w/2,d=b.h/2
    for(const s of [-1,1]){
      if(b.shared&(s===1?1:4))continue
      const x=s*door(b),z=s*(d+2.1)
      if(b.kind!=='hut'&&b.kind!=='warehouse'){
        for(let j=0;j<3;j++)piece(x,.18+j*.34,z-j*s*.59,7.4-j*.68,.36,3.8-j*1.14,grey)
        shadow(x,z,5)
      }
      const side=r()>.5?1:-1,u=side*(a-7),v=s*(d+2.65)
      if(!clear(point(u,v)))continue
      const n=r()
      if(n<.18)barrel(u,v)
      else if(n<.33)crate(u,v)
      else if(n<.57)brush(u,v,2.8+r()*2.8)
      else if(n<.77){
        prop('boards',u,v,10,1.6,()=>{
          for(let j=0;j<5;j++)piece(u,.22+j*.38,v+.2*r(),7+r()*4,.38,1.4,wood,r()*.14)
        })
        shadow(u,v,6)
      }
      for(let j=0;j<7;j++){
        const px=u+(r()-.5)*10,pz=v+s*r()*2
        piece(px,.14,pz,.35+r()*.8,.17+r()*.45,.55+r()*.5,[0xa55338,0x868174,0x53463b][j%3],r()*5,j%2?stone:box)
      }
    }
  }
  for(const b of houses)if(b.yard){
    const y=b.yard,{piece,point,shadow,brush,barrel,crate,prop}=local(y)
    const a=y.w/2,d=y.h/2
    const mode=b.id%4
    for(const s of [-1,1]){
      const x=s*a*.52
      if(mode===0&&s===1||mode===2&&s===-1){
        for(let j=0;j<3;j++)crate(x+j*4.5-5,-9-j%2)
        crate(x-1,-9,2.82);barrel(x+8,-12);barrel(x+9,-8)
        for(let j=0;j<6;j++)piece(x+j*1.6-5,.47,11,1.45,.91,9+r()*3,wood,-.06)
      }else{
        for(const z of [-10,10]){
          const length=a*.5
          for(const t of [-1,1]){
            prop('wall',x,z+5.26*t,length,.63,()=>{
              for(let i=-1;i<=1;i++)piece(x+i*length/3,.33,z+5.26*t,length/3,.72,.63,grey,0,block)
            })
            prop('wall',x+length*t*.5,z,.7,11,()=>{
              for(let i=-1;i<=1;i++)piece(x+length*t*.5,.33,z+i*3.66,3.66,.68,.7,grey,Math.PI/2,block)
            })
          }
          for(let i=0;i<4;i++)brush(x+(r()-.5)*length*.85,z+(r()-.5)*7,1.65+3*r())
          if(z===10&&r()>.18){
            const size=11+8*r()
            plants.push({type:0,...point(x,z),size,h:size*1.28,width:size*.84,color:0xe2ba70,spin:r()*6})
          }
        }
      }
      // Splintered fences, logs and the remaining planks of a bench.
      const v=s*(d-2.4)
      prop('fence',x,v,17,.65,()=>{
        for(let j=0;j<14;j++)if(r()>.22){
          const h=1.35+r()*2.4
          piece(x+j*1.21-8,h*.5,v,1.1,h,.28,j%2?wood:0x634633,0,box,(r()-.5)*.25)
        }
        piece(x,1.19,v+.19,17,.27,.34,0x624632)
      })
      prop('bench',x,-v,8.6,2.3,()=>{
        for(const j of [-3,3])piece(x+j,.54,-v,.43,1.14,2.3,iron)
        for(let j=0;j<3;j++)piece(x,1.28,-v+.74*(j-1),8.6,.33,.69,wood)
      })
      shadow(x,-v,6)
    }
    if(mode===1||mode===3){
      // A hand pump, drain and bucket next to the central walking path.
      piece(6,.23,-5,5,.41,4,grey)
      piece(6,2.9,-5,1.05,5.2,1.05,iron,0,cylinder)
      piece(5,3.8,-5,2,.5,.58,iron)
      piece(7.22,5.2,-5,3.6,.34,.49,iron,0,box,-.41)
      piece(4.1,1.13,-5,1.52,1.41,1.52,0x6c6860,0,cylinder)
      piece(4.1,1.87,-5,1.21,.1,1.21,iron,0,cylinder)
      shadow(6,-5,4)
    }
  }
}
