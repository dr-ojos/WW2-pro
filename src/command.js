import {rounds} from './mounted-fire.js'
import {front,fronts} from './theaters.js'
import {orders,mobile,air,vehicles,guns} from './operations.js'
import {grade} from './soldiers.js'
const $=s=>document.getElementById(s)
const pct=f=>Math.round(f*100)+'%'
export function command(game,v,selected,report){
  const bar=document.createElement('div')
  bar.id='dispatch';bar.className='panel'
  bar.innerHTML='<button id="buildPanel">Mando <kbd>B</kbd></button><button id="inspect">Personal <kbd>I</kbd></button><button id="fronts">'+front.name+'</button><span id="stock"></span>'
  const drawer=document.createElement('aside')
  drawer.id='drawer';drawer.className='panel';drawer.hidden=true
  $('game').insertBefore(bar,$('modal'));$('game').insertBefore(drawer,$('modal'))
  $('game').querySelector('h1').textContent=front.title
  $('game').querySelector('header small').textContent='FRENTE DEL RÍO  ·  '+front.year
  document.title=front.title+' · '+front.name
  let active='',idx=0
  function hide(){
    if(active)$(active).classList.remove('active')
    active='';drawer.hidden=true
  }
  function show(tab){
    if(active===tab){hide();return}
    hide();v.plan=null;v.attack=v.art=false;idx=0
    active=tab;drawer.hidden=false;$(tab).classList.add('active')
    drawer.innerHTML='<div class="row"><small>'+({buildPanel:'PUESTO DE MANDO',inspect:'PARTE DE UNIDAD',fronts:'TEATRO DE OPERACIONES'})[tab]+'</small><button id="closeDrawer" title="Cerrar">×</button></div><div id="sheet"></div>'
    $('closeDrawer').onclick=hide
    const sheet=$('sheet')
    if(tab==='fronts'){
      sheet.innerHTML='<p>Al iniciar otro escenario se pierde la partida actual. Los diseños se conservan.</p>'+fronts.map(f=>'<button data-front="'+f.id+'">'+f.name+' · '+f.year+'<span>'+f.title+'</span></button>').join('')
      for(const b of sheet.querySelectorAll('button'))b.onclick=()=>{
        const url=new URL(location.href)
        url.searchParams.set('frente',b.dataset.front)
        if(url.href===location.href)location.reload()
        else location.assign(url)
      }
    }else if(tab==='buildPanel'){
      sheet.innerHTML='<div class="cost" id="budget"></div><p>Construye en terreno libre a 150 m de un ingeniero. Los refuerzos aparecen junto a su edificio. Pulsa E para bajar o subir soldados en el jeep (3 plazas) y los camiones (5).</p>'
      for(const [title,keys] of [['BASE',['barracks','depot','hospital','workshop']],['DEFENSA',['bunker','mine','wire']],['CAÑONES Y ARTILLERÍA',Object.keys(guns)],['REFUERZOS',mobile],['APOYO AÉREO',air]]){
        sheet.insertAdjacentHTML('beforeend','<small>'+title+'</small><div class="supply">'+keys.map(key=>'<button data-order="'+key+'" title="'+orders[key][2]+'">'+orders[key][0]+' <em>'+orders[key][1]+'</em></button>').join('')+'</div>')
      }
      for(const b of sheet.querySelectorAll('button')){
        const id=b.dataset.order
        b.onclick=()=>{
          if(mobile.includes(id)){
            if(game.request(id,null,selected()[0]?.group??1)){
              const u=game.units.at(-1)
              v.selected=new Set([u]);Object.assign(v.center,{x:u.x,z:u.z});v.adjust();hide()
            }
          }else{
            v.plan=id;hide()
            report(orders[id][0]+' · Clic en el terreno · Esc para cancelar')
          }
        }
      }
    }else{
      sheet.innerHTML='<div class="row"><button id="prevMan">‹</button><strong id="nameUnit"></strong><button id="nextMan">›</button></div><div id="roster"></div>'
      $('prevMan').onclick=()=>idx--
      $('nextMan').onclick=()=>idx++
    }
    update()
  }
  for(const id of ['buildPanel','inspect','fronts'])$(id).onclick=()=>show(id)
  function update(){
    $('stock').textContent='◆ '+Math.floor(game.stock)
    if(active==='buildPanel'){
      $('budget').textContent='Suministros '+Math.floor(game.stock)+'   ·   Aviación '+(game.airTimer?Math.ceil(game.airTimer)+' s':'lista')
      for(const b of drawer.querySelectorAll('[data-order]')){
        const id=b.dataset.order
        b.disabled=orders[id][1]>game.stock||air.includes(id)&&game.airTimer>0
      }
    }
    if(active!=='inspect')return
    const list=selected().sort((a,b)=>Number(a.tank)-Number(b.tank))
    idx=list.length?(idx+list.length)%list.length:0
    const u=list[idx]
    $('nameUnit').textContent=u?['Alfa','Bravo','Charlie'][u.group]+'  ·  '+(idx+1)+' / '+list.length:'Selecciona una unidad'
    if(!u){$('roster').innerHTML='';return}
    if(u.tank){
      const mounted=!u.seats?'':u.transfer?'Traslado en curso':!u.passengers?'Sin tiradores':
        (u.truck?'Fusiles · ':'M2 · ')+rounds(u)+' cartuchos'
      $('roster').innerHTML='<h2>'+vehicles[u.kind][0]+'</h2><p>Blindaje '+pct(u.hp/u.max)+' · Combustible '+pct(u.fuel/100)+'</p><p>'+(u.kind==='jeep'?'Reconocimiento · 465 m':u.truck?'Carga '+u.cargo:'Proyectiles '+u.ammo+' / '+u.capacity)+'</p>'+(u.seats?'<p>Pasajeros '+u.passengers+' / '+u.seats+' · E para subir o bajar</p><p>'+mounted+'</p>':'')
      return
    }
    $('roster').innerHTML=u.men.map(p=>'<div class="soldier '+(!p.hp?'down':'')+'"><div><b>'+grade(p)+' '+p.name+'</b><span>'+p.state+'</span></div><div>'+p.role+' · '+p.xp+' XP <em>'+p.ammo+' cart.</em></div><div>Salud '+pct(p.hp/p.max)+'<progress value="'+p.hp+'" max="'+p.max+'"></progress> Moral '+pct(p.morale)+'</div></div>').join('')
  }
  return {update,hide,toggle:show,get active(){return active}}
}
