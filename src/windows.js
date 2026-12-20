import * as T from 'three'
import {wear} from './patina.js'
import {random} from './world.js'

// The same rough opening drives both the masonry cut and the joinery.
export const opening={w:3.38,h:4.56},attic={w:2.55,h:2.92}

// Split a wall course only where it crosses an opening. Keeping the original
// courses elsewhere preserves the gable profile and shell damage.
export function cutWall(left,right,bottom,top,windows,emit){
  const cuts=windows.filter(p=>p.x-p.w/2<right&&p.x+p.w/2>left&&p.y-p.h/2<top&&p.y+p.h/2>bottom)
  const edges=[left,right]
  for(const p of cuts)for(const edge of [p.x-p.w/2,p.x+p.w/2])if(edge>left&&edge<right)edges.push(edge)
  edges.sort((a,b)=>a-b)
  cuts.sort((a,b)=>a.y-b.y)
  for(let j=1;j<edges.length;j++){
    const l=edges[j-1],r=edges[j],mid=(l+r)/2
    if(r-l<.001)continue
    let y=bottom
    for(const p of cuts){
      if(Math.abs(p.x-mid)>=p.w/2)continue
      if(p.y-p.h/2>y)emit(mid,r-l,y,p.y-p.h/2)
      y=Math.max(y,p.y+p.h/2)
    }
    if(top>y)emit(mid,r-l,y,top)
  }
}

// One transparent mesh per building. Each pane stores an independent seed,
// damage threshold and tint. Clones share geometry but break differently.
export const glass=new T.MeshPhongMaterial({
  vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
  forceSinglePass:true,shininess:43,specular:0x9caaa7
})
glass.onBeforeCompile=s=>{
  s.uniforms.film={value:wear}
  s.vertexShader='varying vec2 paneUV;varying float house;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    paneUV=uv;
    house=fract(dot(modelMatrix[3].xz,vec2(.1493,.3537)));
  `)
  s.fragmentShader='uniform sampler2D film;varying vec2 paneUV;varying float house;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    float seed=fract(vColor.r+house);
    vec2 uv=paneUV;
    vec3 dirt=texture2D(film,uv*vec2(.57,.39)+seed).rgb;
    float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    float grime=.21*(1.-smoothstep(0.,.12,edge))+.21*dirt.g;
    float glint=0.;
    float pixel=min(.07,fwidth(uv.x)+fwidth(uv.y));
    if(seed<vColor.g){
      // Unequal shards remain in the putty, with hairline radial splits.
      vec2 center=vec2(.24,.28)+.52*fract(vec2(57.,93.)*vColor.r+house);
      vec2 p=uv-center;
      // Intersect the view sample with straight edges joining adjacent
      // radial fracture points. The two radii agree at each sector seam.
      float ray=atan(p.y,p.x)*1.909859+12.*vColor.r;
      vec2 ids=mod(floor(ray)+vec2(0.,1.),12.);
      vec2 radii=.128+.56*fract(sin(ids*54.+floor(vColor.r*647.))*157.);
      float t=fract(ray);
      float boundary=.5*radii.x*radii.y/
        (radii.x*sin(.523599*t)+radii.y*sin(.523599*(1.-t)));
      float cut=length(p)-boundary;
      if(seed<vColor.g*.19||cut<0.)discard;
      float crack=min(t,1.-t)*length(p);
      glint=max(1.-smoothstep(.0,.019+pixel*.55,cut),
        (1.-smoothstep(.0,.005+pixel*.2,crack))*(1.-smoothstep(.05,.26,cut)));
    }
    vec3 sky=mix(vec3(.068,.098,.105),vec3(.265,.342,.37),smoothstep(.08,1.15,uv.y+.24*dirt.r));
    diffuseColor.rgb=sky*(.34+vColor.b*.54)+vec3(.21,.28,.29)*glint;
    float putty=1.-smoothstep(.002,.043,edge);
    diffuseColor.rgb*=1.-putty*.51;
    diffuseColor.a=.105+grime+.14*putty+.14*vColor.b+.36*glint;
  `)
}

