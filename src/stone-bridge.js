import * as T from 'three'

export function stoneBridge({add,block,r,grade,slope,stone,cap,deck,wake,cube,leaf,foliage,rock,core}){
  const iron=new T.MeshStandardMaterial({color:0x413d34,metalness:.55,roughness:.69})
  const glass=new T.MeshStandardMaterial({color:0x917450,emissive:0x97612b,emissiveIntensity:.56,roughness:.38})
  const pole=new T.CylinderGeometry(.38,.5,1,10)
  const globe=new T.CylinderGeometry(.51,.34,1,4,1,false,Math.PI/4)
  const hood=new T.CylinderGeometry(.09,.5,1,4,1,false,Math.PI/4)
  const positions=[],uv=[],colors=[],dress=[]
  function face(a,b,c,d,shade,axis=0,cut=false){
    const tint=new T.Color(shade)
    for(const p of [a,b,c,a,c,d]){
      positions.push(...p);colors.push(tint.r,tint.g,tint.b);dress.push(cut?1:0)
      uv.push(p[axis]/16,(axis===2?p[0]+p[1]:p[1])/16)
    }
  }
  // Longitudinal sections between the soffit and the crown. Each arch is
  // open all the way through, with a shadowed intrados and radial voussoirs.
  function section(a,b,u,v){
    const ya=grade(a)-.06,yb=grade(b)-.06
    for(const z of [-22,22])face([a,u,z],[b,v,z],[b,yb,z],[a,ya,z],0xd6cbbb)
    face([a,u,-22],[b,v,-22],[b,v,22],[a,u,22],0x574f46,2)
  }
  let start=-96
  for(const [cx,rx,ry,n] of [[-44,14,6.9,15],[0,22,13.7,21],[44,14,6.9,15]]){
    for(let x=start;x<cx-rx;x+=2)section(x,Math.min(x+2,cx-rx),-1,-1)
    const point=(t,dr,z)=>[cx-(rx+dr)*Math.cos(t),-.66+(ry+dr)*Math.sin(t),z]
    for(let i=0;i<n;i++){
      const t=i*Math.PI/n,u=(i+1)*Math.PI/n
      const [x,y]=point(t,0,0),[xx,yy]=point(u,0,0)
      section(x,xx,y,yy)
      const key=i===(n-1)/2,thick=(key?3.6:2.45)+r()*.28
      for(const side of [-1,1]){
        const z=side*(22.65+(key?.45:r()*.16)),back=side*21.98
        const a=t+.005,b=u-.005
        const A=point(a,-.18,z),B=point(b,-.18,z),C=point(b,thick,z),D=point(a,thick,z)
        const E=point(a,-.18,back),F=point(b,-.18,back),G=point(b,thick,back),H=point(a,thick,back)
        face(A,B,C,D,key?0xfff2d3:stone(),0,true)
        face(D,C,G,H,0xcfbea6);face(A,E,F,B,0x847766)
        face(A,D,H,E,0x64594e);face(C,B,F,G,0x64594e)
      }
    }
    start=cx+rx
  }
  for(let x=start;x<96;x+=2)section(x,x+2,-1,-1)

  // Projecting cutwaters protect the piers. Sloping caps shed the rain.
  for(const x of [-26,26])for(const s of [-1,1]){
    const h=grade(x)-2.7
    wake(x,s*28)
    const profile=(y,k)=>[[x-3.9*k,y,s*21.85],[x-3.9*k,y,s*(22+k*2)],
      [x,y,s*(22+7*k)],[x+3.9*k,y,s*(22+2*k)],[x+3.9*k,y,s*21.85]]
    for(const [y,yy,a,b,col] of [[-.8,2,1.15,1.15,0xab9f86],[2,h,1,.92,0xddd2ba],[h,h+.64,1.02,1.02,0xffefd8],[h+.64,h+3.1,.99,.08,0xb5ab90]]){
      const lo=profile(y,a),hi=profile(yy,b)
      for(let i=0;i<4;i++)face(lo[i],lo[i+1],hi[i+1],hi[i],col,i===0||i===3?2:0)
    }
  }
  const body=new T.BufferGeometry()
  body.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  body.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  body.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  body.setAttribute('dressed',new T.Float32BufferAttribute(dress,1))
  body.computeVertexNormals()
  add(new T.Mesh(body,core))

  // Flared wing walls, staggered courses, drip ledges and coping stones.
  for(const s of [-1,1]){
    const breach=s>0?-49+r()*10:34+r()*18
    const flare=x=>Math.max(0,Math.abs(x)-74)*.39
    const course=(x,dx,y,h,side,width,color)=>{
      const yaw=-s*Math.atan((flare(x+1)-flare(x-1))*.5)
      block(x,grade(x)+y,s*(side+flare(x)),dx/Math.cos(slope(x))/Math.cos(yaw),h,width,color,slope(x),yaw)
    }
    for(let x=-93;x<96;x+=6){
      if(Math.abs(x)>74)course(x,6.14,-1.9,4.1,21,3.4,stone())
      course(x,6.05,-.35,.85,21.4,3.1,stone())
      course(x,6.04,.21,.51,21.4,3.6,cap())
      if(Math.abs(x)<75)block(x,grade(x)+.17,s*18.85,6.04/Math.cos(slope(x)),.56,2.2,stone(),slope(x))
    }
    for(let row=0;row<3;row++){
      for(let a=-96;a<96;){
        const width=Math.min(192,96-a,2.6+r()*2.8)
        const x=a+width*.5
        if(Math.abs(x-breach)>1.25+row*1.81||row===0)
          course(x,width+.016,.88+row*.86,.9,21.3,2.37+r()*.18,stone())
        a+=width
      }
    }
    for(let x=-94;x<96;x+=4){
      if(Math.abs(x-breach)>5.8)course(x,4.01,3.36+r()*.05,.72,21.3,3.16,cap())
    }
    for(let i=0;i<43;i++){
      const x=breach+(r()-.5)*10,z=s*(16+r()*4),w=.25+r()**2*1.8
      block(x,deck(x,z)+w*.22,z,w,w*.74,w*.61,stone(),r(),r()*6,rock)
    }
    for(const x of [-76,-26,26,76]){
      const z=s*(21.3+flare(x)),y=grade(x)
      block(x,y+1.77,z,4.25,4.35,3.67,stone())
      block(x,y+3.84,z,4.8,.62,4.27,cap())
      block(x,y+4.34,z,4.37,.49,3.97,stone())
      if(Math.abs(x)===76&&x*s>0)lantern(x,y+4.58,z)
    }
    // Creeping ivy on the return walls, in loose strands below the cornice.
    for(const base of [-69,-29,21,64]){
      for(let j=0;j<9;j++){
        const start=base+r()*6,length=r()**2*7+1.2
        for(let k=0;k<length;k+=.32){
          const x=start+.32*Math.sin(k+j)+r()*.48,y=grade(x)+.65-k
          if(y<.4)break
          block(x,y,s*(23.15+r()*.54),.62+r()*.74,.77,.44,[0x505729,0x323e1a,0x61612b][j%3],r()*3,r(),leaf,foliage)
        }
      }
    }
  }
  function lantern(x,y,z){
    const post=(dy,w,h,geo=pole,mat=iron)=>block(x,y+dy,z,w,h,w,0xffffff,0,0,geo,mat)
    post(.37,1.49,.78);post(1.4,.98,1.35);post(4.55,.47,5.7)
    for(const dy of [.95,2,2.32,6.55,7.24])post(dy,.85,.19)
    post(7.52,1.7,.45,hood);post(8.82,2.32,2.15,globe,glass)
    for(const a of [-1,1])for(const b of [-1,1])
      block(x+a*.7,y+8.83,z+b*.7,.119,2.3,.119,0xffffff,-a*.1,0,cube,iron,b*.1)
    post(9.91,3,.21,globe);post(10.46,3.22,1.07,hood);post(11.27,.32,.72)
  }
}
