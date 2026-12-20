import * as T from 'three'

// A torn wall is a strip of masonry with distinct inside, outside and
// fractured core. Each sample shares its edge with the following one.
export function masonry(w,d,r){
  const positions=[],colors=[]
  const ink=new T.Color()
  function triangle(a,b,c,color,shade=1){
    positions.push(...a,...b,...c)
    ink.set(color).multiplyScalar(shade)
    for(let i=0;i<3;i++)colors.push(ink.r,ink.g,ink.b)
  }
  function quad(a,b,c,d,color,shade){
    triangle(a,b,c,color,shade)
    triangle(a,c,d,color,shade)
  }
  function point(side,x,y,recess){
    const sign=side<2?1:-1
    return side%2?[sign*(w/2-recess),y,-sign*x]:[sign*x,y,sign*(d/2-recess)]
  }
  function gable(side,base,rise,paint){
    const a=point(side,-d/2,base,0),b=point(side,d/2,base,0),c=point(side,0,base+rise,0)
    const u=point(side,-d/2,base,1.2),v=point(side,d/2,base,1.2),p=point(side,0,base+rise,1.2)
    triangle(a,b,c,paint);triangle(v,u,p,paint)
    quad(a,c,p,u,paint);quad(c,b,v,p,paint)
  }
  function tear(side,x0,x1,base,left,right,paint){
    const count=Math.ceil((x1-x0)/.64)
    let last
    for(let j=0;j<=count;j++){
      const interior=j>0&&j<count,t=(j+(interior?.56*(r()-.5):0))/count,x=x0+(x1-x0)*t
      const rise=(1-t)*left+t*right+Math.sin(Math.PI*t)*(r()-.48)*1.62
      const high=base+Math.max(.11,rise)
      const lip=base+Math.max(.04,high-base-.32-r()*1.06)
      const inner=base+Math.max(.08,high-base+(r()-.5)*.69)
      const pts=[point(side,x,base,0),point(side,x,lip,0),point(side,x,high,.04+r()*.29),
        point(side,x,Math.max(inner,high)+r()*.34,.5+r()*.3),point(side,x,inner,1.17-r()*.28),point(side,x,base,1.2)]
      if(last){
        const core=[0x994e35,0xc08052,0x784632,0x9c7358,0x815240][Math.floor(r()*5)]
        for(let k=0;k<5;k++)quad(last[k],pts[k],pts[k+1],last[k+1],k===0||k===4?paint:core,k===0?.93:k===4?.65:.58+r()*.58)
      }
      if(!interior)for(let i=1;i<pts.length-1;i++)triangle(pts[0],pts[i],pts[i+1],0x884a31)
      last=pts
    }
  }
  // A slab still embedded in the rear wall, sagging toward a broken lip.
  function slab(x,y,width,length){
    let last
    const n=Math.ceil(width/.75),back=-d/2+.79
    const fall=.15+r()*1.25,skew=(r()-.5)*.27*length
    for(let i=0;i<=n;i++){
      const u=i/n-.5,v=x+width*u
      const reach=Math.min(d-1.8,length+skew*u+1.33*Math.sin(u*7)+2.2*(r()-.5))
      const z=back+reach,h=y-fall*reach/length
      const edge=[[v,y,back],[v,h,z],[v,h-.28,z+r()*.46],[v,h-.68,z-.3],[v,y-.68,back]]
      if(last)for(let k=0;k<4;k++){
        quad(last[k],edge[k],edge[k+1],last[k+1],k===0?0x847764:k===3?0x4a4038:0xbbab91,k===1||k===2?.51+r()*.54:1)
      }
      if(i===0||i===n)quad(edge[0],edge[1],edge[3],edge[4],0x665547)
      last=edge
    }
    return fall
  }
  function geometry(){
    if(!positions.length)return null
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    mesh.computeVertexNormals()
    return mesh
  }
  return {tear,gable,slab,geometry,quad,triangle}
}

// Broken pieces have uneven faces, unlike a stack of intact wall bricks.
export function brokenStone(seed){
  const geo=new T.DodecahedronGeometry(.5,0),pos=geo.attributes.position
  for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
    const f=.87+.22*Math.sin(12*x+55*y+27*z+seed)
    pos.setXYZ(j,x*f+y*.17,Math.min(.32,y*f),z*f-x*.12)
  }
  // Keep the fragments inside the same unit bounds as the fitted wall parts.
  geo.computeBoundingBox()
  const {min,max}=geo.boundingBox
  const scale=.5/Math.max(...max.toArray(),...min.toArray().map(Math.abs))
  geo.scale(scale,scale,scale)
  geo.computeVertexNormals()
  return geo
}

// Cut away the arrises and knock one corner off the stretcher. The face
// vertices stay planar, so the brick retains a hard fired-clay silhouette.
export function chippedBrick(){
  const g=new T.BoxGeometry(1,1,1,4,2,3),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const edges=+(Math.abs(x)===.5)+(Math.abs(y)===.5)+(Math.abs(z)===.5)
    const chip=edges<2?0:(x>0&&z>0&&y>0?.17:.016+.022*(1+Math.sin(x*28+y*43+z*11)))
    p.setXYZ(i,x*(1-chip),y*(1-2.18*chip),z*(1-1.56*chip))
  }
  g.computeVertexNormals()
  return g
}
