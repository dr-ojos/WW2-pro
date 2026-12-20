// The facade and roof families are weighted by neighbourhood. Keep the
// ground-floor openings on the axes used by the garrison simulation.
const old=['merchant','gable','hip','merchant','attic','bay']
const centre=['gallery','hip','parapet','attic','bay','gallery']
const workers=['gable','stair','hip','bay','stair','gable']
const rail=['lantern','gable','stair','lantern','hip','parapet']
const residential=new Set(['tower','shop','court','flats','school','terrace','tenement'])
export function architecture(b){
  if(!residential.has(b.kind))return b.kind
  const {x,z,variant:v}=b
  const i=(Math.floor(Math.abs(x*3+z*5))+v*7+b.id*13)%6
  if(b.kind==='tower'&&Math.abs(x-364)<29&&Math.abs(z+75)<36)return 'rotunda'
  if(b.kind==='terrace'&&Math.hypot(x-980,z-760)<30)return 'turret'
  if(b.kind==='school')return v%2?'merchant':'hip'
  const styles=Math.abs(x)<200?rail:x< -660?workers:z>280||x>905?old:centre
  return styles[i]
}

const pale=0xf4dbaf,lead=0x4a5357,glass=0x2c434a,iron=0x423934
export function facadeDetail(style,part,x,y,step,gap,k,j,n,stage){
  if(style==='merchant'||style==='turret'||style==='attic'){
    // Stucco surrounds, shallow segmental arches and brick pilasters.
    const edge=gap/2+.3
    for(const s of [-1,1])part(x+s*edge,y+4.36,.26,.49,5.36,.61,pale)
    for(let i=-2;i<=2;i++){
      const f=i*.4
      part(x+edge*f,y+7.61-.86*f*f,.36,edge*.49,.61,.85,pale,-f*.59)
    }
    part(x,y+7.5,.57,.86,1.46,.89,0xffeacc)
    if(j===0||j===n-1)part(x+(j?1:-1)*(step/2-.62),y+4.2,.36,1.12,8.42,1.18,pale)
  }else if(style==='stair'||style==='lantern'){
    part(x,y+1.16,.12,step,.95,.49,style==='stair'?0xe6d2a7:0x89452b)
    for(const s of [-1,1])part(x+s*gap*.16,y+4.53,-.17,.19,5.14,.16,iron)
    part(x,y+5.71,-.17,gap,.23,.23,iron)
  }else if(style==='bay'||style==='gallery'||style==='rotunda'){
    part(x,y+7.05,.18,gap+.91,.54,.72,pale)
    if(!stage&&k>0&&style==='bay'&&(j===1||j===n-2)){
      part(x,y+1.1,1.62,step-.57,2.57,3.4,pale)
      part(x,y+4.65,1.44,step-1.1,4.59,3.12,glass)
      for(let i=-2;i<=2;i++)part(x+i*(step-1.1)/4,y+4.64,3.08,.3,4.64,.41,pale)
      part(x,y+6.97,1.67,step-.48,.54,3.52,pale)
      part(x,y+7.82,1.57,step-.91,1.33,3.35,0xbc8460)
    }
  }else if(style==='gable'&&k>0){
    for(const s of [-1,1])part(x+s*(gap*.5+.69),y+4.4,.32,1.16,4.98,.38,j%2?0x406065:0x685844)
  }
}

