import * as T from 'three'
import {ruins,random} from './world.js'

const rim=new T.CylinderGeometry(.5,.5,1,16)
const tyre=new T.TorusGeometry(.38,.12,6,16)
const shell=new T.CylinderGeometry(.38,.5,1,8)
const rust=0x92452b,steel=0x554b41,iron=0x302d2c,black=0x1f1c19,ash=0xaaa699
const fragments=[0x6c5546,0xb15c3e,0xa28b73,0x39342f,0x6f6a60,0x3a2921,0xba8b67]

// Model the empty cabs, bare axles, track runs and debris in the same
// spatial batches as the kerbs, with no separate per-vehicle draw loop.
export function burntStreets(put,shadows,box,stone,chips){
  for(const site of ruins){
    const {x,z,c,s,angle,kind}=site,r=random(site.seed)
    const pick=a=>a[Math.floor(r()*a.length)]
    function p(u,y,v,w,h,d,col,rz=0,geo=box,rx=0,ry=0,mat=chips){
      put(x+c*u-s*v,y,z+s*u+c*v,w,h,d,col,rx,ry-angle,rz,geo,mat)
    }
    function disc(u,y,v,size,depth,col){
      p(u,y,v,size,depth,size,col,0,rim,Math.PI/2)
    }
    function wheel(u,y,v,size,sign,scorched){
      if(!scorched)p(u,y,v,size,size,size,black,0,tyre)
      disc(u,y,v,size*.62,.63,steel)
      disc(u,y,v+.31*sign,size*.49,.08,iron)
      disc(u,y,v+.42*sign,size*.25,.26,rust)
      for(let i=0;i<5;i++)disc(u+.16*size*Math.sin(i*1.257),y+.16*size*Math.cos(i*1.257),v+.38*sign,.12,.11,ash)
    }
    function chassis(truck){
      const paint=truck?pick([0x5a5640,0x514438,0x83513c]):pick([0x434a46,0x743d2d,0x645647])
      const nose=truck?7.4:5.7,back=truck?-8:-5.8,b=truck?2.34:2.12
      const cab=truck?2.08:-.64,span=truck?3.53:5.68,front=cab+span/2
      const cracked=r()<.72
      for(const side of [-1,1]){
        p(0,1.36,side*1.22,nose-back,.57,.42,iron)
        for(const u of [back+2.62,nose-1.91]){
          const bare=side===1&&u<0
          wheel(u,bare?.78:1.12,side*b,truck?2.57:2.17,side,bare)
          p(u,2.53,b*side,3.32,.24,1.24,paint,.08)
          for(const end of [-1,1])p(u+end*1.91,2.06,b*side,1.4,.24,1.19,rust,-end*.82)
        }
        p(cab,2.64,side*b,span,2,.26,paint,.02)
        p(cab,1.66,side*(b+.34),span+1,.26,1.04,iron)
        for(const end of [-1,1])p(cab+span*.47*end,4.8,side*b,.27,2.74,.28,rust,end*.1)
        p(cab,5.93,b*side,span,.27,.33,iron)
        p(cab,3.73,b*side,span,.22,.33,rust)
        p(cab-.89,3.22,(b+.19)*side,.69,.12,.14,ash)
        if(!truck){
          p(cab,4.79,b*side,.25,2.43,.23,steel)
          p(back+1.13,2.55,side*1.04,2.28,1.62,2.08,paint,.09)
        }
        disc(nose-.53,2.96,side*1.97,.95,.5,iron)
        p(nose-.19,3.05,side*1.97,.5,.68,.68,side===1?ash:black,Math.PI/2,rim)
      }
      p(cab,1.89,0,span,.47,b*2,black)
      p(cab-.75,3.13,0,.46,1.89,3.89,iron,.15)
      p(cab,6.03,0,span+.28,.25,b*2+.15,paint,cracked?-.08:0,box,.06)
      for(let j=0;j<9;j++)p(cab+r()*1.82-.91,6.23,r()*3-1.5,1.09,.19,1.94,j%3?iron:ash,r()*.21,stone,.08,r()*3)
      if(truck)p(cab+.16,2.49,3.53,3.32,2.17,.27,rust,.25,box,.36,-.82)
      p(front,4.72,0,.21,2.5,.23,iron,.04)
      p((front+nose)/2,2.56,0,nose-front,1.86,b*1.34,iron)
      p(nose,2.61,0,.32,2.32,2.84,black)
      for(let j=-4;j<=4;j++)p(nose+.19,2.61,j*.29,.12,1.94,.09,steel)
      p(nose+.49,1.41,0,.48,.36,5.69,steel,0,box,-.12)
      for(const side of [-1,1]){
        const open=cracked&&side>0
        p((front+nose)/2,open?4.33:3.73,side*(open?.41:.85),nose-front+.13,.22,1.84,paint,-.09,box,open?-1.09:side*.09)
        for(let i=0;i<5;i++)p(front+.42+i*.42,2.95,1.6*side,.22,.91,.19,rust,-.2)
      }
      if(!truck)return
      for(let i=-8;i<0;i++)p(i+.4,2.1,0,.94,.27,5.75,i%3?0x544336:iron,.05*r())
      for(const side of [-1,1]){
        for(let i=-8;i<=0;i+=2){
          const h=1.4+r()*2.39
          p(i,2.09+h/2,side*2.79,.22,h,.27,steel,.28*r()-.14)
        }
        for(let j=0;j<4;j++){
          const n=2+r()*6
          p(-8+n/2,2.54+j*.62,side*2.83,n,.52,.26,j===0?0x83583c:0x433228,-.1*r())
        }
      }
      for(let i=0;i<8;i++)p(-4+r()*3,2.61+r(),r()*3-1.5,3+3*r(),.37,.64,i%2?iron:rust,r()*.35,box,.16,r()-.5)
    }
    function tank(){
      const paint=pick([0x494738,0x675041,0x4d5047])
      p(0,2.33,0,13.83,2.36,6.19,iron)
      for(const side of [-1,1]){
        const z=side*3.21
        p(0,3.27,z,15.26,.37,1.47,paint,.04)
        p(0,.21,z,13.19,.41,1.35,black)
        for(let i=-3;i<=3;i++){
          const end=Math.abs(i)===3,u=i*2.22,y=end?1.98:1.42
          if(side>0&&i===1){
            disc(u,.45,5.1,2.39,.86,iron)
            p(u,.42,5.51,2.43,.77,2.43,rust,.26,rim,.18)
            continue
          }
          disc(u,y,z,2.39,1.07,black)
          disc(u,y,z+side*.54,1.99,.18,i%3?paint:rust)
          disc(u,y,z+side*.7,.83,.25,iron)
          disc(u,y,z+side*.87,.52,.16,steel)
        }
        for(let i=-8;i<=8;i++){
          if(side>0&&i>2)continue
          p(i*.86,2.94,z,.76,.33,1.31,steel)
        }
        for(const end of [-1,1])p(7*end,1,z,2.5,.45,1.32,iron,end*.83)
        p(0,3.56,side*2.78,12,1.9,.48,paint,0,box,-side*.49)
        p(6.64*side,3,0,.59,3.32,5.34,paint,.63*side)
      }
      p(-.13,4.32,0,12,.34,5.84,paint)
      for(let j=0;j<9;j++)p(j*.39-5.68,4.56,0,.25,.18,4.08,iron)
      const yaw=(r()-.5)*1.21
      for(let j=0;j<12;j++)p(2+r()*5,4.5,r()*4-2,1.89,.41,1.21,j%2?black:rust,r()*.22,stone,.2,r()*4)
      for(const u of [-4.2,-1.52])p(u,4.98,-2,1.86,2.51,1.86,rust,1.49,rim,.15)
      p(1,4.64,0,5.45,.45,5.45,black,0,rim)
      p(.04,5.98,1.54,7.41,2.83,5.84,0x6a4734,-.33,shell,.42,yaw)
      p(.35,7.37,2.01,2.56,.45,2.56,black,-.33,rim,.42,yaw)
      p(-.57,8.55,1.33,2.37,.29,2.37,rust,1.21,rim,.4,yaw)
      p(6.3*Math.cos(yaw),3.73,1.54-6.3*Math.sin(yaw),.56,8.62,.56,steel,1.19,rim,0,yaw)
      for(let j=0;j<8;j++)p(j*.94-1,.34,4.28+Math.sin(j*.6),.87,.45,1.31,steel,.16,box,0,.26)
    }
    const dump=kind==='tip'
    if(!dump){
      if(kind==='tank')tank()
      else chassis(kind==='lorry')
      p(-7,.34,4.53,2.53,2.53,2.53,black,0,tyre,1.52)
    }
    // Splintered boards, torn papers, chipped bricks and ash. Heaps taper
    // towards the gutter. A few drums and snapped frames stand above them.
    const ox=dump?0:-10
    for(let i=0;i<(dump?106:52);i++){
      const t=r()*Math.PI*2,f=r(),u=ox+Math.cos(t)*f*11,v=Math.sin(t)*f*6.7
      const h=(dump?2.78:1.09)*(1-f)**1.65,size=(1.33-f*.72)*(.49+r()*1.87)
      if(i%9===0)p(u,h+.14,v,3.1+r()*7,.26,.46+r()*.71,i%2?0x61412a:iron,.49*r()-.23,box,.1,r()*3,chips)
      else p(u,h+.16,v,size*1.69,size*.85,size,pick(fragments),r()-.5,stone,r()-.4,r()*4,chips)
    }
    if(dump){
      const count=1+Math.floor(r()*3)
      for(let i=0;i<count;i++){
        const u=6-i*3,v=2.5+i*.6
        p(u,1.66,v,2.39,3.22,2.39,rust,.18,rim)
        for(const h of [.65,2.55])p(u+(1.66-h)*.18,h,v,2.48,.19,2.48,iron,.18,rim)
        p(u-.29,3.31,v,2.15,.1,2.15,black,.18,rim)
      }
      for(const j of [-1,1])p(-5+j*3,2.52,-1, .28,5.1,.41,iron,.19)
      for(let j=-2;j<=2;j++)p(-5,2.57+j,-1.07,6.2,.22,.39,0x886344,.09)
    }
    for(let i=0;i<34;i++){
      const u=(r()-.5)*34,v=(r()-.5)*19
      if(i%3)p(u,.081,v,.38+r()*.87,.08,.49+r(),i%2?0xccbea2:0x79675b,.035,box,.08,r()*4)
      else p(u,.22,v,1.35,.53,.73,rust,r()*.17,box,.19,r()*4)
    }
    shadows.push([x,z,12,null,.93],[x+c*ox,z+s*ox,8,null,.9])
  }
}
