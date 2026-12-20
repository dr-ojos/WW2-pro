import * as T from 'three'

// Cupola centre in turret coordinates (+Z forward), lip height above its
// base and radius in metres. Child IDs refer to the unbaked Muster fittings.
const hatches={
  sherman:[-.37,-.33,.213,.265],panzer:[0,-.47,.227,.264],
  tiger:[.52,-.46,.20,.294],panther:[.31,-.6,.19,.24],
  churchill:[-.4,-.42,.15,.259],stug:[.6,-.12,.18,.27],
  cromwell:[-.42,-.34,.13,.27],t34:[.36,-.52,.25,.251],is2:[.55,-.3,.268,.289]
}
const dark=new T.MeshStandardMaterial({color:0x111310,roughness:.92})
const rail=new T.MeshStandardMaterial({color:0x484738,roughness:.58,metalness:.62})
export function openHatch(kind,body){
  const [x,z,height,r]=hatches[kind]
  let cup
  body.traverse(o=>{
    if(o.isGroup&&Math.abs(o.position.x-x)+Math.abs(o.position.z-z)<.001)cup=o
  })
  if(!cup)throw Error('Escotilla sin localizar en '+kind)
  const parts=cup.children
  function hinge(ids,px,pz,rx,ry,rz,lift=0){
    const m=new T.Matrix4().makeTranslation(px,height+lift,pz)
      .multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)))
      .multiply(new T.Matrix4().makeTranslation(-px,-height,-pz))
    for(const i of ids)parts[i].applyMatrix4(m)
  }
  if(kind==='sherman')hinge([32,36,37],0,-.278,-1.92,0,0)
  else if(kind==='panzer')hinge([6,7,10],0,-.288,-1.98,0,0)
  else if(kind==='tiger')hinge([8,9,11],-.30,-.12,0,2.67,0,.075)
  else if(kind==='panther')hinge([8,10,11],-.25,-.10,0,2.67,0,.068)
  else if(kind==='churchill'){
    hinge([4],0,-.23,-2.24,0,0)
    hinge([5,6,7],0,.23,2.86,0,0)
  }else if(kind==='stug'){
    hinge([8,10],r,0,0,0,-2.19)
    hinge([11,13],-r,0,0,0,2.19)
    cup.remove(parts[14],parts[15])
  }else{
    const first={cromwell:34,is2:26,t34:21}[kind]
    for(const side of [-1,1]){
      const ids=[0,1,6].map(i=>first+i+(side===1?7:0))
      if(kind==='is2'&&side===-1)ids.push(40)
      if(kind==='t34'&&side===1)ids.push(35)
      hinge(ids,side*r,0,0,0,-side*2.21)
    }
  }
  const well=new T.Mesh(new T.CylinderGeometry(r,r,.012,48),dark)
  well.position.y=height+.008
  cup.add(well)
  // Grab irons follow the circular lip, clear of the open hatch leaves.
  for(const side of [-1,1]){
    const points=[[-.078,-.034],[-.078,.032],[-.062,.052],[0,.054],[.062,.052],[.078,.032],[.078,-.034]]
      .map(([d,h])=>{
        const a=.726+d/r
        return new T.Vector3(side*r*1.05*Math.sin(a),height+h,r*1.05*Math.cos(a))
      })
    cup.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.012,8),rail))
  }
  return [x,cup.position.y+height+.014,z,r]
}
