// Distances along a road let a turning wheel follow either arm of a fork
// without depending on the sampling density of the centre line.
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
function measure(road){
  const {points}=road,at=[0]
  for(let i=1;i<points.length;i++)at.push(at[i-1]+length(points[i-1],points[i]))
  road.at=at
  road.length=at.at(-1)
  return road
}
function sample({at,points,length},s){
  if(s<=0)return points[0]
  if(s>=length)return points.at(-1)
  const i=at.findIndex(a=>a>=s)
  return mix(points[i-1],points[i],(s-at[i-1])/(at[i]-at[i-1]))
}
function join(p,others){
  let best=3,hit
  for(const road of others){
    const {points,at}=road
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1]
      const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)))
      const center=mix(a,b,t),d=length(center,p)
      if(d>=best)continue
      best=d;hit={road,center,s:at[i-1]+(at[i]-at[i-1])*t}
    }
  }
  return hit
}

export function linkRoads(roads){
  const paths=roads.map(road=>measure({...road,points:road.points.slice(),ends:[0,0]}))
  const turns=[]
  for(let j=0;j<paths.length;j++){
    const branch=paths[j],drive=branch.kind==='drive'
    // A farm track bows gently from its yard instead of taking a sharp
    // corner halfway across the plot.
    if(drive){
      const [a,b,c]=branch.points
      branch.points=Array.from({length:15},(_,i)=>{
        const t=i/14
        return mix(mix(a,b,t),mix(b,c,t),t)
      })
      measure(branch)
    }
    for(const end of [0,1]){
      if(drive&&!end)continue
      const k=end?branch.points.length-1:0
      const hit=join(branch.points[k],paths.slice(0,j))
      if(!hit)continue
      const {road,center,s}=hit
      branch.points[k]=center
      measure(branch)
      const reach=Math.min(branch.length*.43,(branch.width+road.width)*(drive?.82:1.28))
      branch.ends[end]=reach
      const a=sample(branch,end?branch.length-reach:reach)
      for(const dir of [-1,1]){
        const b=sample(road,s+dir*reach)
        if(length(center,b)<reach*.65)continue
        // Don't squeeze a hairpin into the narrow tip of a very acute fork.
        const cosine=((a[0]-center[0])*(b[0]-center[0])+(a[1]-center[1])*(b[1]-center[1]))/(length(a,center)*length(b,center))
        if(cosine>.66)continue
        const points=Array.from({length:15},(_,i)=>{
          const t=i/14
          return mix(mix(a,center,t),mix(center,b,t),t)
        })
        turns.push(measure({points,kind:branch.kind,width:branch.width*.84,from:branch,to:road,center}))
      }
    }
  }
  return {paths,turns}
}
