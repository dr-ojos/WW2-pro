import {destruction} from './destruction.js'
import * as T from 'three'
import {canvas,terrain} from './terrain.js'
import {model} from './models.js'
import {W,H,altitude,river,road,sites,forest,houses,clamp,cover} from './world.js'
const $=s=>document.getElementById(s)
const aqua='#86ebed',red='#ff846d',gold='#ffcd72'
const angle=.9,sin=Math.sin(angle)
export function view(game){
  const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,6000)
  scene.background=new T.Color(0x343c34)
  const sun=new T.DirectionalLight(0xffebc4,2.45)
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00024;sun.shadow.normalBias=.21
  Object.assign(sun.shadow.camera,{near:1,far:4000})
  scene.add(new T.HemisphereLight(0xfff5eb,0xb1b5bb,1.54),sun,sun.target)
  const landscape=terrain(scene),effects=destruction(scene,landscape)
  const center={x:-322,z:0},shapes=[],ctx=$('overlay').getContext('2d'),map=$('map').getContext('2d')
  const bg=canvas(540,360)
  bg.scale(.15,.15);bg.translate(1800,1200)
  bg.fillStyle='#77744f';bg.fillRect(-1800,-1200,W,H)
  for(const f of forest){bg.fillStyle='#394c34';bg.beginPath();bg.arc(f.x,f.z,f.r,0,6.29);bg.fill()}
  bg.fillStyle='#54828a'
  for(let z=-1200;z<=1200;z+=4){
    bg.fillRect(river(z)-50,z,100,7)
    for(const a of [-1090,-450,540,1230]){
      bg.fillStyle='#b49e75';bg.fillRect(a+58*Math.sin(z*.006)-9,z,18,7)
    }
    bg.fillStyle='#54828a'
  }
  bg.fillStyle='#b49e75'
  for(const s of sites)bg.fillRect(-1800,s.z-9,W,18)
  bg.fillStyle='#4c3a30'
  for(const b of houses)bg.fillRect(b.x,b.z,b.w,b.h)
  const state={center,span:470,drag:null,pointer:null,art:false,selected:new Set()}
  let w,h,k,depth
  function resize(){
    w=innerWidth;h=innerHeight
    const ratio=Math.min(2,devicePixelRatio)
    renderer.setPixelRatio(ratio);renderer.setSize(w,h)
    ctx.canvas.width=w*ratio;ctx.canvas.height=h*ratio;ctx.scale(ratio,ratio)
    adjust()
  }
  function adjust(){
    state.span=clamp(state.span,66,Math.min(2400,H*sin*w/h))
    k=w/state.span;depth=h/k/sin
    center.x=clamp(center.x,-1800+state.span/2,1800-state.span/2)
    center.z=clamp(center.z,-1200+depth/2,1200-depth/2)
  }
  resize();window.addEventListener('resize',resize)
  const project=p=>({x:w/2+(p.x-center.x)*k,y:h/2+((p.z-center.z)*sin-altitude(p.x,p.z)*Math.cos(angle))*k})
  const ground=(x,y)=>{const px=center.x+(x-w/2)/k,pz=center.z+(y-h/2)/k/sin;let z=pz;for(let i=0;i<6;i++)z=pz+altitude(px,z)/Math.tan(angle);return {x:px,z}}
  function circle(x,y,r,color,fill=false){
    ctx.beginPath();ctx.ellipse(x,y,r,r*sin,0,0,6.29)
    if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.stroke()}
  }
  function mini(){
    map.drawImage(bg.canvas,0,0)
    for(const u of game.units)if(u.hp&&u.visible){
      map.fillStyle=u.team?red:aqua
      map.fillRect(267+u.x*.15,177+u.z*.15,7,7)
    }
    for(const b of game.bases){
      map.fillStyle=b.owned?aqua:gold;map.strokeStyle='#161a19';map.lineWidth=2
      map.beginPath();map.arc(270+b.x*.15,180+b.z*.15,9,0,6.29);map.fill();map.stroke()
    }
    map.lineWidth=3;map.strokeStyle='#fffbe6'
    map.strokeRect(270+(center.x-state.span/2)*.15,180+(center.z-depth/2)*.15,state.span*.15,depth*.15)
  }
  function objective(b){
    const {x,y}=project(b),c=b.owned?aqua:gold
    circle(x,y,k*72,c+'16',true)
    ctx.setLineDash([8,6]);circle(x,y,k*72,c);ctx.setLineDash([])
    ctx.fillStyle=c;ctx.fillRect(x,y-16*k,9*k,5*k)
    const top=y-16*k-31
    ctx.fillStyle='#152023ed';ctx.fillRect(x-64,top,128,24)
    ctx.fillStyle=c;ctx.font='bold 11px Arial';ctx.textAlign='center'
    ctx.fillText(b.contested?'EN DISPUTA':'PUENTE '+b.name.toUpperCase(),x,top+16)
    ctx.fillStyle=aqua;ctx.fillRect(x-64,top+24,128*b.progress,3)
  }
  function unit(u){
    let {x,y}=project(u)
    if(x<-120||x>w+120||y<-120||y>h+120)return
    const selected=state.selected.has(u),color=u.team?red:aqua
    if(selected){
      ctx.lineWidth=1.6;circle(x,y,k*15,aqua+'cf')
      if(u.path.length){
        ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(x,y);ctx.strokeStyle=aqua+'b5'
        let next
        for(const p of u.path){next=project(p);ctx.lineTo(next.x,next.y)}
        ctx.stroke();ctx.setLineDash([]);circle(next.x,next.y,6,aqua)
      }
    }
    if(k<1){circle(x,y,5,color,true);return}
    y-=k*13+18
    ctx.fillStyle=selected?'#133336ee':'#151b1ee6'
    ctx.fillRect(x-16,y-2,32,19)
    ctx.strokeStyle=color;ctx.lineWidth=1.3
    ctx.strokeRect(x-10,y+1,20,11)
    ctx.beginPath()
    if(u.tank)ctx.ellipse(x,y+6.5,7.8,4,0,0,6.3)
    else{ctx.moveTo(x-10,y+1);ctx.lineTo(x+10,y+12);ctx.moveTo(x+10,y+1);ctx.lineTo(x-10,y+12)}
    ctx.stroke()
    ctx.fillStyle='#131916';ctx.fillRect(x-16,y+17,32,4)
    ctx.fillStyle=u.hp/u.max<.32?red:color;ctx.fillRect(x-15,y+17,30*u.hp/u.max,3)
    if(!u.tank&&cover(u)){ctx.fillStyle='#bed784';ctx.fillRect(x+17,y,4,12)}
  }
  function drawFX(e){
    const {x,y}=project(e)
    if(e.type==='art'){circle(x,y,k*58,red);return}
    if(e.type==='shot'){
      const dest=project({x:e.tx,z:e.tz})
      ctx.lineWidth=e.tank?2:1
      ctx.strokeStyle='#ffe191';ctx.beginPath();ctx.moveTo(x,y-4*k);ctx.lineTo(dest.x,dest.y-3*k);ctx.stroke()
      circle(x,y-4*k,(e.tank?4:1.5)*k,'#fff9b9',true)
      return
    }
  }
  function draw(){
    adjust()
    const {x,z}=center,a=state.span/2,b=depth*sin/2
    Object.assign(cam,{left:-a,right:a,top:b,bottom:-b});cam.updateProjectionMatrix()
    cam.position.set(x,2200*sin,z+2200*Math.cos(angle));cam.lookAt(x,0,z)
    sun.position.set(x-680,1060,z-570);sun.target.position.set(x,0,z)
    const l=Math.max(a,depth/2)*1.38+30
    Object.assign(sun.shadow.camera,{left:-l,right:l,top:l,bottom:-l})
    sun.shadow.camera.updateProjectionMatrix()
    landscape.clock.value=game.time
    effects(game,center,state.span,depth)
    landscape.grove.update(game.time,center,state.span,depth,k)
    landscape.village.update(game.time)
    for(const u of game.units){
      if(!shapes[u.id])shapes[u.id]=model(scene,u)
      shapes[u.id](game.time,k)
    }
    renderer.render(scene,cam)
    ctx.clearRect(0,0,w,h)
    ctx.lineWidth=1.6
    for(const b of game.bases)objective(b)
    for(const e of game.effects)drawFX(e)
    for(const u of game.units)if(u.visible&&u.hp>0)unit(u)
    if(state.drag&&state.pointer){
      const {x,y}=state.drag,dx=state.pointer.x-x,dy=state.pointer.y-y
      ctx.fillStyle='#93e9ed20';ctx.strokeStyle=aqua;ctx.fillRect(x,y,dx,dy);ctx.strokeRect(x,y,dx,dy)
    }
    if(state.art&&state.pointer){
      const {x,y}=state.pointer;circle(x,y,k*58,red);circle(x,y,k*58,'#ff745a24',true)
    }
    mini()
  }
  return Object.assign(state,{renderer,scene,sun,landscape,draw,adjust,project,ground,scale:()=>k})
}
