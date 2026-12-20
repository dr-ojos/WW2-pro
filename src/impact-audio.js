import crujido from '../sonidos/derribos/crujido.mp3'
import ramas from '../sonidos/derribos/ramas.mp3'
import listones from '../sonidos/derribos/listones.mp3'
import astillas from '../sonidos/derribos/astillas.mp3'
import madera from '../sonidos/derribos/madera.mp3'
import tablas from '../sonidos/derribos/tablas.mp3'
import ladrillo from '../sonidos/derribos/ladrillo.mp3'
import derrumbe from '../sonidos/derribos/derrumbe.mp3'
import metal from '../sonidos/derribos/metal.mp3'
import hierro from '../sonidos/derribos/hierro.mp3'
import vidrio from '../sonidos/derribos/vidrio.mp3'
import saco from '../sonidos/derribos/saco.mp3'
import {clamp,random} from './world.js'

export const impactClips={crujido,ramas,listones,astillas,madera,tablas,ladrillo,derrumbe,metal,hierro,vidrio,saco}

// Cracks and the first crunch happen at contact. The heavy end of a pole
// hits the street later, at 80% of the pivot animation. Keep natural pitch
// when the simulation accelerates, shortening only the gap between sounds.
export function impacts(play){
  const rand=random(8802),last=new Map()
  return function impact(p,velocity,at,level,pan,cutoff,speed){
    const kind=p.kind
    // A row of bags, several branches or two adjoining wall sections may
    // be crossed in one simulation step. Don't play identical samples in phase.
    const prev=last.get(kind)
    if(prev&&Math.abs(at-prev.at)<.115&&Math.abs(pan-prev.pan)<.26)return
    last.set(kind,{at,pan})
    const gain=level*(.66+.34*clamp(velocity/19,0,1))
    const rate=.91+.17*rand()
    const land=.8*(p.duration??.56)/speed
    function layer(name,volume,pitch=1,delay=0,limit=16000,offset=0,duration=Infinity){
      play(name,at+delay,gain*volume,pan,pitch*rate,Math.min(limit,cutoff),duration,offset)
    }
    if(kind==='wall'){
      layer('saco',.54,.68)
      layer('derrumbe',.42,.94,0,640,0,.95)
      layer('ladrillo',.57,.85+rand()*.18,.04,14000,rand()*.17)
    }else if(kind==='pole'||kind==='tree'){
      layer('madera',.61,.72)
      layer(kind==='pole'?'astillas':'ramas',.52,.77,.024)
      const drop=kind==='tree'?.35/speed:land
      layer('saco',.6,.61,drop,2200)
      layer('crujido',.36,.68,drop,3400,.43,.62)
      if(p.lines?.length)layer('hierro',.19,1.14,drop+.068,6200)
    }else if(kind==='lamp'||kind==='barrel'){
      layer('hierro',.43,.63)
      layer('saco',.34,.61,0,1600)
      layer('metal',.5,kind==='lamp'?.71:.91,kind==='lamp'?land-.045:.075)
      if(kind==='lamp'&&p.glass!==false)layer('vidrio',.27,1.12,land)
    }else if(kind==='sacks'||kind==='brush'){
      layer('saco',kind==='sacks'?.38:.17,kind==='sacks'?.85:1.22)
      if(kind==='brush')layer('ramas',.12,1.19,0,4700,0,.36)
    }else if(kind==='cart'){
      layer('astillas',.46,.86)
      layer('tablas',.41,.72,.11/speed,4700)
      layer('saco',.47,.77,.36/speed,2400)
      layer('metal',.22,.8,.39/speed,3200,.98,.82)
    }else if(kind==='marker'){
      layer('crujido',.31,1.1,0,6300,0,.48)
    }else{
      const rail=kind==='sign'||kind==='gate'
      layer(rail||kind==='boards'?'crujido':'astillas',.53,.81+rand()*.26)
      layer(rail||kind==='crate'?'listones':'tablas',.52,.77,rail?land:.16/speed,6100)
      if(rail||kind==='bench')layer('metal',.26,rail?.68:.94,rail?land:.23/speed,5200,rail?.18:.44,.98)
      if(kind==='sign')layer('vidrio',.11,1.32,land)
    }
  }
}
