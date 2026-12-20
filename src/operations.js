import {dist,walkable,road,river,houses,sight,dry} from './world.js'
import {sync} from './soldiers.js'
export const vehicles={
  sherman:['M4 Sherman',260,29,234,44,2.65],
  churchill:['Churchill VII',335,21,232,45,3.1],
  t34:['T-34/85',253,33,247,49,2.75],
  panzer:['Panzer IV',185,28,234,42,2.85],
  panther:['Panther G',235,29,260,51,3.18],
  tiger:['Tiger I',292,21,268,63,3.55],
  stug:['StuG III',181,26,249,46,3.1],
  truck:['Opel Blitz',103,38,0,0,0]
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
  truck:['Camión',60,'Entrega combustible y munición. Recarga en el depósito.'],
  infantry:['Escuadra',75,'Requiere un cuartel operativo.'],
  sherman:['Sherman',110,'Requiere taller. Blindado medio.'],
  churchill:['Churchill VII',145,'Requiere taller. Resistente y lento.'],
  t34:['T-34/85',125,'Requiere taller. Ágil y de largo alcance.'],
  p47:['P-47',55,'Pasada de ametrallamiento en línea.'],
  stuka:['Ju 87 Stuka',85,'Picado con una bomba concentrada.'],
  bomber:['Bombardero',120,'Cinco bombas en línea. Riesgo de fuego amigo.']
}
export const air=['p47','stuka','bomber']
export const mobile=['truck','infantry','sherman','churchill','t34']
export function operations(g,spawn,hit,fx,report,sound){
  g.posts=[];g.flights=[];g.stock=480;g.airTimer=0
  const ready=kind=>g.posts.filter(b=>b.kind===kind&&b.hp&&!b.left)
  const near=(p,kind,r=76)=>ready(kind).find(b=>dist(p,b)<r)
  function build(kind,p,group){
    const light=['mine','wire'].includes(kind)
    const max=light?34:kind==='bunker'?235:135
    const left=light?3:kind==='pak'?6:10
    g.posts.push({kind,x:p.x,z:p.z,group,hp:max,max,left,total:left,cd:1,aim:0,team:0})
  }
  function raid(kind,p){
    const n=kind==='stuka'?1:kind==='p47'?12:5
    const sign=kind==='stuka'?-1:1
    g.flights.push({kind,x:p.x,z:p.z,age:0,sign})
    g.airTimer=kind==='bomber'?58:38
    for(let j=0;j<n;j++){
      const dx=(j-(n-1)/2)*(kind==='p47'?10:31)*sign
      g.shells.push({x:p.x+dx,z:p.z+dx*.37,delay:3.3+dx*sign/100,
        force:kind==='p47'?23:kind==='stuka'?225:106,radius:kind==='p47'?18:kind==='stuka'?61:44})
    }
  }
  g.builder=(kind,p)=>{
      if(!walkable(p)||Math.abs(p.x-river(p.z))<77||
        (!['mine','wire'].includes(kind)&&(road(p.x,p.z)||houses.some(h=>dist(h,p)<36)))||
        g.posts.some(b=>b.hp&&dist(p,b)<23))return null
      const engineer=g.units.find(v=>!v.team&&v.hp&&v.men?.[2].hp&&dist(v.men[2],p)<150)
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
      const base=kind==='truck'?null:ready(kind==='infantry'?'barracks':'workshop').at(-1)
      if(!base&&kind!=='truck')return fail(kind==='infantry'?'Construye un cuartel':'Construye un taller')
      const origin=base||g.units.find(v=>v.hp&&!v.team&&v.group===group)||g.units.find(v=>v.hp&&!v.team)
      if(!origin)return false
      const q=dry({x:origin.x-27,z:origin.z+14})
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
        if(t){g.damagePost(b,100);hit(t,142,b);sound('boom',b)}
      }
      if(b.kind!=='pak'&&b.kind!=='bunker')continue
      b.cd-=dt
      if(b.cd>0)continue
      const gun=b.kind==='pak'
      const target=g.units.filter(u=>u.hp&&u.visible&&u.team&&dist(u,b)<(gun?285:158)&&sight(b,u))
        .sort((a,c)=>Number(c.tank===gun)-Number(a.tank===gun)||dist(a,b)-dist(c,b))[0]
      if(!target)continue
      b.cd=gun?3.4:.61;b.aim=Math.atan2(target.z-b.z,target.x-b.x)
      fx(b,'shot',.13,{tx:target.x,tz:target.z,tank:gun})
      if(gun)fx(target,'blast',.75)
      hit(target,gun?62:target.tank?1:7,b)
      sound(gun?'boom':'shot',b)
    }
    service-=dt
    if(service>0)return
    service=1
    const trucks=g.units.filter(u=>u.truck&&u.hp)
    for(const u of g.units){
      if(!u.hp)continue
      u.slow=!!(u.men&&near(u,'wire',16))
      if(u.team)continue
      const depot=near(u,'depot')
      const delivery=trucks.find(t=>t!==u&&t.cargo>0&&dist(t,u)<68)
      const supply=depot||delivery
      let used=false
      if(u.tank){
        if(u.truck&&depot)u.cargo=100
        if(near(u,'workshop'))u.hp=Math.min(u.max,u.hp+11)
        if(supply&&(u.fuel<99||u.ammo<u.capacity)){
          u.fuel=Math.min(100,u.fuel+16);u.ammo=Math.min(u.capacity,u.ammo+4);used=true
        }
      }else{
        const hospital=near(u,'hospital')
        for(const p of u.men)if(p.hp){
          if(hospital)p.hp=Math.min(p.max,p.hp+2.5)
          if(supply&&p.ammo<p.capacity){p.ammo=Math.min(p.capacity,p.ammo+5);used=true}
        }
        sync(u)
      }
      if(used&&!depot)delivery.cargo=Math.max(0,delivery.cargo-3)
    }
  }
}
