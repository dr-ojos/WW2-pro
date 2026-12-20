import * as T from 'three'

// Unity Labs Paris, CC0. esbuild embeds the sheets, including in the offline build.
// Keep the authored display values until after interpolation and exposure grading.
export function sheet(url){
  if(typeof document==='undefined')return null
  const t=new T.TextureLoader().load(url)
  t.premultiplyAlpha=true
  return t
}

// TGA sequences run left to right from the top. Fade the last few texels
// inside each cell so mipmapped neighbours cannot leave a rectangular seam.
export const flipbook=`
  vec4 cell(sampler2D atlas,vec2 grid,vec2 uv,float frame){
    vec2 tile=vec2(mod(frame,grid.x),grid.y-1.-floor(frame/grid.x));
    return texture2D(atlas,(tile+uv)/grid);
  }
  vec4 sequence(sampler2D atlas,vec2 grid,vec2 uv,float frame){
    float a=floor(frame),b=mod(a+1.,grid.x*grid.y);
    vec2 edge=min(uv,1.-uv);
    float border=smoothstep(.008,.055,min(edge.x,edge.y));
    vec4 rgba=mix(cell(atlas,grid,uv,a),cell(atlas,grid,uv,b),fract(frame));
    return vec4(rgba.rgb/max(.004,rgba.a),rgba.a*border);
  }
`