// Window coordinates face out along +Z. The glass sits behind the outer
// jambs. Beyond it the side returns, lintel, floor and back wall catch light.
export function casement(box,panes,{x,y,z,yaw,w,h,boarded=false,tints},type,stage){
  const c=Math.cos(yaw),s=Math.sin(yaw),small=h<3
  const id=Math.round(5749+x*431+y*71+z*179+type*1123)
  const r=random(id),fractures=random(id*113)
  // In a breached house the actual room is visible from outside.
  const depth=stage?.81:small?1.49:2.23,half=w/2,top=h/2
  const timber=[0x9b8b72,0xb6afa0,0x756148,0x97876b,0xa69879,0x79918c][type]
  const trim=r()<.27?0x705e4a:timber
  function part(mat,col,u,v,d,width,height,thick,rz=0,angle=0){
    return box(mat,col,x+u*c+d*s,y+v,z-u*s+d*c,width,height,thick,0,yaw+angle,rz)
  }
  // Bake the loss of sky light with depth into the reveal faces.
  function lining(u,v,width,height,col){
    const piece=part(0,col,u,v,-depth/2,width,height,depth)
    const {position,color}=piece.attributes
    for(let i=0;i<position.count;i++){
      const d=(position.getX(i)-x)*s+(position.getZ(i)-z)*c
      const f=.075+.925*Math.max(0,1+d/depth)
      color.setXYZ(i,color.getX(i)*f,color.getY(i)*f,color.getZ(i)*f)
    }
  }
  if(!stage)part(0,0x211c19,0,0,-depth,w,h,.09)
  for(const sign of [-1,1])lining(sign*(half-.056),0,.148,h,0x796853)
  lining(0,top-.05,w,.15,0x413933)
  lining(0,-top+.065,w,.18,0x675a47)
  // Weathered jamb, inner sash, stone stool with projecting drip edge.
  const frame=small?.14:.195
  for(const sign of [-1,1]){
    part(4,0xc1ac8b,sign*(half-.082),0,-.13,.21,h,.48)
    part(0,trim,sign*(half-frame),0,-.36,frame,h-.18,.21)
    part(0,trim,0,sign*(top-frame),-.36,w-.24,frame,.225)
    part(0,0x372d23,sign*(half-.051),0,.134,.098,h,.073)
  }
  part(0,small?0x76624d:0x97836a,0,-top-.135,.065,w+.51,.32,1.17)
  part(0,0x655444,0,-top-.32,.143,w+.31,.093,.78)
  part(0,0x44382b,0,top-.068,.024,w+.18,.19,.53)
  part(0,small?0x8d7657:0xb9a68a,0,top+.161,.05,w+.5,.32,.58)
  const width=w-3*frame,height=h-3*frame
  const rows=small?2:type===2||r()<.41?2:3
  const chance=(stage?.68:small?.19:.29)+(r()-.5)*.21
  const ajar=!boarded&&!small&&type!==2&&r()<.29?(r()<.5?-1:1):0
  for(const sign of [-1,1]){
    // Rotate the whole leaf about its outer hinge, glass and rails together.
    const angle=ajar===sign?sign*(.43+r()*.49):0
    const pivot=sign*width/2,mid=-pivot/2,cos=Math.cos(angle),sin=Math.sin(angle)
    function sash(u,v,breadth,height,thick,tone=trim){
      part(0,tone,pivot+u*cos,v,-.355-u*sin,breadth,height,thick,0,angle)
    }
    sash(-pivot+sign*.04,0,.081,height+.02,.173)
    for(let j=1;j<rows;j++)sash(mid,(j/rows-.5)*height,width/2,.112,.155)
    if(angle){
      for(const d of [-1,1])sash(mid,d*(height/2-.064),width/2,.129,.174)
      sash(-pivot+sign*.118,-.23,.058,.286,.212,0x574a38)
    }
    for(let j=0;j<rows;j++){
      const v=((j+.5)/rows-.5)*height
      const pane=new T.PlaneGeometry(width/2,height/rows)
      const tint=tints?tints[(sign>0?3:0)+j]:r(),seed=fractures()
      const colors=new T.BufferAttribute(new Float32Array(12),3)
      for(let k=0;k<4;k++)colors.setXYZ(k,seed,chance,.32+tint*.68)
      pane.setAttribute('color',colors)
      pane.translate(mid,v,-.044).rotateY(angle).translate(pivot,0,-.355)
      pane.rotateY(yaw).translate(x,y,z)
      panes.push(pane)
    }
  }
  // A few dusty linen folds behind the sash, drawn to one or both sides.
  if(!stage&&!small&&type!==2&&r()<.61){
    const fabric=r()<.52?0x887761:0x62665c
    for(const sign of [-1,1]){
      const folds=2+Math.floor(r()*4)
      for(let j=0;j<folds;j++){
        const length=h-.39-r()*.39
        part(0,j%2?fabric:0x51483c,sign*(half-.28-j*.172),top-.21-length/2,-.91+(j%2)*.12,.213,length,.174,sign*.022*j)
      }
    }
  }
}
