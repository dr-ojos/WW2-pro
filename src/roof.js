import * as T from 'three'
import {random} from './world.js'

// The roof scan holds 22 pans across and 12 courses down. Sample one
// weathered patch per piece, keeping the mortar outside the cut edges.
export function roofing(type,tint){
  const pos=[],uv=[],rgb=[],indices=[]
  const slate=type===1||type===4
  const base=new T.Color(tint)
  const seed=1849+type*779
  let col,row,tone
  function firing(r,light){
    col=Math.floor(r()*22);row=Math.floor(r()*12)
    tone=base.clone().multiplyScalar(light)
  }
  function vertex(p,u,v,light){
    pos.push(...p)
    uv.push((col+.09+.82*u)/22,(row+.926-.852*v)/12)
    rgb.push(tone.r*light,tone.g*light,tone.b*light)
    return pos.length/3-1
  }
  function quad(a,b,c,d){
    indices.push(a,b,c,a,c,d)
  }

  // u follows the ridge, v descends the slope. The front edge stands
  // above the head of the next course and casts a real shadow on it.
  function surface(project,width,depth,columns,rows,key,range){
    const step=width/columns,run=depth/rows
    const main=!!range
    const damage=random(seed*137+key*457)
    const worn=width*(damage()-.5)*.83,wearRow=depth*(.38+damage()*.47)
    for(let j=0;j<rows;j++){
      const stagger=slate&&j%2?.5:0
      for(let i=0;i<columns+stagger;i++){
        const a=Math.max(0,i-stagger)*step-width/2
        const b=Math.min(columns,i+1-stagger)*step-width/2
        const x=(a+b)/2
        let top=j*run,bottom=top+run
        if(main){
          const span=range(x)
          if(!span)continue
          top=Math.max(top,span[0]);bottom=Math.min(bottom,span[1])
          if(bottom-top<.18)continue
        }
        // Independent streams keep every surviving course in place after a hit.
        const r=random(seed*521+key*391+j*37189+i*9389+i*j*23173+i*i*1579)
        const patch=main&&Math.hypot((x-worn)*.63,top-wearRow)<1.26
        const broken=main&&r()<(patch?.47:.028)
        if(broken&&r()<(patch?.35:.12))continue
        const slipped=!broken&&r()<(patch?.41:main?.023:.014)
        const skew=(r()-.5)*(slipped?.32:.046)
        const slip=slipped?.16+r()*.26:(r()-.5)*.056
        const lift=(slate?.094:.123)+(r()-.5)*.049+(slipped?.086:0)
        const arch=slate?.012:.061+r()*.051
        const half=(b-a)*.49
        const twist=(r()-.5)*(slipped?.16:.049)
        firing(r,.88+r()*.56)
        const heads=[],feet=[],rim=[],under=[]
        const steps=broken?7:2
        const chip=r(),fractureWidth=.23+r()*.44
        const loss=Math.min(bottom-top,.28+r()*.47)
        for(let k=0;k<=steps;k++){
          const u=k/steps,t=u*2-1
          const crown=(1-t*t)*arch
          const cut=broken?loss*((Math.abs(u-chip)<fractureWidth?.52:.05)+r()*.42):r()*.043
          const y=bottom+slip-cut+.012
          const h=crown+lift+twist*t
          const head=project(x+t*half,top-.081+slip,.019+crown*.73)
          const foot=project(x+t*half+skew,y,h)
          const lip=project(x+t*half+skew,y,h-.105-crown*.45)
          heads.push(vertex(head,u,0,.54))
          feet.push(vertex(foot,u,1,1.21-.18*Math.abs(t)))
          rim.push(vertex(foot,u,.76,broken?1.12:.54))
          under.push(vertex(lip,u,.98,.19))
        }
        for(let k=0;k<steps;k++){
          quad(heads[k],feet[k],feet[k+1],heads[k+1])
          quad(rim[k],under[k],under[k+1],rim[k+1])
        }
        // The narrow edges remain visible at the verges and between loose tiles.
        indices.push(heads[0],under[0],feet[0],heads[steps],feet[steps],under[steps])
      }
    }
  }

  function slope(side,high,pitch,spans){
    const cos=Math.cos(pitch),sin=Math.sin(pitch),depth=11.52/cos
    const peak=high+10*Math.tan(pitch)+.38
    surface((u,v,h)=>[side*u,peak-v*sin+(.315+h)/cos,side*v*cos],
      34,depth,51,Math.round(depth/(slate?.85:.98)),71+side,
      u=>spans[Math.min(16,Math.floor((side*u+17)/2))])
  }

  function hood(x,y,z,side){
    const c=Math.cos(.35),s=Math.sin(.35)
    surface((u,v,h)=>[x+side*u,y+(.155+h)*c-(v-.965)*s,z+side*((v-.965)*c+(.155+h)*s)],
      4.58,1.93,8,2,115+side)
  }

  function dormer(x,y,z,side){
    const c=Math.cos(.49),s=Math.sin(.49)
    surface((u,v,h)=>[x+side*((v-1.735)*c+(.22+h)*s),y+(.22+h)*c-(v-1.735)*s,z-side*u],
      6.08,3.47,10,4,391+x*10+z+side)
  }

  // Rounded ridge tiles overlap along the building, with a dark mortar
  // bed visible below chipped or displaced ends.
  function caps(project,start,end,radius,key){
    const r=random(seed+key)
    for(let x=start;x<end;x++){
      const dz=(r()-.5)*.11,dy=(r()-.5)*.13
      const nick=r()<.15
      firing(r,1.04+r()*.35)
      let left,right
      for(let k=0;k<=6;k++){
        const angle=(k/6-.5)*Math.PI
        const z=radius*(Math.sin(angle)+dz)
        const y=radius*(Math.cos(angle)+dy)
        const l=vertex(project(x-.058,y+radius*.16,z),0,k/6,.96)
        const m=vertex(project(x+1.042-(nick&&k===6?.34:0),y,z),1,k/6,.76)
        if(k)quad(left,l,m,right)
        left=l;right=m
      }
    }
  }
  function ridge(peak,stage){
    caps((u,h,v)=>[u,peak+.594+h,v],-17,stage?-1:17,.536,619)
  }
  function dormerRidge(x,y,z){
    caps((u,h,v)=>[x-v,y+h,z+u],-3,3,.318,983+x+z)
  }

  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return {slope,hood,dormer,dormerRidge,ridge,geometry}
}
