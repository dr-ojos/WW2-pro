import {segments,streets,gap,plaza,nearRails,wallDistance,shore} from './stalingrad-map.js'

// Static remains of previous fighting, independent of live combat units.
// The same oriented footprints drive navigation, scorch marks and geometry.
export function ruinSites(houses,r){
  const lanes=streets.flatMap(s=>segments(s.points).map(l=>({...l,r:s.width/2})))
  const sites=[]
  function add(l,u,side,kind,turn){
    const vehicle=kind!=='tip',v=side*(l.r+(vehicle?3.8:5.7))
    const x=l.x+u*l.dx-v*l.dz,z=l.z+u*l.dz+v*l.dx
    if(nearRails(x,z,19)||plaza(x,z)||x>shore(z)-57||Math.abs(z)>1160||x< -1760)return
    if(lanes.some(m=>l!==m&&gap(x,z,m)<18)||sites.some(p=>(x-p.x)**2+(z-p.z)**2<47**2))return
    if([-1180,-320,-900].some((start,i)=>Math.abs(x-start+21)<62&&Math.abs(z-(i-1)*800)<58))return
    if(l.r>=14){
      // Stay between the lights and the overhead wire supports.
      const pitch=l.length/Math.ceil(l.length/5)
      if(Math.abs((u/pitch+.5)%16-8)<2.45)return
      if(side<0&&Math.abs(l.dx)>.87&&Math.abs((u-4.5)%67-33.5)<12)return
    }
    const angle=l.angle+turn,c=Math.cos(angle),s=Math.sin(angle)
    const w=kind==='lorry'?17:kind==='tank'?16:kind==='car'?12:19
    const h=kind==='tank'?8:vehicle?6:9
    if(houses.some(b=>Math.abs(x-b.x)<95&&Math.abs(z-b.z)<95&&wallDistance(b,x,z)<(vehicle?14:11)))return
    sites.push({x,z,w,h,c,s,angle,kind,seed:Math.floor(r()*1e7)})
  }
  add(lanes[0],1534,1,'lorry',.28)
  add(lanes[0],1372,1,'tank',Math.PI-.18)
  add(lanes[0],1591,-1,'tip',.05)
  add(lanes[0],1662,1,'car',-.22)
  for(const l of lanes){
    for(let u=32+r()*44;u<l.length-25;u+=31+r()*39){
      const n=r(),side=r()<.5?1:-1
      const kind=l.r<9||n<.46?'tip':n<.68?'tank':n<.85?'lorry':'car'
      add(l,u,side,kind,(r()-.5)*.7+(r()<.5?Math.PI:0))
    }
  }
  return sites
}
