// Classify original parts *before* Muster merges them by material. Both detail
// levels keep the exact vertex order and indices of the existing figure files.
import {Vector3,Line3,MathUtils} from 'three'
export function bind(root){
  const {sk,muzzle,butt}=root.userData.bindPose
  const weapon=root.getObjectByName('weapon')
  weapon.updateMatrix()
  const joints={gun:weapon.matrix.toArray(),muzzle:muzzle.toArray(),butt:butt?.toArray(),
    pelvis:sk.pelvis.o.toArray(),neck:sk.neck.o.toArray()}
  const sides=['l','r']
  const arms=sides.map(side=>{
    const {shoulder,elbow,wrist}=sk.arm[side],{hip,knee,ankle}=sk.leg[side]
    joints[side]=[hip,knee,ankle,shoulder,elbow,wrist].map(v=>v.toArray())
    return [new Line3(shoulder,elbow),new Line3(elbow,wrist)]
  })
  const ranges=new Map()
  for(const part of root.children)part.traverse(o=>{
    if(!o.isMesh)return
    if(!ranges.has(o.material))ranges.set(o.material,[])
    const names=ranges.get(o.material)
    const count=o.geometry.attributes.position.count*(o.isInstancedMesh?o.count:1)
    for(let i=0;i<count;i++)names.push(part.name)
  })
  // 0 pelvis, 1 torso, 2 helmet/head, 3 weapon and grips,
  // 4..8 left and 9..13 right thigh, shin, foot, sleeve and forearm.
  // 14 lumbar spine. Keep two adjacent influences across the jacket and harness.
  const spine=y=>y<1.1?[0,14,MathUtils.clamp((y-.92)/.18,0,1)]:[14,1,MathUtils.clamp((y-1.1)/.21,0,1)]
  const v=new Vector3(),tmp=new Vector3(),smooth=MathUtils.smoothstep
  function weights(part,x,y,z){
    const n=x>-.0175?0:1,base=4+5*n
    if(part==='weapon')return [3]
    // Muster meshes a short forearm stub into each hand. Bend that stub into
    // the sleeve but leave the fingers and palm locked to their exact grip.
    if(part.startsWith('hand-')){
      const side=part.endsWith('l')?0:1
      const fore=arms[side][1],t=fore.closestPointToPointParameter(v.set(x,y,z),false)
      return [8+side*5,3,smooth(t,.86,1.025)]
    }
    if(/helmet|chinstrap|^head$|^eye$/.test(part))return [2]
    if(/^(boot|sole|lace|legging)/.test(part))
      return [base+2,base+1,smooth(y,.095,.202)]
    if(part==='trousers'){
      if(y>.67)return [base,0,smooth(y,.735,.945)]
      return [base+1,base,smooth(y,.39,.61)]
    }
    if(part.startsWith('cuff'))return [part.endsWith('l')?8:13]
    if(part==='tunic'||part==='hem'){
      v.set(x,y,z)
      let best=.119,side=-1
      for(let i=0;i<2;i++){
        for(const line of arms[i]){
          const distance=line.closestPointToPoint(v,true,tmp).distanceTo(v)
          if(distance<best){best=distance;side=i}
        }
      }
      if(side!==-1){
        const [upper,lower]=arms[side],b=7+side*5
        const t=upper.closestPointToPointParameter(v,false)
        const w=(1-smooth(best,.076,.119))*smooth(Math.abs(x+.014)+Math.max(0,z-.145)*.75,.092,.19)
        if(t<.5)return [1,b,w*smooth(t,-.23,.31)]
        return [b,b+1,smooth(t-1+lower.closestPointToPointParameter(v,false),-.52,.48)]
      }
      if(y<.89)return [0,base,(1-smooth(y,.695,.89))*smooth(Math.abs(x+.0175),0,.135)*.73]
    }
    if(/shoulder-straps|y-strap|placket|front-button|pocket-chest/.test(part))return spine(y)
    if(/belt|pouch|canteen|firstaid|shovel|bread-bag|pocket-skirt/.test(part))return [0]
    if(/pack|haversack|bayonet|etool/.test(part))return [1]
    return spine(y)
  }
  return {joints,part:(m,v)=>ranges.get(m.material)[v],skin(m,v,x,y,z){
    const names=ranges.get(m.material)
    if(names?.length!==m.geometry.attributes.position.count)throw Error('Unmatched part '+m.name)
    const [a,b=a,w=0]=weights(names[v],x,y,z)
    return [a+16*b,Math.round(255*w)]
  }}
}