export function skyline({style,w,d,y,put,wall,roof,variant,brickwork,drum}){
  const a=w/2,b=d/2,{quad,triangle}=brickwork
  function chimney(x,z,base,h){
    put(x,base+h/2,z,2.35,h,2.1,0x9f5031)
    put(x,base+h,z,2.87,.43,2.57,pale)
    put(x,base+h+.28,z,1.85,.23,1.54,iron)
  }
  // Folded metal roofs. Each ring describes an actual break in pitch.
  function ring(u,v,h){return [[-u,h,-v],[u,h,-v],[u,h,v],[-u,h,v]]}
  function slope(lower,upper){
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      quad(lower[j],lower[i],upper[i],upper[j],roof,[.87,1,.96,.85][i])
    }
  }
  function hip(mansard){
    const base=y+.61,peak=base+(mansard?11:5.4+variant*1.08)
    let lower=ring(a,b,base)
    if(mansard){
      const knee=ring(a-3,b-3,base+7)
      slope(lower,knee);lower=knee
      for(const s of [-1,1]){
        put(0,base+7,s*(b-3),w-5,.42,.68,lead)
        for(let x=-a+9;x<a-5;x+=14){
          put(x,base+3,s*(b-1.59),5.25,5.8,3.17,pale)
          put(x,base+3.1,s*(b+.06),3.85,3.88,.23,glass)
          put(x,base+3.1,s*(b+.23),.26,3.92,.28,lead)
          put(x,base+6,s*(b-1.52),6,.68,4.18,lead)
        }
      }
    }
    const u=a-b*.8
    slope(lower,ring(u,.075,peak))
    put(0,peak,0,u*2+.4,.42,.47,lead)
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const dx=lower[1][0]-u,dz=lower[2][2],h=peak-lower[0][1]
      put(sx*(u+dx/2),peak-h/2+.08,sz*dz/2,.36,.38,Math.hypot(dx,dz,h),lead,0,Math.atan2(sx*dx,sz*dz),Math.atan2(h,Math.hypot(dx,dz)))
    }
    for(const s of [-1,1])chimney(s*u*.81,-3,y,peak-y+2.7)
  }
  function parapet(){
    for(const s of [-1,1]){
      put(0,y+1.36,s*(b-.54),w,1.65,1,wall)
      put(0,y+2.2,s*(b-.54),w,.34,1.25,pale)
      put(s*(a-.57),y+1.33,0,1.15,1.62,d,wall)
    }
  }
  function pediment(){
    const rad=Math.min(11,w*.19)
    for(const sign of [-1,1]){
      const z=sign*(b-.88)
      for(let i=0;i<14;i++){
        const t=Math.PI*i/14,p=t+Math.PI/14
        const point=q=>[Math.cos(q)*rad,y+1.96+Math.sin(q)*5.75,z]
        const l=point(t),r=point(p)
        triangle([0,y+1.94,z],l,r,wall)
        put((l[0]+r[0])/2,(l[1]+r[1])/2,z,Math.hypot(l[0]-r[0],l[1]-r[1])+.12,.87,2,pale,Math.atan2(l[1]-r[1],l[0]-r[0]))
      }
      put(0,y+4.3,z+sign*.36,4.2,.68,4.2,pale,0,0,Math.PI/2,drum)
      put(0,y+4.3,z+sign*.75,3.06,.45,3.06,glass,0,0,Math.PI/2,drum)
      for(const sx of [-1,1]){
        put(sx*rad,y-2.4,z+sign,1.63,14,1.8,pale)
        put(sx*rad,y+4.36,z+sign,2.16,.62,2.21,pale)
      }
    }
  }
  function gallery(round,side){
    const piece=(x,h,z,w,t,d,col,rz=0,ry=0,rx=0,geo)=>put(x,h,side*z,w,t,d,col,rz,side*ry,rx,geo)
    // Projected semicircular loggias on the station approach.
    const span=round?11:Math.min(14,a-4),cx=round?-a+span+2:0
    const z=x=>b+(round?3.62-3.4*(x/span)**2:2.96)
    for(let k=9.45;k<=y+.1;k+=8.45){
      if(!round&&k<y-9)continue
      for(let i=0;i<=6;i++){
        const x=span*(i/3-1)
        piece(cx+x,k+4.22,z(x)-.46,.94,8.46,.94,pale,0,0,0,drum)
        if(i===6)continue
        const m=x+span/6,t=Math.atan2(z(x)-z(x+span/3),span/3)
        for(const h of [.06,1.98,8.36])piece(cx+m,k+h,z(m)-.43,span*.37,h===1.98?.36:.86,1.28,pale,0,t)
        for(const v of [-.08,.08])piece(cx+m+span*v,k+1.09,z(m+span*v)-.44,.29,1.84,.3,pale)
      }
    }
    piece(cx,y+4.1,b-4.75,2*span,8.22,9,wall)
    for(let i=-2;i<=2;i++)piece(cx+i*span*.38,y+4.21,b-.16,span*.29,5.13,.46,glass)
    piece(cx,y+8.62,b-3.78,2*span+.75,.88,11,pale)
    piece(cx,y+9.14,b-3.9,2*span,.21,10,roof)
  }
  function lantern(){
    const count=w>55?4:3,len=(w-2)/count
    for(let i=0;i<count;i++){
      const x=-a+1+(i+.5)*len
      put(x,y+3.04,0,Math.hypot(len,4.8),.66,d-1,roof,Math.atan2(4.8,len))
      put(x+len/2-.34,y+3,0,.68,4.77,d-1,glass)
      for(let j=-b+1;j<b;j+=4)put(x+len/2,y+3,j,.39,5,.33,pale)
      for(const s of [-1,1])triangle([x-len/2,y+.6,s*(b-.6)],[x+len/2,y+5.52,s*(b-.6)],[x+len/2,y+.6,s*(b-.6)],wall)
    }
  }
  put(0,y,0,w+1.6,.85,d+1.6,pale)
  put(0,y+.47,0,w,.27,d,roof)
  if(style==='turret'){
    hip(false)
    pediment()
    // A single surviving corner belvedere near the southern square.
    const x=-a+6,z=b-6
    put(x,y+6,z,11.8,14,11.8,wall)
    for(const side of [-1,1]){
      for(const j of [-2.4,2.4]){
        put(x+j,y+8,z+side*5.95,3,6,.32,glass)
        put(x+side*5.95,y+8,z+j,.32,6,3,glass)
      }
      put(x+side*5.82,y+6,z+5.76,.97,15,.97,pale)
    }
    for(const h of [3.3,12.37,13.17])put(x,y+h,z,12.93,.54,12.92,pale)
    const top=[x,y+29,z]
    const eaves=ring(6,6,y+13.5).map(([u,v,t])=>[x+u,v,z+t])
    for(let i=0;i<4;i++)triangle(eaves[i],eaves[(i+1)%4],top,lead)
    put(x,y+29,z,.54,7,.54,iron)
    put(x,y+29,z,1.63,1.76,1.63,pale,0,0,0,drum)
  }else if(style==='hip'||style==='attic'||style==='merchant'){
    hip(style==='attic')
    if(style==='merchant')pediment()
  }else if(style==='lantern')lantern()
  else if(style==='gable'||style==='bay'){
    const rise=style==='bay'?5.6:7+variant,theta=Math.atan(rise/b),slope=Math.hypot(rise,b)
    for(const s of [-1,1]){
      put(0,y+.73+rise*.5,s*b*.5,w,.71,slope+1,roof,0,0,s*theta)
      for(let i=-a+1;i<a-1;i+=3.6)put(i,y+1.12+rise*.5,s*b*.5,.16,.24,slope+.74,lead,0,0,s*theta)
      brickwork.gable(s===1?1:3,y+.6,rise,wall)
    }
    put(0,y+1.18+rise,0,w,.64,.86,lead)
    for(let x=-a+8;x<a-3;x+=20)chimney(x,4,y,rise+2.9)
    if(style==='bay'){
      for(let x=-a+9;x<a-4;x+=17){
        put(x,y+4,b*.59,6.6,5.4,6.43,wall)
        put(x,y+4.3,b*.59+3.25,4.52,3.35,.26,glass)
        put(x,y+6.93,b*.59,7.6,.55,7.6,lead)
      }
    }
  }else{
    parapet()
    for(let x=-a+4;x<a-1;x+=6)put(x,y+.65,0,.14,.15,d-2,0x968980)
    if(style==='gallery'||style==='rotunda')gallery(style==='rotunda',1)
    if(style==='rotunda')gallery(true,-1)
    if(style==='stair'||style==='parapet'){
      const x=style==='stair'?0:a-10
      put(x,y+3.25,0,14,6.2,d-5,wall)
      put(x,y+6.55,0,15,.61,d-4,pale)
      put(x,y+6.93,0,14,.26,d-5,lead)
      for(const s of [-1,1]){
        put(x,y/2+6,s*(b+.65),7,y-6,1.78,glass)
        for(const j of [-1,1])put(x+j*3.66,y/2+6,s*(b+.9),.75,y-5,2,pale)
        for(let h=10;h<y+3;h+=4.22)put(x,h,s*(b+1.59),7.61,.31,.38,pale)
      }
    }
    for(const s of [-1,1])chimney(s*(a-6),-b*.49,y,4+variant*.4)
  }
}
