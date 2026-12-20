// Visual units per metre. Tactical distances and time use their own compression.
export const metre=2.55
// The two helmeted meshes measure 1.785 and 1.766 m at rest.
// Keep exactly the same individual stature on foot and in a seat.
export const stature=phase=>.967+.024*Math.sin(phase)
export const doorHeight=2.12*metre
export const poleHeight=9.2*metre,poleDiameter=.245*metre
export const upperArm=poleHeight-1.8,wireHeight=upperArm+.98
export const wireOffsets=[-2.5,-1.3,1.3,2.5]

// Keep the selectable badge and its hit target aligned at close zoom.
export const badgeHeight=u=>u.kind==='jeep'?7.1:u.truck?8.2:u.tank?9:10
