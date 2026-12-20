import * as T from 'three'
import {sunBearing,sunSlope} from './daylight.js'

// Grid rows run south (+world Z), opposite the plane's local Y. Look over
// both shoulders of each vertex. Opposite slopes cancel on a uniform ramp,
// while a hollow loses skylight even when its floor is horizontal.
export function terrainLight(mesh){
  const plane=mesh.geometry,{position:p,normal}=plane.attributes
  const {widthSegments:cols,heightSegments:rows,width}=plane.parameters
  const stride=cols+1,step=width/cols
  const colors=new Float32Array(p.count*3)
  const axes=[[1,0],[0,1],[1,1],[1,-1]]
  const rings=[1,2,4,8,16,24]
  for(let k=0;k<p.count;k++){
    const i=k%stride,j=Math.floor(k/stride),y=p.getZ(k)
    let shelter=0,crest=0,facing=0
    for(const [dx,dz] of axes){
      const offset=dx+dz*stride
      const scale=dx&&dz?Math.SQRT1_2:1
      let left=-Infinity,right=-Infinity
      for(const r of rings){
        if(i-r*dx<0||i+r*dx>cols||j-r*Math.abs(dz)<0||j+r*Math.abs(dz)>rows)break
        const rise=scale/(step*r)
        const a=(p.getZ(k-r*offset)-y)*rise,b=(p.getZ(k+r*offset)-y)*rise
        left=Math.max(left,a);right=Math.max(right,b)
        if(r===4||r===8||r===16){
          // Broad slopes should still read through the fine soil normal map.
          const weight=r===8?.5:.25
          facing+=(a-b)*.25*weight*scale*(dx*sunBearing.x+dz*sunBearing.z)
          crest+=Math.max(0,-a-b)*weight*.125
        }
      }
      shelter+=Math.max(0,left+right)*.125
    }
    const local=normal.getX(k)*sunBearing.x-normal.getY(k)*sunBearing.z
    const slope=Math.tanh(2.8*local+3.1*facing)
    const shade=.39*Math.max(0,-slope)+.39*Math.tanh(5*shelter)
    const light=.24*Math.max(0,slope)+.13*Math.tanh(6*crest)
    colors[3*k]=1+light-shade
    colors[3*k+1]=1+.96*light-.94*shade
    colors[3*k+2]=1+.88*light-.82*shade
  }
  plane.setAttribute('color',new T.BufferAttribute(colors,3))
  mesh.material.vertexColors=true
  ridgeShadows(mesh)
}

// Only slopes steeper than the sun can cast onto lower ground or units.
// Partition the static index buffer once so the directional shadow pass
// skips the rest of the map. All triangles still render in the main pass.
function ridgeShadows(mesh){
  const g=mesh.geometry,p=g.attributes.position,index=g.index.array
  const sun=new T.Vector3(sunBearing.x,-sunBearing.z,sunSlope)
  const a=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3()
  let count=0
  for(let i=0;i<index.length;i+=3){
    a.fromBufferAttribute(p,index[i])
    ab.fromBufferAttribute(p,index[i+1]).sub(a)
    ac.fromBufferAttribute(p,index[i+2]).sub(a)
    if(ab.cross(ac).dot(sun)>=0)continue
    for(let j=0;j<3;j++){
      const prev=index[count]
      index[count++]=index[i+j]
      index[i+j]=prev
    }
  }
  if(!count)return
  mesh.castShadow=true
  mesh.onBeforeShadow=()=>g.setDrawRange(0,count)
  mesh.onAfterShadow=()=>g.setDrawRange(0,Infinity)
}
