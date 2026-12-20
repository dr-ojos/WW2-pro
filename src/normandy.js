import {floodplain} from './floodplain.js'
import {heightGrid,landforms,roadDamage} from './landforms.js'
import {linkRoads} from './road-junctions.js'
// The three crossings are fixed. Shape the approaches independently, with a
// level run onto each deck. Coordinates in each profile are x and lateral offset.
const profiles=[
  [[-1800,182],[-1570,98],[-1460,-48],[-1290,-66],[-1180,0],[-960,31],[-680,204],[-520,171],[-340,64],[-186,29],[248,-54],[385,-79],[640,-8],[738,-36],[980,-185],[1190,-133],[1410,15],[1800,65]],
  [[-1800,-195],[-1490,-102],[-1140,88],[-932,110],[-765,27],[-542,-43],[-435,-26],[-382,-4],[-323,9],[-227,-6],[-92,0],[265,10],[481,96],[629,99],[810,33],[1100,9],[1294,-86],[1550,-75],[1800,-155]],
  [[-1800,-99],[-1490,-190],[-1340,-128],[-1160,-104],[-900,0],[-741,103],[-587,78],[-379,-38],[-251,-8],[92,12],[297,-96],[480,-121],[673,-198],[891,-146],[1035,23],[1280,103],[1520,91],[1800,213]]
]
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
function profile(knots,x){
  let j=1
  while(j<knots.length-1&&knots[j][0]<x)j++
  const [a,u]=knots[j-1],[b,v]=knots[j],t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  const [l,p]=knots[j-2]||knots[j-1],[r,q]=knots[j+1]||knots[j]
  return u+(v-u)*smooth(t)+(b-a)*t*(1-t)*((1-t)*(v-p)/(b-l)-t*(q-u)/(r-a))
}
export function bendNormandy(x,site){
  return profile(profiles[1+site.z/800],x)*smooth((Math.abs(x-site.bridge)-107)/115)
}

// Index only nearby segments. The same widths drive planting, digging, the
// cut into the hillside and the road surface, including at forks.
function network(){
  const roads=[],bins=new Map()
  const key=(x,z)=>Math.floor(x/60)+128*Math.floor(z/60)
  function add(kind,points,width={gravel:21,earth:16,cart:10,lane:13,drive:6}[kind]){
    roads.push({kind,points,width})
    for(let j=1;j<points.length;j++){
      const [x,z]=points[j-1],[a,b]=points[j],dx=a-x,dz=b-z
      const len=dx*dx+dz*dz
      if(!len)continue
      const segment={x,z,dx,dz,len,width,drive:kind==='drive'}
      for(let i=Math.floor((Math.min(x,a)-38)/60);i<=Math.floor((Math.max(x,a)+38)/60);i++){
        for(let k=Math.floor((Math.min(z,b)-38)/60);k<=Math.floor((Math.max(z,b)+38)/60);k++){
          const id=i+128*k
          if(!bins.has(id))bins.set(id,[])
          bins.get(id).push(segment)
        }
      }
    }
  }
  function edge(x,z,includeDrives=true){
    let nearest=28
    const nearby=bins.get(key(x,z))
    if(nearby)for(const s of nearby){
      if(!includeDrives&&s.drive)continue
      const u=x-s.x,v=z-s.z,t=Math.max(0,Math.min(1,(u*s.dx+v*s.dz)/s.len))
      nearest=Math.min(nearest,Math.sqrt((u-s.dx*t)**2+(v-s.dz*t)**2)-s.width/2)
    }
    return nearest
  }
  return {roads,add,edge}
}

function roads(sites,net){
  const at=(i,x)=>[x,sites[i].z+bendNormandy(x,sites[i])]
  for(const [i,kind] of ['earth','gravel','lane'].entries()){
    net.add(kind,Array.from({length:301},(_,j)=>at(i,j*12-1800)))
  }
  // Cut corners with quadratic curves but retain the exact junctions.
  function lane(kind,...knots){
    const points=[knots[0]]
    for(let j=1;j<knots.length-1;j++){
      const p=knots[j]
      for(let k=0;k<=14;k++){
        const t=k/14
        points.push(p.map((v,i)=>v+.42*((1-t)**2*(knots[j-1][i]-v)+t*t*(knots[j+1][i]-v))))
      }
    }
    points.push(knots.at(-1))
    net.add(kind,points)
  }
  lane('lane',[-1465,-1200],[-1350,-940],at(0,-1320))
  lane('earth',at(0,-1060),[-1072,-535],[-1240,-278],[-1150,-36],at(1,-1070))
  lane('cart',[-1800,-550],[-1530,-534],[-1360,-350],[-1201,-325])
  lane('lane',at(1,-1370),[-1380,182],[-1224,338],[-1200,604],at(2,-1140))
  lane('cart',at(2,-1580),[-1460,830],[-1530,1200])
  lane('earth',[-590,-1200],[-692,-958],[-660,-751],at(0,-590))
  lane('lane',at(0,-485),[-462,-418],[-580,-250],[-565,-139],at(1,-474))
  lane('cart',at(1,-413),[-442,64],[-431,159],[-633,390],[-606,639],at(2,-700))
  lane('cart',[-1214,450],[-969,387],[-728,439],[-617,421])
  lane('lane',at(2,-525),[-512,997],[-256,1200])
  lane('lane',[1150,-1200],[916,-984],at(0,859))
  lane('cart',at(0,460),[330,-591],[406,-339],at(1,593))
  lane('earth',at(0,1286),[1200,-516],[994,-285],at(1,1100))
  lane('lane',[1800,-556],[1505,-494],[1340,-252],at(1,1310))
  lane('cart',at(1,435),[510,284],[394,479],at(2,265))
  lane('earth',at(1,1380),[1450,212],[1175,430],[1006,653],at(2,1050))
  lane('lane',at(2,830),[755,887],[476,1200])
  lane('cart',at(2,1450),[1568,1093],[1760,1200])
}

