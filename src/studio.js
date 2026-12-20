import {winter,desert} from './theaters.js'
import {figure,demonstrate,demonstrations} from './infantry.js'
import dirt from '../assets/dirt.jpg'
import {specimen} from './grove.js'
import {specimenBlock,buildingCount} from './stalingrad-art.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {crewView} from './crew.js'
import {vehicle,finish} from './armor.js'
import {vehicles,orders,guns,wheeled} from './operations.js'

const $=id=>document.getElementById(id)
const sides=[['sherman','churchill','t34','cromwell','is2','jeep','zis5','zis3','m2a1','qf25'],['truck','pak','panzer','panther','tiger','stug']]
const label=kind=>(vehicles[kind]??orders[kind])[0]
const extra={
  jeep:{paint:'#62613f',camo:'#404728',accent:'#887246',coverage:.06,pattern:1.32,wear:2,dust:1.85,rough:.69},
  zis5:{paint:'#5d633b',camo:'#424532',accent:'#837849',coverage:.13,pattern:.85,wear:2.32,dust:2,rough:.78},
  truck:{paint:'#aa925e',camo:'#5c613c',accent:'#785237',coverage:.23,pattern:.96,wear:2.23,dust:2.26,rough:.76},
  pak:{paint:'#a28b5b',camo:'#514d32',accent:'#704731',coverage:.41,pattern:1.17,wear:2.48,dust:2,rough:.68},
  zis3:{paint:'#566039',camo:'#42482d',accent:'#7c704a',coverage:.12,pattern:1.18,wear:2.32,dust:1.87,rough:.74},
  m2a1:{paint:'#626342',camo:'#3b432c',accent:'#907e58',coverage:.18,pattern:.89,wear:2.51,dust:1.96,rough:.7},
  qf25:{paint:'#8e8056',camo:'#454b36',accent:'#6d553a',coverage:.32,pattern:1.15,wear:2.25,dust:2.09,rough:.72},
  cromwell:{paint:'#565b3e',camo:'#353b28',accent:'#807449',coverage:.29,pattern:.92,wear:2.21,dust:1.96,rough:.71},
  is2:{paint:'#555e38',camo:'#343a27',accent:'#777145',coverage:.15,pattern:.78,wear:2.54,dust:2.32,rough:.73},
  churchill:{paint:'#59563a',camo:'#373b2b',accent:'#716846',coverage:.12,pattern:.94,wear:2.4,dust:2.22,rough:.74},
  t34:{paint:'#525a39',camo:'#393d29',accent:'#8a8059',coverage:.09,pattern:.79,wear:2.85,dust:2.35,rough:.72},
  tiger:{paint:'#ac935e',camo:'#625c39',accent:'#805433',coverage:.29,pattern:.72,wear:2.23,dust:2.12,rough:.65},
  panther:{paint:'#a99766',camo:'#484e32',accent:'#71452e',coverage:.46,pattern:.62,wear:2.46,dust:1.92,rough:.68},
  stug:{paint:'#a89569',camo:'#626141',accent:'#73543b',coverage:.34,pattern:1.32,wear:2.65,dust:2.56,rough:.73}
}
export const defaults={
  ...extra,
  version:1,light:'#fff2de',power:3.35,ambient:1.27,dustColor:'#ac9575',
  ground:'#fff8ef',foliage:'#f2f2de',walls:'#fff7eb',wood:'#f9edde',relief:.65,
  sherman:{paint:'#676846',camo:'#363f2c',accent:'#827355',coverage:.38,pattern:1.16,wear:1.84,dust:1.42,rough:.65},
  panzer:{paint:'#b8a478',camo:'#525b38',accent:'#72452e',coverage:.47,pattern:1.13,wear:1.64,dust:1.31,rough:.72}
}
const presets={
  'Ceniza del Volga':{...defaults,power:2.35,light:'#fff0d6',ambient:1.58,ground:'#ddd8d3',foliage:'#b59a78',walls:'#f4efe6',wood:'#bea795',relief:.92,dustColor:'#876e55'},
  'Valle del río':defaults,
  'Cielo de plomo':{...defaults,power:2.12,light:'#f1f0e8',ambient:1.59,ground:'#e5e6e3',foliage:'#c6c5aa',walls:'#dad5c9',wood:'#d5c7ae',relief:1.18,dustColor:'#65513f',
    sherman:{...defaults.sherman,wear:2.8,dust:2.25,rough:.46},panzer:{...defaults.panzer,wear:2.65,dust:2.06}},
  'Frente helado':{...defaults,power:2.55,light:'#fff1d9',ambient:1.43,ground:'#fffdfa',foliage:'#b5b6be',relief:.91},
  'Polvo del sur':{...defaults,power:3.45,light:'#ffecca',ambient:1.36,ground:'#ffe3c3',foliage:'#c6b182',walls:'#ffe1ba',relief:1.13},
  'Bosque húmedo':{...defaults,power:1.8,light:'#e8f5ff',ground:'#d4e6da',foliage:'#baddbb',relief:1.1,wood:'#aa9081',dustColor:'#665543',
    sherman:{...defaults.sherman,paint:'#46533e',coverage:.39,dust:.8,rough:.39},panzer:{...defaults.panzer,paint:'#8e835c',coverage:.54,rough:.43}},
  'Campiña al atardecer':{...defaults,light:'#ffcb8d',power:3.4,ambient:1.18,ground:'#ffeed2',walls:'#ffe7c9',foliage:'#ffdcad',
    sherman:{...defaults.sherman,paint:'#70664b',coverage:.07,wear:2.4,dust:2.5},panzer:{...defaults.panzer,dust:2.2,wear:2.35}},
}
const range={power:[.5,5],ambient:[.2,3],relief:[0,2],coverage:[0,.7],pattern:[.15,2],wear:[0,3],dust:[0,3],rough:[.1,1]}
function validate(data,ref=defaults){
  const out={}
  for(const [k,val] of Object.entries(ref)){
    // Original v1 designs only included Sherman and Panzer IV.
    const v=ref===defaults&&(k in extra)&&data?.[k]===undefined?val:data?.[k]
    if(k==='version'&&v===1)out[k]=1
    else if(typeof val==='object')out[k]=validate(v,val)
    else if(typeof val==='string'&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v))out[k]=v
    else if(range[k]&&Number.isFinite(v)&&v>=range[k][0]&&v<=range[k][1])out[k]=v
    else throw Error('Valor no válido en '+k)
  }
  return out
}
function stored(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,data){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
const currentKey='vado-art-v1',libraryKey='vado-library-v1'

export function studio(view){
  const el=document.createElement('div');el.id='editor';$('game').append(el)
  el.innerHTML=`<div class="panel strip dock"><button id="showUS">Sherman</button><button id="showDE">Panzer IV</button><button id="showMap">Terreno</button><button id="showGI">EE. UU.</button><button id="showHeer">Alemania</button><button id="showHome">Edificios</button><button id="showTree">Árboles</button><button id="frame">Reencuadrar</button></div>
    <div class="caption"><small>FRENTE DEL RÍO &nbsp; / &nbsp; VISTA PREVIA</small><h2 id="subject"></h2><div id="hint" class="note"></div></div>
    <aside class="panel"><small>DIRECCIÓN DE ARTE &nbsp; / &nbsp; 01</small><h2>Taller de campaña</h2>
    <div class="strip"><select id="looks" aria-label="Variantes"></select><button id="generate">Crear variante</button></div>
    <div id="params"></div>
    <div class="block"><input id="variant" type="text" maxlength="36" placeholder="Nombre de la variante" aria-label="Nombre de la variante"></div>
    <div class="tools"><button id="store">Guardar variante</button><button id="compare">Ver original</button>
    <button id="load">Importar JSON</button><button id="export">Exportar JSON</button></div>
    <input hidden type="file" id="choose" accept=".json">
    <div id="feedback"></div>
    <div class="strip"><button id="cancel">Cancelar</button><button id="apply" class="apply">Aplicar al juego</button></div></aside>`
  const {renderer,light,landscape}=view
  let art,library=stored(libraryKey,{}),working,active=false,index=0,original=false,old,rig
  try{art=validate(stored(currentKey,presets['Ceniza del Volga']))}catch{art=structuredClone(defaults)}
  function setLighting(s,h,values){
    s.color.set(values.light);s.intensity=values.power;h.intensity=values.ambient
  }
  const selected=['sherman','panzer']
  function displayTank(kind){
    const tank=vehicle(kind,0,true)
    tank.scale.setScalar(4.15)
    return tank
  }
  let dirty=true,stage=0,home=0,species=0
  function update(){
    dirty=true
    const values=active&&!original?working:art
    light.apply(values)
    if(rig)setLighting(rig.sun,rig.hemi,{...values,ambient:values.ambient*.62})
    landscape.apply(values)
    finish(values)
  }
  update()
  function makeRig(){
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.2,450)
    scene.background=new T.Color(0x28302e)
    const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
    scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.19
    room.dispose();pmrem.dispose()
    const hemi=new T.HemisphereLight(0xe8f3ff,0x998675),sun=new T.DirectionalLight()
    sun.position.set(-14,31,24);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera,{left:-24,right:24,bottom:-24,top:24,near:1,far:95})
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.026;sun.shadow.bias=-.00014
    const base=new T.Mesh(new T.CylinderGeometry(20,20.4,1,128),new T.MeshStandardMaterial({color:0x424941,roughness:.82}))
    base.position.y=-.52;base.receiveShadow=true
    const grid=new T.GridHelper(28,28,0x59615a,0x515951)
    grid.position.y=-.009
    // Follow the runner with the camera. A full UV tile spans 40 stage
    // units. On the rotated disc, decreasing V moves the soil towards -Z.
    const soil=new T.TextureLoader().load(dirt)
    soil.colorSpace=T.SRGBColorSpace
    soil.wrapT=T.RepeatWrapping
    soil.anisotropy=4
    const track=new T.Mesh(new T.CircleGeometry(20,128),
      new T.MeshStandardMaterial({map:soil,color:0x958e78,roughness:1}))
    track.rotation.x=-Math.PI/2
    track.position.y=-.006
    track.receiveShadow=true
    track.visible=false
    scene.add(track)
    const ground=new T.Mesh(new T.PlaneGeometry(440,440),new T.MeshStandardMaterial({color:0x222926}))
    ground.rotation.x=-Math.PI/2;ground.position.y=-1.1;ground.receiveShadow=true
    const models=[displayTank(selected[0]),displayTank(selected[1]),new T.Group(),figure(2,true),figure(3,true),specimenBlock(home),specimen(species)]
    scene.add(hemi,sun,base,grid,ground,...models)
    const controls=new OrbitControls(cam,renderer.domElement)
    controls.minDistance=13;controls.maxDistance=115;controls.maxPolarAngle=1.55
    const composer=new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene,cam))
    const ao=new GTAOPass(scene,cam,innerWidth,innerHeight)
    ao.updateGtaoMaterial({radius:1.9,thickness:1.15,samples:12,scale:1.72})
    ao.blendIntensity=.94
    composer.addPass(ao);composer.addPass(new OutputPass())
    controls.addEventListener('change',()=>{dirty=true})
    window.addEventListener('resize',()=>{
      composer.setSize(innerWidth,innerHeight);dirty=true
    })
    return {scene,cam,hemi,sun,controls,models,composer,track,grid,base}
  }
  let closeCrew=false,showSeats=false
  function frame(){
    if(index===2){view.span=355;Object.assign(view.center,{x:-385,z:0});view.adjust()}
    else{
      rig.controls.minDistance=closeCrew&&index<2?7:13
      if(index<2&&closeCrew){
        crewView(rig.models[index],selected[index],rig.controls.target,rig.cam.position,showSeats)
      }else if(index===3||index===4){
        if(portrait){
          rig.cam.position.set(-7,14.7,19.5);rig.controls.target.set(0,12.97,0)
        }else{
          rig.cam.position.set(17,13,41);rig.controls.target.set(0,8.1,0)
        }
      }else if(index===5){
        rig.cam.position.set(-52,49,88);rig.controls.target.set(0,13,0)
      }else if(index===6){
        rig.cam.position.set(31,23,46);rig.controls.target.set(0,13,0)
      }else{
        const kind=selected[index],gun=guns[kind]
        const zoom=kind==='jeep'?.49:kind==='is2'?1.12:1
        if(gun)rig.cam.position.set(21,24,-42)
        else if(kind==='truck'||kind==='zis5')rig.cam.position.set(35,24,35)
        else rig.cam.position.set(44,29,42).multiplyScalar(zoom)
        rig.controls.target.set(0,gun||kind==='jeep'?3.25:5.6,kind==='is2'?6:['tiger','panther','stug'].includes(kind)?3:0)
      }
      rig.controls.update()
    }
  }
  function fields(title,model,rows){
    const head=document.createElement('h3');head.textContent=title;$('params').append(head)
    for(const [k,title] of rows){
      const row=document.createElement('label'),input=document.createElement('input')
      const label=document.createElement('span');label.textContent=title
      row.append(label,input)
      input.type=range[k]?'range':'color';input.id='art-'+k
      const val=document.createElement('output')
      if(range[k]){
        const [min,max]=range[k];Object.assign(input,{min,max,step:.01})
        row.append(val);val.textContent=model[k].toFixed(2)
      }
      input.value=model[k]
      input.oninput=()=>{
        model[k]=range[k]?+input.value:input.value
        if(range[k])val.textContent=model[k].toFixed(2)
        original=false;$('compare').textContent='Ver original';$('looks').value='';update()
      }
      $('params').append(row)
    }
  }
  function replaceModel(model){
    const prior=rig.models[index]
    prior.userData.dismiss?.()
    if(index===5)prior.children.forEach(m=>m.dispose?.())
    rig.scene.remove(prior)
    if(index===3||index===4){prior.userData.dispose()}
    if(index<2)$(index?'showDE':'showUS').textContent=label(selected[index])
    rig.models[index]=model
    rig.scene.add(model)
    $('subject').textContent=model.name
    dirty=true
  }
  let demo='idle',demoStart=0,pausedAt=null,portrait=false
  function panel(){
    $('params').replaceChildren()
    if(index<2){
      const select=document.createElement('select')
      select.id='tankModel';select.setAttribute('aria-label','Vehículos y artillería')
      for(const [i,kinds] of sides.entries()){
        const group=document.createElement('optgroup')
        group.label=i?'Alemania':'Aliados'
        for(const kind of kinds)group.append(new Option(label(kind),kind))
        select.append(group)
      }
      select.value=selected[index]
      select.onchange=()=>{
        const kind=select.value
        const side=sides.findIndex(kinds=>kinds.includes(kind))
        if(side!==index)choose(side)
        selected[index]=kind
        replaceModel(displayTank(kind))
        frame();panel()
      }
      const focus=document.createElement('button')
      focus.id='crewView'
      const caption=()=>focus.textContent=closeCrew?'Vista general':'Ver tripulación'
      focus.onclick=()=>{closeCrew=!closeCrew;showSeats=false;caption();frame();dirty=true}
      caption()
      $('params').append(select,focus)
      if(wheeled.includes(selected[index])||guns[selected[index]]){
        const gun=guns[selected[index]]
        const row=document.createElement('div'),seats=document.createElement('button')
        row.className='strip'
        seats.id='seatView'
        const labels=()=>{
          focus.textContent=closeCrew&&!showSeats?'Vista general':gun?'Dotación':'Conductor'
          seats.textContent=closeCrew&&showSeats?'Vista general':gun?'Cañón':selected[index]==='jeep'?'Artillero':'Pasajeros'
        }
        function zoom(passengers){
          closeCrew=!closeCrew||showSeats!==passengers
          showSeats=passengers
          labels();frame();dirty=true
        }
        seats.onclick=()=>zoom(true)
        focus.onclick=()=>zoom(false)
        labels()
        row.append(focus,seats)
        $('params').append(row)
      }
      fields('Pintura y camuflaje',working[selected[index]],[
        ['paint','Pintura base'],['camo','Camuflaje'],['accent','Tercer tono'],['coverage','Cobertura'],['pattern','Escala'],['rough','Rugosidad'],['wear','Desgaste'],['dust','Polvo']])
    }else if(index>=3){
      const row=document.createElement('div');row.className='strip'
      function option(id,label,action){
        const b=document.createElement('button');b.id=id;b.textContent=label;b.onclick=action;row.append(b)
      }
      if(index===3||index===4){
        row.className='tools'
        const select=document.createElement('select')
        select.id='soldierMotion';select.setAttribute('aria-label','Movimiento del soldado')
        for(const [id,label] of Object.entries(demonstrations))select.add(new Option(label,id))
        select.value=demo
        select.onchange=()=>{
          if(portrait){portrait=false;frame();$('portrait').textContent='Ver uniforme'}
          demo=select.value;demoStart=performance.now();pausedAt=null
          $('pauseMotion').textContent='Pausar';dirty=true
        }
        $('params').append(select)
        option('pauseMotion',pausedAt===null?'Pausar':'Continuar',()=>{
          const now=performance.now()
          if(pausedAt===null)pausedAt=now
          else{demoStart+=now-pausedAt;pausedAt=null}
          $('pauseMotion').textContent=pausedAt===null?'Pausar':'Continuar'
          dirty=true
        })
        option('portrait',portrait?'Cuerpo entero':'Ver uniforme',()=>{
          portrait=!portrait
          if(portrait){
            demo=select.value='idle';demoStart=performance.now()
            if(pausedAt!==null)pausedAt=demoStart
          }
          $('portrait').textContent=portrait?'Cuerpo entero':'Ver uniforme'
          frame();dirty=true
        })
        for(const [label,offset] of [['Fusilero',2],['Jefe de escuadra',0]]){
          option('role'+offset,label,()=>replaceModel(figure(index-3+offset,true)))
        }
      }
      if(index===5){
        fields('Fachadas',working,[['walls','Tono del edificio']])
        option('nextHome','Otro edificio',()=>{home=(home+1)%buildingCount;stage=0;replaceModel(specimenBlock(home));$('damage').textContent='Dañar'})
        option('damage',['Dañar','Derrumbar','Restaurar'][stage],()=>{
          stage=(stage+1)%3;replaceModel(specimenBlock(home,stage))
          $('damage').textContent=['Dañar','Derrumbar','Restaurar'][stage]
        })
      }
      if(index===6){
        fields('Bosque',working,[['foliage','Tono de las hojas']])
        for(const [j,label] of ['Roble','Pino','Fresno'].entries()){
          option('tree'+j,label,()=>replaceModel(specimen(j)))
        }
      }
      $('params').append(row)
    }else{
      fields('Paisaje',working,[['ground','Tierra'],['relief','Relieve fino'],['foliage','Vegetación'],['walls','Arquitectura'],['wood','Traviesas']])
      const row=document.createElement('div');row.className='strip'
      row.style.flexWrap='wrap'
      for(const [name,x,z,span] of [['Patio',508,-83,173],['Ruinas',-248,80,132],['Derrumbe',-495,537,149],['Cables',-407,-29,151],['Camión',-263,21,114],['Galería',364,-75,182],['Torre',982,762,207],['Paso a nivel',-45,0,151],['Barrio',458,-250,678],['Molino',735,-897,234],['Estación',165,-72,242],['Sóviets',640,688,240],['Volga',1350,0,420]]){
        const button=document.createElement('button');button.textContent=name;button.style.flexBasis='28%'
        button.onclick=()=>{view.span=span;Object.assign(view.center,{x,z});view.adjust()}
        row.append(button)
      }
      $('params').append(row)
    }
    fields('Ambiente general',working,[['light','Luz solar'],['power','Intensidad'],['ambient','Luz indirecta'],['dustColor','Color del polvo']])
  }
  function choose(i){
    dirty=true;index=i;rig.controls.enabled=i!==2;rig.composer.passes[1].enabled=i!==6
    rig.base.scale.setScalar(i===5?1.38:1)
    rig.models.forEach((o,j)=>o.visible=i===j)
    $('subject').textContent=i===2?'Mapa de campaña':rig.models[i].name
    $('hint').textContent=i===2?'Selecciona una zona para comprobar la luz y los materiales.':'Arrastra para girar · Rueda para acercar · Clic derecho para desplazar'
    ;['showUS','showDE','showMap','showGI','showHeer','showHome','showTree'].forEach((id,j)=>$(id).classList.toggle('active',i===j))
    frame();panel()
  }
  function options(){
    $('looks').replaceChildren(new Option('Diseño actual',''))
    for(const name of Object.keys({...presets,...library}))$('looks').add(new Option(name,name))
  }
  function select(data){
    working=validate(data);original=false;$('compare').textContent='Ver original';panel();update()
  }
  function open(){
    if(active||!$('modal').hidden)return
    old={...view.center,span:view.span};active=true;original=false;working=structuredClone(art)
    document.body.classList.add('editing')
    rig??=makeRig();options();choose(0);update()
    $('feedback').textContent='La misión está en pausa.';$('compare').textContent='Ver original'
  }
  function close(apply){
    if(apply){
      art=structuredClone(working)
      if(!save(currentKey,art))alert('Diseño aplicado en esta sesión. Exporta el JSON para conservarlo.')
    }
    active=false;rig.controls.enabled=false;document.body.classList.remove('editing')
    Object.assign(view.center,{x:old.x,z:old.z});view.span=old.span;view.adjust();update()
  }
  $('studio').onclick=open
  ;['showGI','showHeer','showHome','showTree'].forEach((id,i)=>$(id).onclick=()=>choose(i+3))
  $('showUS').onclick=()=>choose(0);$('showDE').onclick=()=>choose(1);$('showMap').onclick=()=>choose(2)
  $('cancel').onclick=()=>close(false);$('apply').onclick=()=>close(true);$('frame').onclick=frame
  $('looks').onchange=e=>select(presets[e.target.value]??library[e.target.value]??art)
  $('compare').onclick=()=>{original=!original;$('compare').textContent=original?'Ver edición':'Ver original';update()}
  $('generate').onclick=()=>{
    const number=(min,max)=>Number((min+Math.random()*(max-min)).toFixed(2))
    const tone=hex=>'#'+new T.Color(hex).offsetHSL(number(-.04,.04),number(-.055,.075),number(-.065,.065)).getHexString()
    const next=structuredClone(working)
    if(index<2){
      const tank=next[selected[index]]
      for(const k of ['paint','accent','camo'])tank[k]=tone(tank[k])
      Object.assign(tank,{rough:number(.36,.89),dust:number(.35,2.4),wear:number(.68,2.9),coverage:number(.28,.58),pattern:number(.55,1.94)})
    }else if(index===3||index===4){
      next.light=tone(next.light);next.power=number(1.7,3.8);next.ambient=number(1.1,2.24)
    }else if(index===5)next.walls=tone(next.walls)
    else if(index===6)next.foliage=tone(next.foliage)
    else{
      for(const k of ['light','ground','foliage','wood','walls'])next[k]=tone(next[k])
      Object.assign(next,{power:number(1.8,3.8),ambient:number(1.1,2.1),relief:number(.42,1.58)})
    }
    $('looks').value='';select(next);$('feedback').textContent='Variante nueva. Puedes afinarla o guardar una copia.'
  }
  $('store').onclick=()=>{
    const name=$('variant').value.trim()
    if(!name||name in presets||Object.hasOwn(library,name)){$('feedback').textContent='Escribe un nombre nuevo para guardar.';return}
    library[name]=structuredClone(working);options();$('looks').value=name
    $('feedback').textContent=save(libraryKey,library)?'Variante guardada en este navegador.':'Solo en memoria. Exporta el JSON.'
  }
  $('export').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(working,null,2)],{type:'application/json'}))
    a.download=($('variant').value.trim()||'campaña')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
  }
  $('load').onclick=()=>$('choose').click()
  $('choose').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    try{if(file.size>50000)throw Error();select(JSON.parse(await file.text()));$('looks').value='';$('feedback').textContent='Diseño cargado.'}
    catch{$('feedback').textContent='Archivo de diseño no válido.'}
    e.target.value=''
  }
  function draw(){
    if(index===2){view.draw();return}
    if(index<2){
      rig.models[index].userData.crew(performance.now()/1000)
      dirty=true
    }
    let travel=null
    if(index===3||index===4){
      if(pausedAt===null)dirty=true
      if(dirty)travel=demonstrate(rig.models[index],demo,((pausedAt??performance.now())-demoStart)/1000)
    }
    if(!dirty)return
    rig.track.visible=travel!==null
    rig.grid.visible=!rig.track.visible
    if(rig.track.visible)rig.track.material.map.offset.y=-(travel/40%1)
    dirty=false
    const w=innerWidth,h=innerHeight
    rig.cam.aspect=w/h;rig.cam.setViewOffset(w,h,173,0,w,h);rig.cam.updateProjectionMatrix()
    rig.controls.update();rig.composer.render()
  }
  return {open,draw,get active(){return active},cancel:()=>close(false)}
}
