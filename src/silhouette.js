import * as T from 'three'

// Draw units after opaque scenery. Depth failures count hidden fragments,
// while any visible surface writes 255. Saturating increments keep that
// value even if the back of the same model is drawn later.
export function markUnit(root,u){
  function before(renderer,scene,camera,geometry,m){
    m.stencilWrite=true
    m.stencilRef=255
    m.stencilZPass=T.ReplaceStencilOp
    m.stencilZFail=!u.team&&u.hp?T.IncrementStencilOp:T.KeepStencilOp
  }
  function after(renderer,scene,camera,geometry,m){
    // Vehicle materials can also appear in the workshop and emplacements.
    m.stencilWrite=false
    m.stencilRef=0
    m.stencilZPass=m.stencilZFail=T.KeepStencilOp
  }
  root.traverse(o=>{
    if(!o.isMesh||o.material.transparent||!o.material.depthWrite)return
    o.renderOrder=5
    o.onBeforeRender=before
    o.onAfterRender=after
  })
}

export function silhouettes(scene){
  const screen=new T.PlaneGeometry(2,2)
  function pass(order,params){
    const mat=new T.ShaderMaterial({
      depthTest:false,depthWrite:false,stencilWrite:true,
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'void main(){gl_FragColor=vec4(.18,1.,.43,.73);}',
      ...params
    })
    const quad=new T.Mesh(screen,mat)
    quad.frustumCulled=false
    quad.renderOrder=order
    scene.add(quad)
  }
  // Clear visible samples, then tint the remaining mask once, regardless
  // of how many armour plates, limbs or overlapping meshes were hidden.
  pass(6,{stencilFunc:T.EqualStencilFunc,stencilRef:255,stencilZPass:T.ZeroStencilOp,colorWrite:false})
  pass(7,{stencilFunc:T.NotEqualStencilFunc,blending:T.CustomBlending,
    blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor})
}
