import {vehicles} from './operations.js'
import {clamp} from './world.js'
import {badgeHeight} from './scale.js'

// World-space helmet anchors, updated by the same pose that draws each man.
export const helmets=new WeakMap()
const colors=['#71ef98','#ffca61','#70cfff']
const names=['HP','MUN','FUEL']
const panel='#0e1919ec'

export function meters(ctx,layout,selected,w,h){
  const {k,project}=layout
  const items=[]
  ctx.save()
  ctx.font='bold 10px Arial'
  function add(u,p,x,bottom){
    const tank=u.tank,detail=k>=(tank?4:11)
    const row=detail?12:k>=4?5:3
    const title=tank&&k>1.85?((u.observe?'O · ':'')+(!u.fuel?'SIN COMBUSTIBLE':!u.ammo?'SIN MUNICIÓN':vehicles[u.kind][0])):''
    const header=title?14:0
    const width=detail?(tank?94:58):Math.round(clamp(k*(tank?9:3.7),tank?19:8,tank?36:32))
    const height=row*(tank?3:2)+2+header
    if(x<-width/2||x>w+width/2||bottom<0||bottom>h+height)return
    items.push({u,p,x:Math.round(x),bottom:Math.round(bottom),width,height,row,detail,title,header})
  }
  for(const u of selected){
    if(!u.hp||u.team||!u.visible||u.carrier)continue
    if(u.tank){
      if(!u.capacity)continue
      const {x,y}=project(u)
      add(u,u,x,y-k*badgeHeight(u)-3)
    }else for(const p of u.men){
      const head=helmets.get(p)
      if(!p.hp||!head)continue
      const {x,y}=project(head,head.y)
      add(u,p,x,y-3-k*.22)
    }
  }
  ctx.textBaseline='middle'
  const placed=[]
  // Start with the lowest soldier. Lift only labels that would overlap,
  // keeping a thin link to the helmet when men crowd a doorway.
  for(const item of items.sort((a,b)=>b.bottom-a.bottom)){
    const {p,x,bottom,width,height,row,detail}=item
    let y=bottom
    for(const box of placed){
      if(Math.abs(x-box.x)<(width+box.width)/2+2&&y>box.top-2&&y-height<box.y+2)y=box.top-2
    }
    if(y<bottom){
      ctx.strokeStyle='#d1eddab0';ctx.lineWidth=1
      ctx.beginPath();ctx.moveTo(x+.5,y);ctx.lineTo(x+.5,bottom);ctx.stroke()
    }
    item.y=y;item.top=y-height
    placed.push(item)
    placed.sort((a,b)=>b.y-a.y)
  }
  for(const {u,p,x,top,width,height,row,detail,title,header} of placed){
    const left=x-Math.floor(width/2)
    ctx.fillStyle=panel
    ctx.fillRect(left,top+header,width,height-header)
    if(title){
      const span=Math.max(width,Math.ceil(ctx.measureText(title).width)+10)
      ctx.fillRect(x-Math.floor(span/2),top,span,header)
      ctx.textAlign='center';ctx.fillStyle=u.observe?'#ffca61':'#f4f6e9'
      ctx.fillText(title,x,top+8)
    }
    function bar(i,value,capacity){
      const ratio=clamp(value/capacity,0,1)
      const tint=ratio<=.2?'#ff715b':colors[i]
      const mid=top+header+1+i*row+Math.floor(row/2)
      const start=left+(detail?u.tank?32:14:1)
      const length=width-(detail?u.tank?65:33:2)
      const size=detail?4:row-1
      const y=mid-Math.floor(size/2)
      ctx.fillStyle=value?'#3a4846':'#8c3832'
      ctx.fillRect(start,y,length,size)
      ctx.fillStyle=tint
      ctx.fillRect(start,y,Math.round(length*ratio),size)
      if(!detail)return
      ctx.textAlign='left'
      if(u.tank)ctx.fillText(names[i],left+4,mid+1)
      else if(i===0){
        ctx.fillRect(left+3,mid-1,8,2);ctx.fillRect(left+6,mid-4,2,8)
      }else{
        ctx.fillRect(left+5,mid-3,4,6);ctx.fillRect(left+6,mid-4,2,1);ctx.fillRect(left+4,mid+4,6,1)
      }
      ctx.textAlign='right'
      ctx.fillStyle=ratio<=.2?tint:'#f4f6e9'
      ctx.fillText(Math.ceil(value)+(i===2?'%':''),left+width-4,mid+1)
    }
    bar(0,p.hp,p.max)
    bar(1,p.ammo,p.capacity)
    if(u.tank)bar(2,u.fuel,100)
  }
  ctx.restore()
  return placed
}
