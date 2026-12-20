import {sites,dist,dry,route,cover,sight,clamp,random} from './world.js'
export function battle(report=()=>{},sound=()=>{}){
  const rand=random(172),units=[],effects=[],shells=[]
  const bases=sites.map(s=>({...s,progress:0,owned:false,wave:false,contested:false}))
  let scan=0
  const game={units,effects,bases,shells,time:0,held:0,cool:0,result:'',step,order,barrage}
  function spawn(team,group,tank,x,z){
    const max=team?(tank?185:90):(tank?260:105)
    const unit={...dry({x,z}),team,group,tank,max,hp:max,visible:!team,id:units.length,
      yaw:team?Math.PI+.22:(z<sites[group].z?.27:-.27),aim:team?Math.PI:.14,cd:rand(),path:[],speed:tank?29:20,range:tank?234:162,moving:false}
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
  function order(group,p,focus=null){
    group.filter(u=>u.hp>0).sort((a,b)=>Number(b.tank)-Number(a.tank)).forEach((u,i)=>{
      const count=Math.min(group.length,3)
      const x=p.x+(i%3-(Math.min(count,group.length-Math.floor(i/count)*count)-1)/2)*31,z=p.z+(Math.floor(i/count)-(Math.ceil(group.length/3)-1)/2)*33
      u.path=route(u,{x,z});u.focus=focus;u.target=null;u.halt=false
    })
  }
  function barrage(p){
    if(game.cool>0||game.result)return
    game.cool=42
    for(let i=0;i<8;i++)shells.push({x:p.x+(rand()-.5)*74,z:p.z+(rand()-.5)*74,delay:1.55+i*.29})
    effects.push({...p,type:'art',life:3.7,total:3.7})
  }
  function fx(p,type,life,extra={}){
    effects.push({x:p.x,z:p.z,type,life,total:life,...extra})
  }
  function hit(unit,hp){
    if(unit.hp<=0)return
    const defense=bases.some(b=>b.owned&&!unit.team&&dist(b,unit)<72)?.72:1
    unit.hp=Math.max(0,unit.hp-hp*defense*(!unit.tank&&cover(unit)?.55:1))
    if(!unit.hp){
      fx(unit,unit.tank?'wreck':'blast',unit.tank?12:1.1)
      if(unit.tank)sound('boom',unit)
    }
  }
  function detect(){
    const alive=units.filter(u=>u.hp>0)
    for(const u of alive)if(u.team)u.visible=false
    for(const u of alive){
      u.target=null
      let best=Infinity
      if(u.focus?.hp<=0)u.focus=null
      for(const v of alive){
        if(v.team===u.team)continue
        const d=dist(u,v)
        if(d>335||!sight(u,v))continue
        if(!u.team)v.visible=true
        if(d>u.range)continue
        const score=d+(u.tank===v.tank?0:65)-(v===u.focus?500:0)
        if(score<best){best=score;u.target=v}
      }
      if(u.focus&&u.target!==u.focus&&!u.path.length&&u.focus.visible)u.path=route(u,u.focus)
    }
  }
  function step(dt){
    if(game.result)return
    game.time+=dt;game.cool=Math.max(0,game.cool-dt)
    scan-=dt
    if(scan<=0){scan=.2;detect()}
    for(let i=effects.length-1;i>=0;i--)if((effects[i].life-=dt)<=0)effects.splice(i,1)
    for(let i=shells.length-1;i>=0;i--){
      const sh=shells[i]
      if((sh.delay-=dt)>0)continue
      shells.splice(i,1);sound('boom',sh);fx(sh,'shell',1.7)
      for(const u of units)if(dist(u,sh)<50)hit(u,84*(1-dist(u,sh)/50))
    }
    for(const u of units){
      if(u.hp<=0)continue
      u.cd-=dt
      const t=u.target?.hp>0?u.target:null
      u.moving=!!u.path.length&&!(t&&(u.team||u.focus===t))
      if(u.moving){
        const p=u.path[0],d=dist(u,p),v=u.speed*dt*(cover(u)?.72:1)
        u.yaw=Math.atan2(p.z-u.z,p.x-u.x)
        if(d<=v){u.x=p.x;u.z=p.z;u.path.shift()}
        else{u.x+=v*Math.cos(u.yaw);u.z+=v*Math.sin(u.yaw)}
        if(u.tank&&rand()<dt*7)fx({x:u.x-10*Math.cos(u.yaw),z:u.z-10*Math.sin(u.yaw)},'dust',1.7)
      }
      const a=t?Math.atan2(t.z-u.z,t.x-u.x):u.yaw
      const da=Math.atan2(Math.sin(a-u.aim),Math.cos(a-u.aim))
      u.aim+=clamp(da,-dt*3,dt*3)
      if(t&&u.cd<=0&&Math.abs(da)<.16){
        u.cd=u.tank?2.65+rand()*.45:.72+rand()*.3
        const damage=u.tank?(t.tank?43:36):(t.tank?4:13)
        hit(t,damage*(.85+rand()*.3)*(u.moving?.79:1))
        const r=u.tank?17:3
        fx({x:u.x+r*Math.cos(u.aim),z:u.z+r*Math.sin(u.aim)},'shot',.15,{tx:t.x,tz:t.z,tank:u.tank})
        if(u.tank)fx(t,'blast',.85)
        sound(u.tank?'boom':'shot',u)
      }
    }
    const alive=units.filter(u=>u.hp>0)
    for(const b of bases){
      const here=alive.filter(u=>dist(u,b)<72)
      const allies=here.some(u=>!u.team&&!u.tank),enemy=here.some(u=>u.team)
      b.contested=allies&&enemy
      b.progress=clamp(b.progress+dt*(allies&&!enemy?.16:enemy&&!allies?-.085:0),0,1)
      if(!b.owned&&b.progress>=1){
        b.owned=true
        report('Puente '+b.name+' tomado')
        if(!b.wave){
          b.wave=true
          const g=bases.indexOf(b)
          const wave=[spawn(1,g,true,1260,b.z),spawn(1,g,false,1290,b.z-40),spawn(1,g,false,1290,b.z+40)]
          order(wave,b);report('Puente '+b.name+' tomado · Contraataque desde el este')
        }
      }
      if(b.owned&&b.progress<=0){b.owned=false;report('Puente '+b.name+' perdido')}
    }
    game.held=bases.every(b=>b.owned&&!b.contested&&b.progress===1)?game.held+dt:0
    if(game.held>=65)game.result='Victoria'
    else if(!alive.some(u=>!u.team&&!u.tank)&&bases.some(b=>b.progress<1))game.result='Derrota'
  }
  return game
}