function hamlets(sites,net,houses,r){
  // Scattered farms between larger hamlets, with open approaches to the river.
  const clusters=[
    [[-1490,4],[-1030,8],[-550,6],[412,4],[781,2],[1270,9]],
    [[-1370,3],[-1090,6],[-695,2],[508,9],[1120,6],[1500,2]],
    [[-1340,5],[-710,4],[308,3],[842,8],[1375,4]]
  ]
  function home(i,x,z,w,h){
    houses.push({x,z,w,h})
    const dest=sites[i].z+bendNormandy(x,sites[i])
    const dx=14+r()*16
    net.add('drive',[[x,z],[x+dx,(z+dest)*.5],[x+dx,sites[i].z+bendNormandy(x+dx,sites[i])]])
  }
  for(const [x,z,w,h] of [[-546,48,37,20],[-382,-69,33,17],[-390,89,36,22],[-314,74,28,20],[-249,94,31,18]]){
    home(1,x,z,w,h)
  }
  for(const [i,list] of clusters.entries())for(const [center,count] of list){
    let left=count
    for(let j=0;j<count*14&&left;j++){
      const x=center+(r()-.5)*(92+count*38),side=r()<.5?-1:1
      const z=sites[i].z+bendNormandy(x,sites[i])+side*(44+r()**1.6*86)
      if(net.edge(x,z)<28||Math.abs(x-sites[i].bridge)<250||Math.abs(z)>1150||
         Math.abs(x-[-1180,-320,-900][i]+30)<88&&Math.abs(z-sites[i].z)<75||
         houses.some(b=>Math.abs(b.x-x)<54&&Math.abs(b.z-z)<62))continue
      home(i,x,z,23+r()*16,16+r()*8)
      left--
    }
  }
}

// Split a warped patchwork into pastures, strips of arable land and orchards.
// Adjacent plots share vertices so the banks meet without overlapping fields.
function countryside(r){
  const fields=[],hedges=[]
  const rows=Array.from({length:16},(_,j)=>Array.from({length:18},(_,i)=>[
    i*242-2050+r()*122+64*Math.sin(j*.89+i*.42),j*185-1420+r()*84+44*Math.sin(i*.72-j*.58)
  ]))
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
  function bank(a,b){
    if(r()<.25)return
    const gate=r()*.68+.16
    hedges.push({a,b,gate})
  }
  function plot(a,b,c,d){
    const v=r()
    const crop=v<.13?'orchard':v<.35?'grain':v<.49?'soil':v<.69?'hay':'meadow'
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0])+(r()<.4?Math.PI/2:0)
    fields.push({corners:[a,b,c,d],center:mix(mix(a,c,.5),mix(b,d,.5),.5),crop,angle})
  }
  for(let j=1;j<rows.length;j++)for(let i=1;i<rows[j].length;i++){
    const a=rows[j-1][i-1],b=rows[j-1][i],c=rows[j][i],d=rows[j][i-1]
    bank(a,b);bank(a,d)
    if(r()<.43){
      const m=mix(a,b,.32+r()*.36),n=mix(d,c,.32+r()*.36)
      plot(a,m,n,d);plot(m,b,c,n);bank(m,n)
    }else plot(a,b,c,d)
  }
  return {fields,hedges}
}

export function normandy(sites,houses,river,random,W,H){
  const layout=network()
  roads(sites,layout)
  hamlets(sites,layout,houses,random(618))
  const {paths,turns}=linkRoads(layout.roads)
  const net=network()
  for(const {kind,points,width} of [...paths,...turns])net.add(kind,points,width)
  const land=countryside(random(194406))
  const {step,nx,nz,level,around,foundations,grade,altitude}=heightGrid(W,H)
  const plain=floodplain(river,H)
  const shape=landforms(random(194407),'normandia')
  const damage=roadDamage(random(8041))
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=i*step-W/2,z=j*step-H/2,bank=Math.abs(x-river(z))
    const edge=net.edge(x,z,false)
    level[j*nx+i]=smooth((bank-80)/136)*Math.max(0,shape(x,z,edge)+damage(x,z,edge))
    if(bank<120)level[j*nx+i]+=plain.relief(x-river(z),z)
  }
  // Lift earthen fences, leaving gateways and road cuts clear.
  const banks=new Float32Array(level.length)
  for(const {a,b,gate} of land.hedges){
    const length=Math.hypot(a[0]-b[0],a[1]-b[1])
    for(let t=0;t<1;t+=3/length){
      const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
      if(Math.abs(t-gate)*length<11||net.edge(x,z)<10||Math.abs(x-river(z))<100)continue
      around(x,z,10,(k,u,v)=>{banks[k]=Math.max(banks[k],2.65*smooth(1-(u*u+v*v)/100))})
    }
  }
  for(let k=0;k<level.length;k++)level[k]+=banks[k]
  foundations(houses)
  // Fade the finished relief, including hedge banks, into level bridge abutments.
  for(const site of sites)around(site.bridge,site.z,162,(k,u,v)=>{
    level[k]*=smooth(Math.max(Math.abs(u)-104,Math.abs(v)-34)/50)
  })
  grade()
  return {...land,plain,roads:paths,turns,edge:net.edge,altitude}
}
