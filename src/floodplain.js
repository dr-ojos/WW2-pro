// Sample both banks independently. The inside of a bend accumulates a low
// tongue of silt while the opposite, scoured bank rises more abruptly.
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
function noise(z,seed){
  const hash=i=>{
    const x=Math.sin(i*127.1+seed*31.7)*43758.5453
    return 2*(x-Math.floor(x))-1
  }
  const i=Math.floor(z),a=hash(i)
  return a+(hash(i+1)-a)*ease(z-i)
}

export function floodplain(river,H){
  // A one-unit lookup table keeps water, shell impacts and floating debris
  // on the same irregular shoreline without evaluating noise every frame.
  function sample(z,side){
    const seed=side===1?11:87
    const deposit=side*(river(z-58)+river(z+58)-2*river(z))/34
    const north=ease((-z-270)/420),south=ease((z-185)/460)
    const bars=noise(z/83,seed),notch=noise(z/27,seed+1)
    const marsh=ease(.29+.49*south+.34*bars+.28*deposit+.24*noise(z/48,seed+2)-.2*north)
    const rock=ease(.25+.48*north-.23*south-.33*deposit+.44*noise(z/64,seed+3)-.18*marsh)
    const copse=ease(.33+.36*(1-north-south)+.5*noise(z/82,seed+4)-.27*marsh)
    const bar=ease(.3+.55*bars+.36*deposit+.22*notch+.2*south)
    const slope=(river(z+2)-river(z-2))*.25
    const shift=5*notch+2.75*noise(z/11,seed+5)+1.45*noise(z/5,seed+6)+.73*noise(z/2,seed+7)
    const width=Math.max(28,Math.min(54,45+5*slope*slope+3*rock-13*bar-4*marsh+shift))
    return {width,rock,marsh,copse,bar}
  }
  const banks=[-1,1].map(side=>Array.from({length:H+1},(_,i)=>sample(i-H/2,side)))
  function bank(z,side){
    return banks[side>0?1:0][Math.max(0,Math.min(H,Math.round(z+H/2)))]
  }
  function width(z,side){
    const i=Math.floor(z),a=bank(i,side).width
    return a+(bank(i+1,side).width-a)*(z-i)
  }
  function relief(dx,z){
    const {width,rock,marsh,copse}=bank(z,dx)
    const d=Math.abs(dx)-width
    const rim=ease((d-12)/(11+14*marsh))*ease((64-d)/36)
    return rim*Math.max(0,.65+4.6*rock+2.1*copse+.73*noise(z/17,9))*(1-.76*marsh)
  }
  return {bank,width,relief}
}
