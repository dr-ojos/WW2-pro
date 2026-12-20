import {handGrenades} from './grenades.js'
import {garrisons} from './garrison.js'
import {armTransport,mountedFire,rounds} from './mounted-fire.js'
import {seats,transport} from './transport.js'
import {cruisingSpeed,squadPace} from './squad-motion.js'
import {startle} from './posture.js'
import {front} from './theaters.js'
import {enlist,injure,soldiers,aid} from './soldiers.js'
import {operations,vehicles,wheeled} from './operations.js'
import {fieldOrders,seekCover} from './fieldcraft.js'
import {sites,dist,dry,route,cover,sight,clamp,random} from './world.js'
export function battle(report=()=>{},sound=()=>{}){
  const rand=random(172),units=[],effects=[],shells=[]
  const bases=sites.map(s=>({...s,progress:0,owned:false,wave:false,contested:false}))
  let scan=0
  const game={units,effects,bases,shells,time:0,held:0,cool:0,result:'',step,order,setObserve,barrage}
  garrisons(game,report)
  const updateGrenades=handGrenades(game,report,sound,fx,hit)
  const updateField=fieldOrders(game,report)
  const passengers=transport(game,spawn,report)
  const support=operations(game,spawn,hit,fx,report,sound)
  function spawn(team,group,tank,x,z,kind=tank?(team?front.enemy:front.force)[group]:'infantry'){
    const spec=vehicles[kind],truck=kind==='truck'||kind==='zis5',payload=truck?(kind==='zis5'?125:100):0
    const capacity=tank&&!wheeled.includes(kind)?25:0
    const max=tank?spec[1]:team?90:105
    const unit={...dry({x,z}),team,group,tank,kind,truck,payload,cargo:payload,fuel:100,ammo:capacity,capacity,max,hp:max,visible:!team,id:units.length,
      observe:false,attackMove:false,stress:0,dig:0,yaw:team?Math.PI+.22:(z<sites[group].z?.27:-.27),aim:team?Math.PI:.14,cd:rand(),path:[],speed:tank?spec[2]:cruisingSpeed,range:tank?spec[3]:162,moving:false}
    if(seats[kind]){
      unit.passengers=unit.seats=seats[kind]
      armTransport(unit)
    }
    if(!tank)enlist(unit)
    units.push(unit)
    return unit
  }
  bases.forEach(({x,z},g)=>{
    const start=[-1180,-320,-900][g]
    for(const s of [-1,1])spawn(0,g,true,start,z+s*24)
    for(let i=-1;i<=1;i++)spawn(0,g,false,start-55,z+i*35)
    spawn(1,g,true,x+78,z+23)
    spawn(1,g,false,x+9,z-34)
    spawn(1,g,false,x+34,z+41)
  })
  function setObserve(group,observe){
    for(const u of group){
      if(observe&&u.thrower&&!u.thrower.throwing?.released)u.thrower.throwing=null
      u.observe=observe
      if(observe){
        if(u.focus)u.path=[]
        u.focus=u.target=null
        u.attackMove=false
      }
      // A soldier can already be aiming when the order arrives.
      for(const p of u.men||[]){p.target=null;p.aiming=false;p.think=0}
    }
    scan=0
  }
  function order(group,p,focus=null,attackMove=false){
    group=group.filter(u=>u.hp>0&&!u.carrier&&!u.transfer&&
      (!focus||!u.seats||(focus.men&&rounds(u))))
    if(focus||attackMove)setObserve(group,false)
    group.sort((a,b)=>Number(b.tank)-Number(a.tank)).forEach((u,i)=>{
      if(u.thrower&&!u.thrower.throwing?.released)u.thrower.throwing=null
      game.cancelPickup(u)
      if(u.garrison&&focus){u.focus=focus;u.target=null;return}
      game.leave(u)
      const count=Math.min(group.length,3)
      const x=p.x+(i%3-(Math.min(count,group.length-Math.floor(i/count)*count)-1)/2)*31,z=p.z+(Math.floor(i/count)-(Math.ceil(group.length/3)-1)/2)*33
      u.orderedAt=game.time
      u.attackMove=attackMove;u.dig=0;u.seeking=false;u.path=route(u,{x,z});u.focus=focus;u.target=null;u.halt=false
    })
    return group.length
  }
  function barrage(p){
    if(game.cool>0||game.result)return
    game.cool=42
    for(let i=0;i<8;i++)shells.push({x:p.x+(rand()-.5)*74,z:p.z+(rand()-.5)*74,delay:1.55+i*.29})
    effects.push({...p,type:'art',life:3.7,total:3.7})
  }
  function fx(p,type,life,extra={}){
    const force=type==='shell'?104:type==='wreck'?81:type==='blast'?27:0
    const damage=force?game.damageBlocks(p,force):undefined
    effects.push({x:p.x,z:p.z,type,life,total:life,damage,...extra})
  }
  function hit(unit,hp,from,victim){
    if(unit.hp<=0||unit.carrier)return
    if(unit.left!==undefined){game.damagePost(unit,hp);return}
    const defense=bases.some(b=>b.owned&&!unit.team&&dist(b,unit)<72)?.72:1
    if(unit.men){
      const wounded=injure(game,unit,hp*defense,from,report,victim)
      if(wounded&&hp>0)sound('hurt',wounded)
      if(unit.hp)seekCover(unit,from,game)
    }else unit.hp=Math.max(0,unit.hp-hp*defense)
    if(!unit.hp){
      game.leave(unit)
      fx(unit,unit.tank?'wreck':'blast',unit.tank?12:1.1,unit.tank?{yaw:unit.yaw,kind:unit.kind}:undefined)
      if(unit.seats)passengers(unit)
      if(unit.tank)sound('boom',unit)
    }
  }
  function detect(){
    const alive=units.filter(u=>u.hp>0&&!u.carrier)
    for(const u of alive)if(u.team)u.visible=false
    for(const u of alive){
      u.target=null
      let best=Infinity
      if(u.focus?.hp<=0){u.focus=null;u.path=[]}
      for(const v of alive){
        if(v.team===u.team)continue
        const d=dist(u,v)
        if(d>(u.kind==='jeep'?465:335)||!sight(u,v))continue
        if(!u.team)v.visible=true
        if(u.observe||!u.range||d>u.range||(u.seats&&(!v.men||!rounds(u))))continue
        const score=d+(u.tank===v.tank?0:65)-(v===u.focus?500:0)
        if(score<best){best=score;u.target=v}
      }
      if(u.team&&!u.target&&!u.seats){
        u.target=game.posts.find(b=>b.hp&&b.kind!=='mine'&&dist(b,u)<u.range&&sight(u,b))
      }
      if(!u.garrison&&u.focus&&u.target!==u.focus&&!u.path.length&&u.focus.visible)u.path=route(u,u.focus)
    }
  }
  function step(dt){
    if(game.result)return
    game.time+=dt;game.cool=Math.max(0,game.cool-dt)
    updateField(dt);support(dt);aid(game,dt,report)
    scan-=dt
    if(scan<=0){scan=.2;detect()}
    for(let i=effects.length-1;i>=0;i--)if((effects[i].life-=dt)<=0)effects.splice(i,1)
    updateGrenades()
    for(let i=shells.length-1;i>=0;i--){
      const sh=shells[i]
      if((sh.delay-=dt)>0)continue
      shells.splice(i,1)
      if(sh.strafe===undefined)sound('boom',sh)
      else if(sh.strafe===0)sound('strafe',sh)
      fx(sh,sh.force===23?'blast':'shell',1.7,{kind:sh.kind})
      const radius=sh.radius||50
      startle(game,sh,radius+14)
      for(const u of [...units,...game.posts])if(dist(u,sh)<radius)hit(u,(sh.force||84)*(1-dist(u,sh)/radius),sh)
    }
    for(const u of units){
      if(u.hp<=0||u.carrier)continue
      u.cd-=dt*(1-.53*u.stress)
      const t=u.target?.hp>0&&!u.target.carrier?u.target:null
      const wasMoving=u.moving
      if(u.focus?.hp<=0){u.focus=null;u.path=[]}
      const engage=u.attackMove&&t&&(u.men?u.men.some(p=>p.hp&&p.ammo):u.seats?rounds(u):u.ammo)
      const covering=(u.rescue?.drag||u.rescue?.sheltered)&&!u.seeking&&u.men.some(p=>p.hp&&p.ammo&&!p.aid&&p.target?.hp)
      u.moving=!u.thrower&&!covering&&!engage&&(!u.tank||u.fuel>0)&&!!u.path.length&&(u.seeking||!(t&&(u.team||u.focus===t)))
      if(u.moving){
        const p=u.path[0],d=dist(u,p),tracked=u.tank&&!wheeled.includes(u.kind)
        let pace=u.speed*(u.slow?.33:1)*(1-.35*u.stress)*(cover(u)?.72:1)
        if(u.men)u.travelSpeed=pace=squadPace(u,pace,game.time)
        if(tracked){
          // Carry speed between route nodes. Brake only at the destination.
          const heavy=u.kind==='tiger'||u.kind==='is2'||u.kind==='churchill'
          const previous=wasMoving?u.driveSpeed??0:0
          const limit=u.path.length===1?Math.sqrt(2*d*u.speed/.85):Infinity
          u.driveSpeed=pace=Math.min(pace,previous+dt*u.speed/(heavy?2:1.4),limit)
        }
        const v=pace*dt
        u.yaw=Math.atan2(p.z-u.z,p.x-u.x)
        if(d<=v){u.x=p.x;u.z=p.z;u.path.shift();if(!u.path.length){u.seeking=false;u.attackMove=false}}
        else{u.x+=v*Math.cos(u.yaw);u.z+=v*Math.sin(u.yaw)}
        if(u.tank)u.fuel=Math.max(0,u.fuel-Math.min(v,d)*.028)
        if(u.tank)u.travel=(u.travel||0)+Math.min(d,v)
        if(tracked){
          game.crushStep?.(u,Math.min(d,v),game.time,sound)
          const ride=game.rideStep?.(u,dt)
          if(!wasMoving)u.driveSince=game.time
          u.throttle=Math.min(d,v)/(dt*u.speed)
          // Emit at a fixed simulation cadence independent of frame rate and
          // the combat random stream. Waypoint changes don't restart the puff.
          if(u.visible&&u.throttle>0){
            game.trackStep?.(u,Math.min(d,v),game.time)
            const boost=Math.exp(-(game.time-u.driveSince)*3.8)
            const yaw=u.kind==='stug'&&u.target?u.aim:u.yaw
            fx(u,'exhaust',.43+.21*boost,{kind:u.kind,owner:u.id,yaw,rideY:ride?.y,pitch:ride?.pitch,bank:ride?.bank,boost,seed:game.time*73+u.id*19})
          }
        }
        if(u.tank&&rand()<dt*7&&u.visible){
          const tail=u.kind==='jeep'?2.5:u.truck?4:10
          fx({x:u.x-tail*Math.cos(u.yaw),z:u.z-tail*Math.sin(u.yaw)},'dust',tail<10?1.3:.75,{tracked:tail===10})
        }
      }else if(u.tank)game.rideStep?.(u,dt)
      if(u.seats){
        passengers(u)
        mountedFire(u,dt,game,hit,fx,sound)
        continue
      }
      const a=t?Math.atan2(t.z-u.z,t.x-u.x):u.yaw
      const da=Math.atan2(Math.sin(a-u.aim),Math.cos(a-u.aim))
      u.aim+=clamp(da,-dt*3,dt*3)
      if(u.men){
        game.arrive(u)
        soldiers(u,dt,game,hit,fx,sound)
        continue
      }
      if(!u.observe&&t&&u.ammo>0&&u.cd<=0&&Math.abs(da)<.16){
        const spec=vehicles[u.kind]
        u.cd=spec[5]+rand()*.35;u.ammo--;u.firedAt=game.time
        hit(t,(t.tank?spec[4]:36)*(.85+rand()*.3)*(u.moving?.79:1),u)
        const gun=game.fireStep?.(u)
        const origin=gun?.tip??u
        if(gun&&u.visible)fx(origin,'discharge',2.5,{...gun,owner:u.id,seed:Math.round(game.time*997)+u.id*47})
        startle(game,t,21,u)
        fx(t,'blast',.85,{target:t,tip:gun?.tip,kind:u.kind});sound('cannon',u,origin)
      }
    }
    const alive=units.filter(u=>u.hp>0&&!u.carrier)
    for(const b of bases){
      const here=alive.filter(u=>u.men?u.men.some(p=>p.hp>0&&dist(p,b)<72):dist(u,b)<72)
      const allies=here.some(u=>!u.team&&!u.tank),enemy=here.some(u=>u.team)
      b.contested=allies&&enemy
      b.progress=clamp(b.progress+dt*(allies&&!enemy?.16:enemy&&!allies?-.085:0),0,1)
      if(!b.owned&&b.progress>=1){
        b.owned=true
        report(b.name+' · Control asegurado')
        if(!b.wave){
          b.wave=true
          const g=bases.indexOf(b)
          const wave=[spawn(1,g,true,1260,b.z),spawn(1,g,false,1290,b.z-40),spawn(1,g,false,1290,b.z+40)]
          order(wave,b);report(b.name+' · Control asegurado · Contraataque desde el este')
        }
      }
      if(b.owned&&b.progress<=0){b.owned=false;report(b.name+' · Control perdido')}
    }
    game.held=bases.every(b=>b.owned&&!b.contested&&b.progress===1)?game.held+dt:0
    if(game.held>=65)game.result='Victoria'
    else if(!alive.some(u=>!u.team&&(!u.tank||u.passengers))&&bases.some(b=>b.progress<1))game.result='Derrota'
  }
  return game
}
