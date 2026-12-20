// Prepare the standalone cartographic comparison for the offline edition.
import {writeFileSync} from 'node:fs'
import {streets,railways,plazas,shore,crossings} from '../src/stalingrad-map.js'
import {houses,sites} from '../src/world.js'
const path=points=>points.map(([x,z])=>Math.round(x)+','+Math.round(z)).join(' ')
const layers=[
  streets.map(s=>'<polyline points="'+path(s.points)+'" stroke="'+(s.width>=29?'#b53c23':'#236267')+'" stroke-width="'+s.width*.58+'"/>'),
  railways.map(p=>'<polyline points="'+path(p)+'" stroke="#332b28" stroke-width="9" stroke-dasharray="18 6"/>'),
  crossings.map(c=>'<g transform="translate('+c.x+' '+c.z+')" stroke="#ffe6bf" stroke-width="6"><circle r="16" fill="#8e301d"/><path d="M-7 -7L7 7M-7 7L7 -7"/></g>'),
  plazas.map(p=>'<rect x="'+(p.x-p.w/2)+'" y="'+(p.z-p.h/2)+'" width="'+p.w+'" height="'+p.h+'" fill="#cc9b39" fill-opacity=".65"/>')
].flat().join('\n')
const blocks=houses.map(b=>'<rect transform="translate('+Math.round(b.x)+' '+Math.round(b.z)+') rotate('+Math.round(b.angle*180/Math.PI)+')" x="'+(-b.w/2)+'" y="'+(-b.h/2)+'" width="'+b.w+'" height="'+b.h+'" fill="'+['#40352b','#80614b','#ad9171'][b.stage]+'"/>').join('\n')
const labels=sites.map((b,i)=>'<g transform="translate('+b.x+' '+b.z+')"><circle r="45" fill="#202c27" stroke="#f5e6bd" stroke-width="5"/><text font-size="52" font-weight="bold" fill="white" text-anchor="middle" y="17">'+(i+1)+'</text></g>').join('')
const bank=Array.from({length:121},(_,i)=>[shore(i*20-1200),i*20-1200])
writeFileSync('docs/plano.html',`<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Stalingrado · Del plano al escenario</title>
<style>
*{box-sizing:border-box}body{background:#1f2926;color:#ede6d5;margin:3vw auto;width:min(1200px,93vw);font:16px/1.5 system-ui}
main{display:grid;grid-template-columns:minmax(0,1fr) 285px;gap:30px}h1{font:normal 42px Georgia;margin:.15em 0 .6em}
small,strong,a{color:#e5c384}svg{width:100%;background:#e3d7bc;display:block}#paper{filter:sepia(.15)}
button{cursor:pointer;padding:9px 14px;background:#364540;color:inherit;border:0;border-radius:3px;font:inherit;font-size:14px}
button[aria-pressed=true]{color:#162c26;background:#edce93}nav{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
p{margin:0 0 1em}aside{font-size:15px}ol{padding-left:1.3em}li{margin-bottom:6px}footer{color:#bbb8a9;font-size:13px;margin:16px 0}
@media(max-width:820px){main{grid-template-columns:1fr}}
</style>
<small>FRENTE DEL RÍO　 /　 CARTOGRAFÍA</small>
<h1>Stalingrado, otoño de 1942</h1>
<main><section>
<nav><button>Plano de 1942</button><button>Superponer calles</button><button>Escenario jugable</button></nav>
<svg viewBox="-1800 -1200 3600 2400" role="img" aria-label="Sector central junto al Volga">
<image id="paper" href="stalingrad-sud.jpg" width="1098" height="1130" transform="scale(5 4.4) translate(-460 -380)"/>
<g id="city"><polygon points="${path([...bank,[1800,1200],[1800,-1200]])}" fill="#6a888c"/>${blocks}</g>
<g id="roads" fill="none" stroke-linecap="round" stroke-linejoin="round">${layers}${labels}</g>
</svg>
</section><aside>
<strong>De la estación al Volga</strong>
<ol><li>Plaza del 9 de Enero</li><li>Estación Stalingrado I</li><li>Plaza de los Combatientes Caídos</li></ol>
<p>Busca la curva del ferrocarril y las diagonales al sur de la estación. El rojo marca las avenidas, el verde las calles y el trazo negro las vías. Las cruces señalan los pasos a nivel. Los números indican objetivos de la misión.</p>
<p>Giramos el recorte para situar el Volga a la derecha. El negro indica dónde termina la hoja. Usamos una reconstrucción posterior para extender el sector norte.</p>
<p>El juego comprime distancias, ajusta los cruces a 90° y adapta las plazas y la ribera. Las parcelas, los callejones menores y los daños son interpretaciones para la partida.</p>
<a href="../index.html">Abrir la misión →</a>
</aside></main>
<footer>Estado Mayor alemán, <a href="https://commons.wikimedia.org/wiki/File:1942_German_map_of_Stalingrad.jpg">Stalingrad-Süd</a>, octubre de 1942, 1:25 000. Library of Congress, G7064.V6S7 1942 .G4. Dominio público. Referencia complementaria para el norte, <a href="https://commons.wikimedia.org/wiki/File:Stalingrad-Mitte.png">Stalingrad-Mitte</a>.</footer>
<script>
const modes=document.querySelectorAll('button')
function select(i){
  modes.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  document.querySelector('#paper').style.display=i===2?'none':''
  document.querySelector('#city').style.display=i===2?'':'none'
  document.querySelector('#roads').style.opacity=[0,.8,1][i]
}
modes.forEach((b,i)=>b.onclick=()=>select(i))
select(1)
</script></html>`)
