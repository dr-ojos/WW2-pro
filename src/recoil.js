// Stroke in model metres and relative impulse, tuned for the game camera.
const guns={
  sherman:[.35,1],churchill:[.34,.86],cromwell:[.34,1.03],
  panzer:[.39,1.06],panther:[.42,1.08],tiger:[.46,1.13],
  stug:[.36,.96],t34:[.41,1.11],is2:[.56,1.38],
  pak:[.84,1.09],zis3:[.79,.99],m2a1:[1.02,1.36],qf25:[.91,1.18]
}

// Quick run back, arrest at the buffer, then a slower controlled run out.
// Use absolute age so smoke and geometry agree even across skipped frames.
export function recoilDistance(kind,age){
  const [stroke,power]=guns[kind]
  const stop=.064+.056*stroke
  const returnTime=.31*power+.39*stroke
  if(age<=0||age>=stop+returnTime)return 0
  if(age<stop)return stroke*(1-(1-age/stop)**2.45)
  const t=(age-stop)/returnTime
  return stroke*(1-t*t*(3-2*t))**1.35
}

export const gunPower=kind=>guns[kind][1]
