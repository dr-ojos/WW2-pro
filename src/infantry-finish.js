import {deepenShade} from './shade.js'
import * as T from 'three'
import twill from '../assets/twill.jpg'
import webbing from '../assets/webbing.jpg'
import hide from '../assets/hide.jpg'
import {detailTexture} from '../vendor/muster/core/materials/textures.ts'
import bind from '../assets/bind.json' with {type:'json'}

const textures=new Map()
function map(url){
  if(!textures.has(url)){
    const t=new T.TextureLoader().load(url)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=4
    textures.set(url,t)
  }
  return textures.get(url)
}
const varyings='varying vec2 expression; varying vec3 restPoint,restNormal,finish;\n'
export function finish(shader,{index,clock,variation,fieldOffset=0}){
  // IDs follow tools/tailor.js. Keep faces, hands, insignia and weapons
  // readable while wool, cotton and canvas fall into deeper shade.
  deepenShade(shader,`(id==1.||id==2.||id==12.) ? .73 :
    (id==10.||id>=14.) ? .64 : (id==7.||id==8.||id==9.) ? .42 : 0.`)
  const shoulder=new T.Vector3(...bind[index].l[3])
  const axis=new T.Vector3(...bind[index].l[4]).sub(shoulder).normalize()
  const forward=axis.clone().cross(new T.Vector3(1,0,0)).normalize()
  const outward=forward.clone().cross(axis)
  Object.assign(shader.uniforms,{
    fieldOffset:{value:fieldOffset},seconds:{value:clock},seed:{value:variation},
    sleeve:{value:new T.Matrix4().makeBasis(outward,axis,forward).setPosition(shoulder).invert()},
    serge:{value:map(twill)},canvasMap:{value:map(webbing)},leatherMap:{value:map(hide)},
    earthMap:{value:detailTexture('soil')},portrait:{value:index},
    gunFrame:{value:new T.Matrix4().fromArray(bind[index].gun).invert()}
  })
  shader.vertexShader=varyings+'uniform vec4 seconds,seed; attribute vec3 surface;\n'+shader.vertexShader.replace('void main() {',`
    void main() { restPoint=position;restNormal=normal;finish=surface;
      #ifdef USE_INSTANCING
        expression=vec2(seconds[gl_InstanceID],seed[gl_InstanceID]);
      #else
        expression=vec2(seconds.x,seed.x);
      #endif
  `)
  shader.fragmentShader=varyings+functions+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+palette)
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal;')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=rough;')
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Transport rest-space surface gradients into the animated view frame.
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 r1=cross(sy,normal),r2=cross(normal,sx);
      float det=dot(sx,r1);
      vec3 perturbed=r1*dot(slope,px)+r2*dot(slope,py);
      normal=normalize(normal+sign(det)*perturbed/max(1e-11,abs(det)));
    `)
}
const functions=`
uniform float fieldOffset;
uniform sampler2D serge,canvasMap,leatherMap,earthMap;
uniform float portrait;
uniform mat4 gunFrame,sleeve;
float spot(vec2 xy,vec2 center,vec2 spread){
  vec2 d=(xy-center)/spread;
  return exp(-dot(d,d));
}
vec3 grain(sampler2D tex,vec3 p,vec3 w){
  vec2 a=texture2D(tex,p.zy).rg*2.-1.;
  vec2 b=texture2D(tex,p.xz).rg*2.-1.;
  vec2 c=texture2D(tex,p.xy).rg*2.-1.;
  return w.x*vec3(0.,a.y,a.x)+w.y*vec3(b.x,0.,b.y)+w.z*vec3(c,0.);
}
// Facial colour is placed relative to the authored head, never the camera.
vec3 complexion(vec3 albedo,vec3 p,float fine,float dirt){
  vec3 pt=p-vec3(-.01064,1.60555,.14586);
  vec2 f=vec2(abs(pt.x-.013*pt.y),dot(pt.yz,vec2(.957,.291)));
  float front=smoothstep(.038,.066,dot(pt.yz,vec2(-.291,.957)));
  float cheek=spot(f,vec2(.043,-.016),vec2(.03,.019));
  float bags=spot(f,vec2(.034,.005),vec2(.02,.009));
  float brow=spot(f,vec2(.033,.033+(f.x-.03)*.22-11.*pow(abs(f.x-.034),2.)),vec2(.021,.0038));
  float folds=spot(f,vec2(.016-.36*(f.y+.027),-.043),vec2(.0021,.017));
  float hollow=spot(f,vec2(.059,-.038),vec2(.017,.027));
  float lipY=-.0548-.0018*smoothstep(.009,.027,f.x);
  float lips=spot(f,vec2(.006,lipY),vec2(.018,.005));
  float line=spot(f,vec2(.004,lipY),vec2(.024,.00155));
  float beard=(1.-smoothstep(-.059,-.029,f.y-.024*smoothstep(.039,.067,f.x)))*
     (1.-smoothstep(.064,.084,f.x))*(1.-lips);
  vec3 c=albedo*vec3(.86,.76,.684)*(portrait<2.?.91:1.);
  c*=1.+vec3(.1,-.05,-.062)*cheek*front;
  c*=1.-front*(.25*bags+.27*hollow+.3*folds+.81*brow);
  c=mix(c,vec3(.06,.051,.043),beard*(.31+.135*cos(portrait*2.)+fine*.46+.17*expression.y)*smoothstep(-.035,.021,pt.z));
  c=mix(c,vec3(.223,.066,.044),lips*front*.81);
  c*=1.-.87*line*front;
  return c*(1.+fine*.17-.36*dirt);
}
`
const palette=`
  vec3 p=restPoint;
  vec3 px=dFdx(p),py=dFdy(p);
  float closeUp=1.-smoothstep(.002,.009,max(length(px),length(py)));
  float id=floor(finish.x+.5),contact=finish.y,edge=finish.z;
  float german=mod(portrait,2.);
  vec3 axis=abs(restNormal);
  axis*=axis;axis*=axis;
  axis/=max(dot(axis,vec3(1.)),.0001);
  vec2 uv=p.xy+vec2(.64,.28)*p.z+fieldOffset;
  float fine=dot(axis,vec3(texture2D(earthMap,p.zy*5.8).r,texture2D(earthMap,p.xz*5.8).r,texture2D(earthMap,p.xy*5.8).r))-.5;
  float mottling=texture2D(earthMap,uv*1.29).a;
  float broad=texture2D(earthMap,uv*.39).a;
  float dust=smoothstep(.31,.59,.61*mottling+.39*broad+.19*fine);
  float rough=.86,metal=0.;
  vec3 slope=vec3(0.);
  vec3 c=diffuseColor.rgb;
  if(id==3.){
    c=complexion(c,p,fine,dust);
    if(portrait==1.)c*=vec3(1.04,1.09,1.095);
    if(portrait==2.)c*=vec3(.91,.81,.73);
    contact=mix(contact,1.,.31);
    c*=1.+.16*expression.y;
    rough=.69;
  }else if(id==4.){
    contact=mix(contact,1.,.48);
    // Blink timing varies by soldier. The lid sweeps over the iris in head space.
    vec3 eye=p-vec3(-.01064,1.60555,.14586);
    float x=abs(eye.x-.013*eye.y)-.032;
    float y=dot(eye.yz,vec2(.957,.291))-.0155+.013*eye.x;
    float beat=mod(expression.x+portrait*.26+expression.y*1.73,4.08+.45*expression.y);
    float blink=1.-smoothstep(.018,.112,abs(beat-2.524));
    float line=mix(.0033-16.*x*x,-.0044,blink);
    float lid=smoothstep(line-.0006,line+.0006,y);
    c*=vec3(.56,.53,.49)*(.78+.22*smoothstep(-.0008,.0013,line-y));
    c+=vec3(.19,.164,.125)*spot(vec2(x,y),vec2(-sign(eye.x)*.0017,.0009),vec2(.00082));
    c=mix(c,vec3(.246,.125,.078)*(.68+.2*fine),lid);
    c*=.61+.39*smoothstep(0.,.0011,abs(line-y));
    rough=mix(.34,.78,lid);
  }else if(id==5.){
    c*=vec3(.76,.66,.57)*(1.-.44*dust+.15*fine);
    rough=.72;
  }else if(id==6.){
    metal=.63;
    rough=.51+.19*dust;
    c=c*(.86+.42*mottling)+vec3(.15,.14,.124)*edge*(.26+.73*dust);
  }else if(id==7.){
    rough=.79+.1*dust;
    metal=.16;
    float chip=smoothstep(.53,.67,mottling+.29*fine+.19*edge);
    float paint=smoothstep(.34,.5,.61*broad+.39*mottling+.067*fine);
    if(german>.5){
      // Matte field-grey steel. Keep the visor and the skirt one colour.
      c=vec3(.036,.045,.054)*(.81+.41*broad+.18*mottling+.17*fine);
      c=mix(c,vec3(.133,.126,.103),chip*(.17+.53*edge));
    }else{
      c=mix(vec3(.041,.046,.024),vec3(.105,.102,.048),paint*.74);
      c=mix(c,vec3(.182,.165,.136),chip*.72);
      c*=.81+.39*fine+.52*broad;
    }
    slope=grain(earthMap,p*2.43,axis)*.3*closeUp;
  }else if(id==11.){
    vec3 gunPos=(gunFrame*vec4(p,1.)).xyz;
    float wood=texture2D(earthMap,vec2(gunPos.z*.95,(gunPos.y+gunPos.x*.53)*10.)+.057*broad).a;
    c=c*vec3(1.29,1.24,1.14)*(.65+wood)+vec3(.073,.04,.018)*edge;
    rough=.51+.24*dust;
  }else{
    bool leather=id==8.||id==9.;
    bool canvas=id==10.||id>=14.;
    if(leather){
      rough=.51+.26*dust;
      c=c*(.78+.78*mottling)+vec3(.074,.043,.024)*edge;
      if(closeUp>0.)slope=grain(leatherMap,p*3.14,axis)*.64;
    }else if(canvas){
      c*=mix(vec3(.94,.96,.93),vec3(1.17,1.21,1.31),german);
      if(id==15.)c*=vec3(.69,.7,.63);
      if(p.y<.32)c*=.69+.13*sin(p.y*153.+17.*p.z);
      if(closeUp>0.)slope=grain(canvasMap,p*1.63,axis)*.69;
    }else{
      if(id!=13.){
        vec3 us=id==2.?vec3(.84,.82,.75):vec3(.84,.89,.82);
        vec3 de=id==2.?vec3(.63,.72,.93):vec3(.61,.81,1.01);
        c*=mix(us,de,german);
        if(id==12.)c*=.84;
      }
      if(closeUp>0.)slope=grain(serge,p*1.52,axis)*.87;
      if(id==1.||id==12.){
        float flap=abs(p.x+.016)-.018;
        float thread=1.-smoothstep(.0004,.0015,abs(flap+.003));
        float seam=1.-smoothstep(.0007,.0037,abs(flap));
        if(p.z>.13&&p.y<1.435)c*=1.-.43*seam+.23*thread*step(.23,fract(p.y*182.));
        if(id==12.&&p.y>1.46&&german>.5)c*=.56;
        vec3 arm=(sleeve*vec4(p,1.)).xyz;
        if(arm.x>.042&&german<.5){
          vec2 badge=vec2(arm.z,arm.y-.059);
          float r=length(badge),a=atan(badge.x,-badge.y);
          float star=1.-smoothstep(.014,.016,r*(1.+.39*cos(a*5.)));
          float ring=1.-smoothstep(.001,.0025,abs(r-.031));
          vec3 insignia=mix(vec3(.026,.034,.021),vec3(.32,.262,.121),max(star,ring)*.75);
          c=mix(c,insignia*(1.+.32*fine),1.-smoothstep(.035,.037,r));
          float bars=arm.y-.115-abs(arm.z)*.68;
          if(portrait==0.&&bars>.0&&bars<.045&&abs(arm.z)<.031)
            c=mix(vec3(.029,.041,.027),vec3(.278,.223,.123),step(.49,fract(bars/.015)));
        }
      }
    }
    slope*=closeUp;
    float knee=1.-smoothstep(.016,.106,abs(p.y-.49));
    float soil=1.-smoothstep(.079,.41,p.y)+knee*.77;
    c*=.66+.48*broad+.34*mottling+.19*fine+.25*edge;
    c=mix(c,vec3(.122,.078,.039),soil*(.13+.59*dust));
    c=mix(c,vec3(.246,.195,.127),dust*dust*.168);
    rough=mix(rough,.94,min(1.,soil)*.6);
    c*=1.+.055*expression.y;
    if(id==9.&&german>.5&&p.y>1.444&&p.z>.052){
      c=vec3(.014,.012,.011)*(.82+.24*mottling);
      rough=.86;
    }
  }
  diffuseColor.rgb=c*mix(.18,1.,pow(contact,1.47));
`
