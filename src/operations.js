import {supplyMounts} from './mounted-fire.js'
import {dist,walkable,road,river,houses,sight,dry} from './world.js'
import {sync,smallShot} from './soldiers.js'
export const vehicles={
  sherman:['M4 Sherman',260,19,234,44,2.65],
  churchill:['Churchill VII',335,13.5,232,45,3.1],
  t34:['T-34/85',253,21.5,247,49,2.75],
  panzer:['Panzer IV',185,18.5,234,42,2.85],
  panther:['Panther G',235,19,260,51,3.18],
  tiger:['Tiger I',292,13.5,268,63,3.55],
  stug:['StuG III',181,17,249,46,3.1],
  cromwell:['Cromwell IV',222,25.5,224,40,2.4],
  is2:['IS-2',325,15,268,73,4.25],
  jeep:['Willys MB',63,59,212,0,0],
  zis5:['ZiS-5V',114,34,145,0,0],
  truck:['Opel Blitz',103,38,145,0,0]
}
export const orders={
  barracks:['Cuartel',80,'Habilita refuerzos de infantería.'],
  depot:['Depósito',70,'Genera 1 suministro/s y recarga vehículos y fusileros.'],
  hospital:['Hospital',80,'Cura a los soldados cercanos que sobreviven.'],
  workshop:['Taller',90,'Repara vehículos y permite incorporar blindados.'],
  bunker:['Búnker',75,'Protege a la infantería y dispara contra tropas.'],
  mine:['Minas',25,'Una detonación al paso de fuerzas enemigas.'],
  wire:['Alambrada',20,'Ralentiza a la infantería de ambos bandos.'],
  pak:['PaK 40',95,'Cañón fijo que da prioridad a los vehículos.'],
  zis3:['ZiS-3',80,'Cañón de campaña de tiro directo y recarga rápida.'],
  m2a1:['M2A1 105 mm',135,'Obús de largo alcance. Fuego indirecto con riesgo para tropas propias.'],
  qf25:['QF 25 libras',115,'Artillería de apoyo rápido. Fuego indirecto con riesgo para tropas propias.'],
  cromwell:['Cromwell IV',115,'Requiere taller. Carro rápido de flanqueo.'],
  is2:['IS-2',165,'Requiere taller. Carro pesado de recarga lenta.'],
  jeep:['Jeep Willys',40,'Explora hasta 465 m. Ametralladora M2 con artillero a bordo.'],
  zis5:['ZiS-5V',65,'125 de carga. Los pasajeros disparan por los costados.'],
  truck:['Opel Blitz',60,'Entrega combustible y munición. Los pasajeros cubren los flancos.'],
  infantry:['Escuadra',75,'Requiere un cuartel operativo.'],
  sherman:['Sherman',110,'Requiere taller. Blindado medio.'],
  churchill:['Churchill VII',145,'Requiere taller. Resistente y lento.'],
  t34:['T-34/85',125,'Requiere taller. Ágil y de largo alcance.'],
  p47:['P-47',55,'Pasada de ametrallamiento en línea.'],
  stuka:['Ju 87 Stuka',85,'Picado con una bomba concentrada.'],
  bomber:['Bombardero',120,'Cinco bombas en línea. Riesgo de fuego amigo.']
}
export const air=['p47','stuka','bomber']
export const wheeled=['jeep','truck','zis5']
export const mobile=[...wheeled,'infantry','sherman','churchill','t34','cromwell','is2']
export const guns={
  pak:{range:285,reload:3.4,force:62},
  zis3:{range:264,reload:2.6,force:45},
  m2a1:{range:520,reload:8,force:96,radius:41},
  qf25:{range:455,reload:5.8,force:67,radius:33}
}
export function operations(g,spawn,hit,fx,report,sound){
  g.posts=[];g.flights=[];g.stock=480;g.airTimer=0
  const ready=kind=>g.posts.filter(b=>b.kind===kind&&b.hp&&!b.left)
  const near=(p,kind,r=76)=>ready(kind).find(b=>dist(p,b)<r)
  function build(kind,p,group){
    const light=['mine','wire'].includes(kind)
    const max=light?34:kind==='bunker'?235:135
    const left=light?3:guns[kind]&&!guns[kind].radius?6:10
    g.posts.push({kind,x:p.x,z:p.z,group,hp:max,max,left,total:left,cd:1,aim:0,team:0})
  }
  function raid(kind,p){
    const n=kind==='stuka'?1:kind==='p47'?12:5
    const sign=kind==='stuka'?-1:1
    g.flights.push({kind,x:p.x,z:p.z,age:0,sign})
    g.airTimer=kind==='bomber'?58:38
    for(let j=0;j<n;j++){
      const dx=(j-(n-1)/2)*(kind==='p47'?10:31)*sign
      g.shells.push({x:p.x+dx,z:p.z+dx*.37,delay:3.3+dx*sign/100,strafe:kind==='p47'?j:undefined,
        force:kind==='p47'?23:kind==='stuka'?225:106,radius:kind==='p47'?18:kind==='stuka'?61:44})
    }
  }
  g.builder=(kind,p)=>{
      if(!walkable(p)||Math.abs(p.x-river(p.z))<77||
        (!['mine','wire'].includes(kind)&&(road(p.x,p.z)||houses.some(h=>dist(h,p)<36)))||
        g.posts.some(b=>b.hp&&dist(p,b)<23))return null
      const engineer=g.units.find(v=>!v.team&&!v.carrier&&!v.boarding&&v.hp&&v.men?.[2].hp&&dist(v.men[2],p)<150)
      return engineer
  }
  g.request=(kind,p,group=1)=>{
    if(!Object.hasOwn(orders,kind)||g.result)return false
    const [label,cost]=orders[kind]
    const fail=msg=>{report(msg);return false}
    if(g.stock<cost)return fail('Faltan suministros')
    if(air.includes(kind)){
      if(g.airTimer>0)return fail('Aviación en recarga')
      raid(kind,p)
    }else if(mobile.includes(kind)){
      const base=wheeled.includes(kind)?null:ready(kind==='infantry'?'barracks':'workshop').at(-1)
      if(!base&&!wheeled.includes(kind))return fail(kind==='infantry'?'Construye un cuartel':'Construye un taller')
      const origin=base||g.units.find(v=>v.hp&&!v.carrier&&!v.team&&v.group===group)||g.units.find(v=>v.hp&&!v.carrier&&!v.team)
      if(!origin)return false
      // Keep consecutive deliveries clear of vehicles already parked here.
      let q
      for(let i=0;i<12;i++){
        const a=2.66+i*Math.PI/3,r=i<6?31:55
        q=dry({x:origin.x+r*Math.cos(a),z:origin.z+r*Math.sin(a)})
        if(!g.units.some(u=>u.hp&&dist(q,u)<18)&&!g.posts.some(b=>b.hp&&dist(q,b)<21))break
        q=null
      }
      if(!q)return fail('Despeja la zona de llegada')
      spawn(0,origin.group,kind!=='infantry',q.x,q.z,kind)
    }else{
      const engineer=g.builder(kind,p)
      if(!engineer)return fail('Necesitas terreno libre y un ingeniero a menos de 150 m')
      build(kind,p,engineer.group)
    }
    g.stock-=cost;report(label+' · '+(air.includes(kind)?'En aproximación':mobile.includes(kind)?'En posición':'En construcción'))
    return true
  }
  g.damagePost=(b,d)=>{
    if(!b.hp)return
    b.hp=Math.max(0,b.hp-d)
    if(!b.hp)fx(b,'blast',.9)
  }
  let service=0
  return dt=>{
    g.stock=Math.min(999,g.stock+dt*(.65+ready('depot').length+g.bases.filter(b=>b.owned).length*.8))
    g.airTimer=Math.max(0,g.airTimer-dt)
    for(const f of g.flights)f.age+=dt
    g.flights=g.flights.filter(f=>f.age<7)
    for(const b of g.posts){
      if(!b.hp)continue
      if(b.left){
        b.left=Math.max(0,b.left-dt)
        if(!b.left)report(orders[b.kind][0]+' operativo')
        continue
      }
      if(b.kind==='mine'){
        const t=g.units.find(u=>u.team&&u.hp&&dist(u,b)<17)
        if(t){g.damagePost(b,100);hit(t,142,b);sound('mine',b)}
      }
      const gun=guns[b.kind]
      if(!gun&&b.kind!=='bunker')continue
      b.cd-=dt
      if(b.cd>0)continue
      const indirect=!!gun?.radius,preferArmor=!!gun&&!indirect
      const target=g.units.filter(u=>u.hp&&u.visible&&u.team&&dist(u,b)<(gun?.range??158)&&
        (indirect?dist(u,b)>90&& !g.units.some(a=>a.hp&&!a.team&&dist(a,u)<gun.radius):sight(b,u)))
        .sort((a,c)=>Number(c.tank===preferArmor)-Number(a.tank===preferArmor)||dist(a,b)-dist(c,b))[0]
      if(!target)continue
      b.firedAt=g.time;b.cd=gun?.reload??.61;b.aim=Math.atan2(target.z-b.z,target.x-b.x)
      const shot=gun&&g.firePost?.(b)
      if(shot)fx(shot.tip,'discharge',2.5,{...shot,seed:Math.round(g.time*997+b.x*19+b.z)})
      if(!gun){
        const victim=target.men?.filter(p=>p.hp).sort((a,c)=>dist(a,b)-dist(c,b))[0]
        smallShot(fx,b,b,victim||target,true,true,g.time)
      }
      if(indirect){
        g.shells.push({x:target.x,z:target.z,delay:1+dist(target,b)/420,kind:b.kind,force:gun.force,radius:gun.radius})
      }else{
        if(gun)fx(target,'blast',.75,{target,tip:shot?.tip,kind:b.kind})
        hit(target,gun?.force??(target.tank?1:7),b)
      }
      sound(gun?'boom':'burst',b)
    }
    service-=dt
    if(service>0)return
    service=1
    const trucks=g.units.filter(u=>u.truck&&u.hp)
    for(const u of g.units){
      if(!u.hp||u.carrier)continue
      u.slow=!!(u.men&&near(u,'wire',16))
      if(u.team)continue
      const depot=near(u,'depot')
      const delivery=trucks.find(t=>t!==u&&t.cargo>0&&dist(t,u)<68)
      const supply=depot||delivery
      let used=false
      if(u.tank){
        if(u.seats&&supply&&supplyMounts(u))used=true
        if(u.truck&&depot)u.cargo=u.payload
        if(near(u,'workshop'))u.hp=Math.min(u.max,u.hp+11)
        if(supply&&(u.fuel<99||u.ammo<u.capacity)){
          u.fuel=Math.min(100,u.fuel+16);u.ammo=Math.min(u.capacity,u.ammo+4);used=true
        }
      }else{
        const hospital=near(u,'hospital')
        for(const p of u.men)if(p.hp){
          if(hospital)p.hp=Math.min(p.max,p.hp+2.5)
          if(supply&&!p.grenades&&!(u.nextGrenade>g.time)){p.grenades=1;used=true}
          if(supply&&p.ammo<p.capacity){p.ammo=Math.min(p.capacity,p.ammo+5);used=true}
        }
        sync(u)
      }
      if(used&&!depot)delivery.cargo=Math.max(0,delivery.cargo-3)
    }
  }
}
