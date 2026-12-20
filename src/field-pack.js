import {deepenShade} from './shade.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// One draw per pack even at inspection distance. The original haversack stays
// on the model, with a smaller kit strapped to the outside for specialist roles.
const bags=[]
const canvas=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
canvas.onBeforeCompile=s=>deepenShade(s,.64)
function kit(medic){
  const pieces=[]
  function panel(x,y,z,w,h,d,r,hex){
    const g=new RoundedBoxGeometry(w,h,d,1,r).translate(x,y,z)
    const p=g.attributes.position,colors=new Float32Array(p.count*3)
    const color=new T.Color(hex)
    for(let i=0;i<p.count;i++){
      const height=p.getY(i),side=p.getX(i)
      const wear=.87+.09*Math.sin(side*107+height*63)+.16*height
      color.clone().multiplyScalar(wear).toArray(colors,i*3)
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    pieces.push(g)
  }
  panel(0,0,0,.257,.186,.084,.03,medic?0x968862:0x494934)
  panel(0,.041,-.037,.258,.106,.032,.014,medic?0xb2a37b:0x635c42)
  panel(0,-.028,-.049,.153,.133,.017,.008,medic?0xcfc2a1:0x575038)
  for(const x of [-.095,.095]){
    panel(x,0,-.047,.024,.185,.019,.008,0x453621)
    panel(x,-.026,-.058,.035,.032,.009,.004,0x887451)
    panel(x,-.026,-.063,.023,.018,.005,.002,0x362b20)
  }
  if(medic)for(const w of [.031,.107])panel(0,-.025,-.059,w,.138-w,.004,.002,0x833322)
  return mergeGeometries(pieces)
}
export function fieldPack(slot,team){
  const m=new T.Mesh(bags[slot]??=kit(slot===1),canvas)
  // Pivot at the upper straps, against each model's existing haversack.
  // The lower edge can rise with the step without detaching the top.
  const mount=new T.Matrix4().makeTranslation(-.017,1.286,team?-.145:-.264)
  const drop=new T.Matrix4().makeTranslation(0,-.09,-.042)
  const swing=new T.Matrix4()
  m.follow=(model,chest,angle)=>{
    swing.makeRotationX(angle)
    m.matrix.multiplyMatrices(model,chest).multiply(mount).multiply(swing).multiply(drop)
    m.matrixWorldNeedsUpdate=true
  }
  m.matrixAutoUpdate=false
  m.castShadow=m.receiveShadow=true
  return m
}
