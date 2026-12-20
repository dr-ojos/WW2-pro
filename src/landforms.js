import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

// Broad hollows and heaps of displaced soil go into the shared height grid.
// Cut before grading so tracks, suspension and the picking ray agree.
export function roadDamage(random){
  const soil=new SimplexNoise({random})
  return (x,z,edge)=>{
    if(edge>=3)return 0
    const hollow=ease(.41+.88*soil.noise(x/23,z/23)+.36*soil.noise(x/11,z/11))
    const heap=.28*soil.noise(x/9,z/9)
    return ease((3-edge)/5)*(.21+heap-.91*hollow)
  }
}

// Distort the drainage lines on two scales. A single broad regional mask
// lets outcrops and gullies die out into stretches of open, quiet ground.
export function landforms(random,region){
  const source=new SimplexNoise({random})
  const n=(x,z)=>source.noise(x,z)
  const sand=region==='africa',pasture=region==='normandia'
  return (x,z,roadDistance)=>{
    const u=x+42*n(x/380,z/380)+8*n(x/88,11+z/88)
    const v=z+38*n(6+x/351,z/351)+9*n(17+x/92,z/92)
    const rough=ease(.55+.87*n(x/470-7,z/470+5))
    const mass=n(u/532+14,v/420)
    const fold=n((u+.37*v)/230,(v-.37*u)/171+8)
    const spur=n(u/99-9,v/108)
    const grain=n(x/46+19,z/46)+.42*n(x/21,z/21)
    const channel=Math.abs(n(u/287+13,v/248-4)+.19*spur)
    const gully=(1-ease(channel/(.095+.17*rough)))*(.55+.45*rough)
    const shoulder=ease((roadDistance+2)/(17+6*fold))
    if(pasture){
      const valley=ease((Math.abs(x)-98)/652)
      const upland=valley*(24+15*mass+6*n(x/810,z/810+2))
      const rise=(4.2+3.4*rough)*fold+rough*(2.6*spur+1.08*grain-5.7*gully)
      const cut=(2.5+2.1*mass+.9*spur)*(1-shoulder)
      const y=upland+6+rise*(.41+.59*shoulder)-cut
      return y<3?3*Math.exp((y-3)/3):y>36?36+12*Math.tanh((y-36)/12):y
    }
    // Leave the road corridor low, but vary the outline of its valley.
    const inland=ease((roadDistance-36+42*mass+19*fold)/(112+28*spur))
    const plain=2.3+2.2*mass+1.5*fold+shoulder*(.64*spur+.29*grain)
    const rock=mass+.48*fold+.16*spur
    if(sand){
      // A broken escarpment above dry washes. Wind-blown sand banks up
      // against its foot, with a long windward face and a short lee face.
      const shelf=ease((rock+.12)/.39)
      const wind=n((u+.23*v)/265,(v-.23*u)/83+27)
      const drift=ease((wind+.5)/1.12)*(1-shelf)*(.75-.55*rough)
      return plain+inland*(3+14*shelf+10*drift+rough*(3.7*spur+1.53*grain-9*gully))
    }
    const ridge=ease(.48+.86*rock)
    return plain+inland*(3+13*ridge+4*fold+rough*(3.6*spur+1.2*grain-7*gully))
  }
}

// Same six-unit cells, diagonal and barycentric weights as the render mesh.
// Bake once so tracks, boots and mouse picking sample precisely the same land.
export function heightGrid(W,H){
  const step=6,nx=W/step+1,nz=H/step+1,level=new Float32Array(nx*nz)
  const index=(x,z)=>Math.round((x+W/2)/step)+nx*Math.round((z+H/2)/step)
  function around(x,z,r,visit){
    for(let i=Math.ceil((x-r)/step)*step;i<=x+r;i+=step)for(let j=Math.ceil((z-r)/step)*step;j<=z+r;j+=step){
      if(Math.abs(i)<=W/2&&Math.abs(j)<=H/2)visit(index(i,j),i-x,j-z)
    }
  }
  function foundations(houses){
    for(const {x,z,w,h} of houses){
      const base=level[index(x,z)]
      around(x,z,Math.max(w,h)/2+29,(k,u,v)=>{
        const weight=ease((Math.max(Math.abs(u)-w/2,Math.abs(v)-h/2)-6)/14)
        level[k]=base+(level[k]-base)*weight
      })
    }
  }
  // The camera sits southwest of the map. Limit rises to the west and south
  // so even their combined projection stays below tan(tilt). The opposite
  // faces can break more steeply and cast real shadows into the cuts.
  function grade(){
    const rise=step*.5,face=step*.89
    for(let k=0;k<level.length;k++){
      if(k%nx)level[k]=Math.min(level[k],level[k-1]+face)
      if(k>=nx)level[k]=Math.min(level[k],level[k-nx]+rise)
    }
    for(let k=level.length-1;k>=0;k--){
      if(k%nx<nx-1)level[k]=Math.min(level[k],level[k+1]+rise)
      if(k+nx<level.length)level[k]=Math.min(level[k],level[k+nx]+face)
    }
  }
  function altitude(x,z){
    const u=Math.max(0,Math.min(nx-1,(x+W/2)/step)),v=Math.max(0,Math.min(nz-1,(z+H/2)/step))
    const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),k=i+j*nx
    const a=u-i,b=v-j
    return a+b<=1
      ? level[k]*(1-a-b)+level[k+1]*a+level[k+nx]*b
      : level[k+nx+1]*(a+b-1)+level[k+1]*(1-b)+level[k+nx]*(1-a)
  }
  return {step,nx,nz,level,around,foundations,grade,altitude}
}
