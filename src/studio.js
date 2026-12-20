import {winter,desert} from './theaters.js'
import {figure} from './infantry.js'
import {specimen} from './grove.js'
import {cottage} from './village.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {vehicle,finish} from './armor.js'

const $=id=>document.getElementById(id)
const defaults={
  version:1,light:'#fff2de',power:3.35,ambient:1.27,dustColor:'#ac9575',
  ground:'#fff8ef',foliage:'#f2f2de',walls:'#fff7eb',wood:'#f9edde',relief:.65,
  sherman:{paint:'#676846',camo:'#363f2c',accent:'#827355',coverage:.38,pattern:1.16,wear:1.84,dust:1.42,rough:.65},
  panzer:{paint:'#b8a478',camo:'#525b38',accent:'#72452e',coverage:.47,pattern:1.13,wear:1.64,dust:1.31,rough:.72}
}
const presets={
  'Valle del río':defaults,
  'Cielo de plomo':{...defaults,power:2.43,light:'#e7e5da',ambient:1.39,ground:'#e5e6e3',foliage:'#c6c5aa',walls:'#dad5c9',wood:'#d5c7ae',relief:1.18,dustColor:'#65513f',
    sherman:{...defaults.sherman,wear:2.8,dust:2.25,rough:.46},panzer:{...defaults.panzer,wear:2.65,dust:2.06}},
  'Frente helado':{...defaults,power:2.55,light:'#dce7fa',ambient:1.43,ground:'#eaf4ff',foliage:'#b5b6be',relief:.91},
  'Polvo del sur':{...defaults,power:3.45,light:'#ffdeb4',ambient:1.36,ground:'#ffe3c3',foliage:'#c6b182',walls:'#ffe1ba',relief:1.13},
  'Bosque húmedo':{...defaults,power:1.8,light:'#e8f5ff',ground:'#d4e6da',foliage:'#baddbb',relief:1.1,wood:'#aa9081',dustColor:'#665543',
    sherman:{...defaults.sherman,paint:'#46533e',coverage:.39,dust:.8,rough:.39},panzer:{...defaults.panzer,paint:'#8e835c',coverage:.54,rough:.43}},
  'Campiña al atardecer':{...defaults,light:'#ffcb8d',power:3.4,ambient:1.18,ground:'#ffeed2',walls:'#ffe7c9',foliage:'#ffdcad',
    sherman:{...defaults.sherman,paint:'#70664b',coverage:.07,wear:2.4,dust:2.5},panzer:{...defaults.panzer,dust:2.2,wear:2.35}},
}
const range={power:[.5,5],ambient:[.2,3],relief:[0,2],coverage:[0,.7],pattern:[.15,2],wear:[0,3],dust:[0,3],rough:[.1,1]}
function validate(data,ref=defaults){
  const out={}
  for(const [k,val] of Object.entries(ref)){
    const v=data?.[k]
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
  const {renderer,scene,sun,landscape}=view
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  let art,library=stored(libraryKey,{}),working,active=false,index=0,original=false,old,rig
  try{art=validate(stored(currentKey,presets[winter?'Frente helado':desert?'Polvo del sur':'Cielo de plomo']))}catch{art=structuredClone(defaults)}
  function setLighting(s,h,values){
    s.color.set(values.light);s.intensity=values.power;h.intensity=values.ambient
  }
  let dirty=true,stage=0,home=4,species=0
  function update(){
    dirty=true
    const values=active&&!original?working:art
    setLighting(sun,hemi,values)
    if(rig)setLighting(rig.sun,rig.hemi,{...values,ambient:values.ambient*.62})
    landscape.apply(values)
    finish(0,values);finish(1,values)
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
    const ground=new T.Mesh(new T.PlaneGeometry(440,440),new T.MeshStandardMaterial({color:0x222926}))
    ground.rotation.x=-Math.PI/2;ground.position.y=-1.1;ground.receiveShadow=true
    const models=[vehicle(0),vehicle(1),new T.Group(),figure(2,true),figure(3,true),cottage(home),specimen(species)]
    for(const tank of models.slice(0,2))tank.scale.setScalar(4.15)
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
    return {scene,cam,hemi,sun,controls,models,composer}
  }
  function frame(){
    if(index===2){view.span=355;Object.assign(view.center,{x:-385,z:0});view.adjust()}
    else{
      if(index===3||index===4){
        rig.cam.position.set(17,13,41);rig.controls.target.set(0,8.1,0)
      }else if(index===5){
        rig.cam.position.set(52,49,88);rig.controls.target.set(0,13,0)
      }else if(index===6){
        rig.cam.position.set(31,23,46);rig.controls.target.set(0,13,0)
      }else{rig.cam.position.set(44,29,42);rig.controls.target.set(0,5,0)}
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
    rig.scene.remove(prior)
    if(index===3||index===4){prior.material.dispose();prior.customDepthMaterial.dispose()}
    rig.models[index]=model
    rig.scene.add(model)
    $('subject').textContent=model.name
    dirty=true
  }
  function panel(){
    $('params').replaceChildren()
    if(index<2){
      fields('Blindaje y camuflaje',working[index?'panzer':'sherman'],[
        ['paint','Pintura base'],['camo','Camuflaje'],['accent','Tercer tono'],['coverage','Cobertura'],['pattern','Escala'],['rough','Rugosidad'],['wear','Desgaste'],['dust','Polvo']])
    }else if(index>=3){
      const row=document.createElement('div');row.className='strip'
      function option(id,label,action){
        const b=document.createElement('button');b.id=id;b.textContent=label;b.onclick=action;row.append(b)
      }
      if(index===3||index===4){
        for(const [label,offset] of [['Fusilero',2],['Jefe de escuadra',0]]){
          option('role'+offset,label,()=>replaceModel(figure(index-3+offset,true)))
        }
      }
      if(index===5){
        fields('Fachadas',working,[['walls','Tono del edificio']])
        option('nextHome','Otro edificio',()=>{home=(home+1)%6;stage=0;replaceModel(cottage(home));$('damage').textContent='Dañar'})
        option('damage',['Dañar','Derrumbar','Restaurar'][stage],()=>{
          stage=(stage+1)%3;replaceModel(cottage(home,stage))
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
      fields('Paisaje',working,[['ground','Tierra'],['relief','Relieve fino'],['foliage','Vegetación'],['walls','Arquitectura'],['wood','Puentes']])
      const row=document.createElement('div');row.className='strip'
      for(const [name,x,z,span] of [['Aldea',-385,0,355],['Río',105,0,410],['Colinas',-390,-280,520]]){
        const button=document.createElement('button');button.textContent=name
        button.onclick=()=>{view.span=span;Object.assign(view.center,{x,z});view.adjust()}
        row.append(button)
      }
      $('params').append(row)
    }
    fields('Ambiente general',working,[['light','Luz solar'],['power','Intensidad'],['ambient','Luz indirecta'],['dustColor','Color del polvo']])
  }
  function choose(i){
    dirty=true;index=i;rig.controls.enabled=i!==2;rig.composer.passes[1].enabled=i!==6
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
      const tank=next[index?'panzer':'sherman']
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
    if(!dirty)return
    dirty=false
    const w=innerWidth,h=innerHeight
    rig.cam.aspect=w/h;rig.cam.setViewOffset(w,h,173,0,w,h);rig.cam.updateProjectionMatrix()
    rig.controls.update();rig.composer.render()
  }
  return {open,draw,get active(){return active},cancel:()=>close(false)}
}
