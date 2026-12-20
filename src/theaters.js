export const fronts=[
  {id:'normandia',name:'Normandía',title:'Operación Vado',seed:88,woods:160,relief:1,year:1944,force:['sherman','sherman','churchill'],enemy:['stug','panzer','panther']},
  {id:'ardenas',name:'Ardenas',title:'Paso del hielo',seed:139,woods:254,relief:1.35,year:1944,force:['sherman','sherman','sherman'],enemy:['tiger','panther','stug']},
  {id:'este',name:'Frente Oriental',title:'Tierra negra',seed:731,woods:90,relief:.86,year:1944,force:['t34','t34','t34'],enemy:['panther','tiger','panzer']},
  {id:'africa',name:'Norte de África',title:'Cauce seco',seed:274,woods:12,relief:1.2,year:1943,force:['sherman','churchill','sherman'],enemy:['panzer','stug','tiger']}
]
const id=new URLSearchParams(globalThis.location?.search).get('frente')
export const front=fronts.find(f=>f.id===id)||fronts[0]
export const winter=front.id==='ardenas',desert=front.id==='africa'
