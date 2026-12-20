import {stepRide,fireTank} from './suspension.js'
import {daylight} from './daylight.js'
import {windAt} from './wind.js'
import {badgeHeight} from './scale.js'
import {trackTrails} from './track-trails.js'
import {parcels} from './bocage-art.js'
import {front,winter} from './theaters.js'
import {installations} from './reinforcements.js'
import {orders,air,vehicles} from './operations.js'
import {positions} from './fortifications.js'
import {offset,frame,sin,cos} from './camera.js'
import {destruction} from './destruction.js'
import * as T from 'three'
import {canvas,terrain} from './terrain.js'
import {model} from './models.js'
import {surface,bend,bocage,W,H,river,sites,forest,houses,cover} from './world.js'
const $=s=>document.getElementById(s)
const aqua='#a5e3d4',red='#ff846d',gold='#ffcd72'

export function view(game){
  const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,6000)
  scene.background=new T.Color(0x343c34)
  const light=daylight(scene)
  const landscape=terrain(scene,game.bays),effects=destruction(scene,landscape),works=positions(scene,game),buildings=installations(scene,game)
  const trails=trackTrails(scene)
  game.trackStep=trails.step
  game.rideStep=stepRide
  const center={x:-305,z:2},shapes=[],ctx=$('overlay').getContext('2d'),map=$('map').getContext('2d')
  game.fireStep=u=>{
    shapes[u.id]??=model(scene,u)
    return fireTank(u)
  }
  const bg=canvas(540,360)
  bg.scale(.15,.15);bg.translate(1800,1200)
  bg.fillStyle='#77744f';bg.fillRect(-1800,-1200,W,H)
  if(bocage){
    parcels(bg,true)
    bg.fillStyle='#333e2780';bg.fillRect(-1800,-1200,W,H)
    bg.fillStyle='#324532'
    for(let x=-1795;x<1800;x+=10)for(let z=-1195;z<1200;z+=10){
      if(cover({x,z}))bg.fillRect(x-6,z-6,13,13)
    }
  }else for(const f of forest){bg.fillStyle='#394c34';bg.beginPath();bg.arc(f.x,f.z,f.r,0,6.29);bg.fill()}
  bg.fillStyle=bocage?'#516863':'#54828a'
  for(let z=-1200;z<=1200;z+=4){
    if(bocage){
      const west=bocage.plain.width(z,-1)
      bg.fillRect(river(z)-west,z,west+bocage.plain.width(z,1),7)
      continue
    }
    bg.fillRect(river(z)-50,z,100,7)
    for(const a of [-1090,-450,540,1230]){
      bg.fillStyle='#b49e75';bg.fillRect(a+58*Math.sin(z*.006)-9,z,18,7)
    }
    bg.fillStyle='#54828a'
  }
  bg.fillStyle='#b49e75'
  if(bocage){
    bg.lineCap='round';bg.lineJoin='round'
    for(const {points,width,kind} of bocage.roads){
      if(kind==='drive')continue
      bg.strokeStyle=kind==='cart'?'#968860':'#c4ac7d';bg.lineWidth=width
      bg.beginPath()
      for(const [x,z] of points)bg.lineTo(x,z)
      bg.stroke()
    }
  }else for(const s of sites)for(let x=-1800;x<1800;x+=7)bg.fillRect(x,s.z+bend(x,s)-9,8,18)
  bg.fillStyle='#4c3a30'
  for(const b of houses)bg.fillRect(b.x,b.z,b.w,b.h)
  const state={center,span:330,drag:null,pointer:null,art:false,selected:new Set()}
  let w,h,k,depth,layout
  function resize(){
    w=innerWidth;h=innerHeight
    const ratio=Math.min(2,devicePixelRatio)
    renderer.setPixelRatio(ratio);renderer.setSize(w,h)
    ctx.canvas.width=w*ratio;ctx.canvas.height=h*ratio;ctx.scale(ratio,ratio)
    adjust()
  }
  function adjust(){
    layout=frame(center,state.span,w,h)
    state.span=layout.span;k=layout.k;depth=layout.depth
  }
  resize();window.addEventListener('resize',resize)
  const project=p=>layout.project(p)
  const ground=(x,y)=>layout.ground(x,y)
  const shift=(dx,dy)=>{
    const delta=offset(dx/k,dy/k/sin)
    center.x+=delta.x;center.z+=delta.z;adjust()
  }
  function circle(x,y,r,color,fill=false){
    ctx.beginPath();ctx.ellipse(x,y,r,r*sin,0,0,6.29)
    if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.stroke()}
  }
  function mini(){
    map.drawImage(bg.canvas,0,0)
    map.fillStyle="#382819"
    for(const b of game.bays)map.fillRect(269+b.x*.15,178+b.z*.15,2,5)
    for(const u of game.units)if(u.hp&&u.visible){
      map.fillStyle=u.team?red:aqua
      map.fillRect(267+u.x*.15,177+u.z*.15,7,7)
    }
    for(const b of game.bases){
      map.fillStyle=b.owned?aqua:gold;map.strokeStyle='#161a19';map.lineWidth=2
      map.beginPath();map.arc(270+b.x*.15,180+b.z*.15,9,0,6.29);map.fill();map.stroke()
    }
    map.lineWidth=3;map.strokeStyle='#fffbe6'
    map.beginPath()
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const d=offset(i*state.span/2,j*depth/2)
      map.lineTo(270+(center.x+d.x)*.15,180+(center.z+d.z)*.15)
    }
    map.closePath();map.stroke()
  }
  function objective(b){
    const {x,y}=project(b),c=b.owned?aqua:gold
    circle(x,y,k*72,c+'16',true)
    ctx.setLineDash([8,6]);circle(x,y,k*72,c);ctx.setLineDash([])
    ctx.fillStyle=c;ctx.fillRect(x,y-26*cos*k,9*k,5*k)
    const top=y-26*cos*k-31
    ctx.fillStyle='#152023ed';ctx.fillRect(x-64,top,128,24)
    ctx.fillStyle=c;ctx.font='bold 11px Arial';ctx.textAlign='center'
    ctx.fillText(b.contested?'EN DISPUTA':'PUENTE '+b.name.toUpperCase(),x,top+16)
    ctx.fillStyle=aqua;ctx.fillRect(x-64,top+24,128*b.progress,3)
  }
  function reticle(x,y,r,color){
    ctx.beginPath()
    for(const a of [-1,1])for(const b of [-1,1]){
      ctx.moveTo(x+a*r,y+b*r*.55)
      ctx.lineTo(x+a*r,y+b*r)
      ctx.lineTo(x+a*r*.55,y+b*r)
    }
    ctx.strokeStyle='#18120fac';ctx.lineWidth=4;ctx.stroke()
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke()
  }
  function unit(u){
    let {x,y}=project(u)
    if(x<-120||x>w+120||y<-120||y>h+120)return
    const selected=state.selected.has(u),color=u.team?red:aqua
    if(selected){
      ctx.lineWidth=1.5
      for(let i=0;i<4;i++){
        const a=(i+.5)*Math.PI/2,r=k*(u.kind==='jeep'?5.9:u.tank?10:12)
        ctx.beginPath();ctx.ellipse(x,y,r,r*sin,0,a-.39,a+.39)
        ctx.strokeStyle='#101b19a6';ctx.lineWidth=3.2;ctx.stroke()
        ctx.strokeStyle=aqua;ctx.lineWidth=1.45;ctx.stroke()
      }
      if(u.path.length){
        ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(x,y);ctx.strokeStyle=(u.focus||u.attackMove?red:aqua)+'b5'
        let next
        for(const p of u.path){next=project(p);ctx.lineTo(next.x,next.y)}
        ctx.stroke();ctx.setLineDash([]);circle(next.x,next.y,6,u.focus||u.attackMove?red:aqua)
      }
    }
    if(u.team&&(u===state.hover||Array.from(state.selected).some(a=>a.hp&&a.focus===u))){
      reticle(x,k<1?y:y-k*badgeHeight(u)-7,k<1?11:19,red)
    }
    if(k<1){circle(x,y,5,color,true);return}
    y-=k*badgeHeight(u)+11
    const status=u.seats&&selected&&u.fuel?(u.kind==='jeep'?'WILLYS':'CARGA '+u.cargo)+' · '+u.passengers+'/'+u.seats+' A BORDO':u.tank?(!u.fuel?'SIN COMBUSTIBLE':u.kind==='jeep'?(selected?'WILLYS · EXPLORACIÓN':''):u.truck?'CARGA '+u.cargo:!u.ammo?'SIN MUNICIÓN':selected?vehicles[u.kind][0]:''):u.dig?'CAVANDO '+Math.ceil(u.dig):u.aid?'AUXILIO':u.seeking?'A CUBIERTO':u.stress>.65?'SUPRIMIDA':!u.tank&&u.bay&&!u.moving?'TRINCHERA':''
    ctx.fillStyle='#151b18cf'
    ctx.fillRect(x-14,y-3,28,16)
    ctx.strokeStyle=color;ctx.lineWidth=1.35
    ctx.beginPath()
    if(u.tank)ctx.ellipse(x,y+4,8,3.7,0,0,6.3)
    else{ctx.moveTo(x-7,y);ctx.lineTo(x+7,y+8);ctx.moveTo(x+7,y);ctx.lineTo(x-7,y+8)}
    ctx.stroke()
    ctx.fillStyle=u.hp/u.max<.32?red:color;ctx.fillRect(x-13,y+10,26*u.hp/u.max,2)
    if(!u.tank&&cover(u)){ctx.fillStyle='#bed784';ctx.fillRect(x+15,y,3,12)}
    if(u.observe){
      ctx.fillStyle='#201c13';ctx.fillRect(x-31,y-3,16,16)
      ctx.fillStyle=gold;ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.fillText('O',x-23,y+9)
    }
    if(status&&k>1.85){
      ctx.font='bold 10px Arial';ctx.textAlign='center'
      const width=ctx.measureText(status).width+9
      ctx.fillStyle='#151a15de';ctx.fillRect(x-width/2,y-19,width,15)
      ctx.fillStyle=u.stress>.65?gold:'#f4f2d8';ctx.fillText(status,x,y-8)
    }
  }
  function wounded(wound){
    if(wound.done||wound.owner.team||k<1)return
    const {x,y}=project(wound)
    ctx.fillStyle='#2c2019eb';ctx.beginPath();ctx.arc(x,y+11,9,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#ffe2b3';ctx.fillRect(x-5,y+9,10,4);ctx.fillRect(x-2,y+6,4,10)
    ctx.strokeStyle=wound.progress?aqua:red;ctx.lineWidth=2
    ctx.beginPath();ctx.arc(x,y+11,10,-Math.PI/2,Math.PI*2*(wound.progress?wound.progress/6:wound.time/38)-Math.PI/2);ctx.stroke()
  }
  function drawFX(e){
    const {x,y}=project(e)
    if(e.type==='art'){circle(x,y,k*58,red);return}
    if(e.type==='shot'){
      const dest=project({x:e.tx,z:e.tz})
      const tip=e.tip??e.shooter?.muzzle
      const start=tip?project(tip):{x,y}
      const sy=start.y-(tip?(tip.y-surface(tip.x,tip.z))*cos:e.tank?4:2.6)*k
      ctx.lineWidth=e.tank?2:1
      if(!e.indirect){ctx.strokeStyle='#ffe191';ctx.beginPath();ctx.moveTo(start.x,sy);ctx.lineTo(dest.x,dest.y-2*k);ctx.stroke()}
      if(!e.tip)circle(start.x,sy,(e.tank?2.4:.9)*k,'#fff9b9',true)
      return
    }
  }
  function draw(alpha=1){
    adjust()
    const {x,z}=center,a=state.span/2,b=depth*sin/2
    Object.assign(cam,{left:-a,right:a,top:b,bottom:-b});cam.updateProjectionMatrix()
    const v=offset(0,2200*cos)
    cam.position.set(x+v.x,2200*sin+layout.elevation,z+v.z);cam.lookAt(x,layout.elevation,z)
    light.update(center,layout,game.time)
    trails.update(game.time)
    landscape.clock.value=game.time
    const breeze=windAt(game.time+(alpha-1)/30)
    landscape.grass.visible=k>1.65
    landscape.details(k)
    works();buildings(k)
    effects(game,center,layout.widthX,layout.widthZ,alpha)
    landscape.grove.update(game.time,center,layout.widthX,layout.widthZ,k)
    landscape.leaves(breeze,center,layout.widthX,layout.widthZ,k)
    landscape.village.update(game.time)
    for(const u of game.units){
      if(!shapes[u.id])shapes[u.id]=model(scene,u)
      const near=Math.abs(u.x-x)<layout.widthX/2+95&&Math.abs(u.z-z)<layout.widthZ/2+95
      shapes[u.id](game.time,k,near,alpha)
    }
    landscape.water.reflect(renderer,cam,center,layout)
    // The model workshop shares this renderer but uses its own OutputPass.
    const previous=renderer.toneMapping,exposure=renderer.toneMappingExposure
    renderer.toneMapping=T.ReinhardToneMapping
    renderer.toneMappingExposure=1.16
    try{
      renderer.render(scene,cam)
    }finally{
      renderer.toneMapping=previous
      renderer.toneMappingExposure=exposure
    }
    ctx.clearRect(0,0,w,h)
    if(winter||front.id==='normandia'){
      ctx.strokeStyle=winter?'#e8f4ff99':'#c5d5db33';ctx.lineWidth=winter?1.6:.68
      ctx.beginPath()
      for(let i=0;i<(winter?480:280);i++){
        const t=game.time*(.6+i%7*.12)
        const x=((i*591.38+t*64+19*Math.sin(i+t*.5))%w+w)%w
        const y=(i*713.72+t*(winter?47:441))%h
        ctx.moveTo(x,y);ctx.lineTo(x+(winter?.6:2.8),y+(winter?1.6:12))
      }
      ctx.stroke()
    }
    ctx.lineWidth=1.6
    for(const b of game.bases)objective(b)
    for(const b of game.posts)if(b.hp&&k>=1.3){
      const {x,y}=project(b)
      const tag=orders[b.kind][0]+(b.left?' · '+Math.ceil(b.left)+' s':'')
      ctx.font='bold 11px Arial';ctx.textAlign='center'
      const width=ctx.measureText(tag).width+12
      ctx.fillStyle='#131b19e0';ctx.fillRect(x-width/2,y-13*k-20,width,16)
      ctx.fillStyle=b.left?gold:aqua;ctx.fillText(tag,x,y-13*k-8)
      ctx.fillRect(x-width/2,y-13*k-4,width*(b.left?1-b.left/b.total:b.hp/b.max),2)
    }
    if(state.plan&&state.pointer){
      const {x,y}=state.pointer
      const bombing=air.includes(state.plan)
      const valid=bombing||game.builder(state.plan,ground(x,y))
      circle(x,y,k*(bombing?48:15),bombing?gold:valid?'#9ef2ac':red)
      circle(x,y,k*(bombing?48:15),valid?'#90d7a324':'#fa4f3d40',true)
      ctx.font='bold 13px Arial';ctx.textAlign='center'
      ctx.fillStyle='#151912ea';ctx.fillRect(x-66,y+24,132,24)
      ctx.fillStyle=gold;ctx.fillText(orders[state.plan][0],x,y+40)
    }
    for(const e of game.effects)drawFX(e)
    for(const u of game.units)if(u.visible&&u.hp>0)unit(u)
    for(const casualty of game.wounded)wounded(casualty)
    if(state.drag&&state.pointer){
      const {x,y}=state.drag,dx=state.pointer.x-x,dy=state.pointer.y-y
      ctx.fillStyle='#93e9ed20';ctx.strokeStyle=aqua;ctx.fillRect(x,y,dx,dy);ctx.strokeRect(x,y,dx,dy)
    }
    if(state.attack&&state.pointer){
      const {x,y}=state.pointer
      reticle(x,y,14,state.hover?red:gold)
      ctx.fillStyle='#191912ed';ctx.fillRect(x-76,y+23,152,23)
      ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.fillStyle=state.hover?red:gold
      ctx.fillText(state.hover?'Concentrar fuego':'Avanzar y atacar',x,y+39)
    }
    if(state.art&&state.pointer){
      const {x,y}=state.pointer;circle(x,y,k*58,red);circle(x,y,k*58,'#ff745a24',true)
    }
    mini()
  }
  return Object.assign(state,{renderer,scene,light,landscape,draw,adjust,project,ground,shift,scale:()=>k})
}
