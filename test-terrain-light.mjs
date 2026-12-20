import assert from 'node:assert/strict'
import {Mesh,PlaneGeometry} from 'three'
import {terrainLight} from './src/terrain-light.js'
import {sunBearing} from './src/daylight.js'

function field(height){
  const plane=new PlaneGeometry(60,60,60,60)
  const p=plane.attributes.position
  for(let i=0;i<p.count;i++)p.setZ(i,height(p.getX(i),-p.getY(i)))
  plane.computeVertexNormals()
  const mesh=new Mesh(plane)
  terrainLight(mesh)
  assert(mesh.material.vertexColors)
  assert(plane.attributes.color.array.every(v=>v>0&&v<1.5))
  return mesh
}
const middle=mesh=>mesh.geometry.attributes.color.getY(30*61+30)
const flat=field(()=>0)
assert.equal(middle(flat),1)
assert.equal(middle(field(()=>25)),1)
assert(!flat.castShadow)
const slope=(x,z)=>.18*(x*sunBearing.x+z*sunBearing.z)
assert(middle(field(slope))<1)
assert(middle(field((x,z)=>-slope(x,z)))>1)
const basin=(x,z)=>Math.max(0,Math.hypot(x,z)-4)*.25
assert(middle(field(basin))<.9)
assert(middle(field((x,z)=>-basin(x,z)))>1)

// The shadow pass should submit just the lee side of this ridge.
// The main draw still needs every triangle, with its original winding.
const ridge=field((x,z)=>-2*Math.abs(z))
assert(ridge.castShadow)
const g=ridge.geometry
ridge.onBeforeShadow()
assert.equal(g.drawRange.count,g.index.count/2)
const triangles=new Set()
for(let i=0;i<g.index.count;i+=3){
  const [a,b,c]=g.index.array.subarray(i,i+3)
  triangles.add([a,b,c].join())
  assert((b-a===61&&c-a===1)||(b-a===1&&c-a===-60))
  assert.equal(g.attributes.position.getY(a)+g.attributes.position.getY(b)+g.attributes.position.getY(c)<0,i<g.drawRange.count)
}
assert.equal(triangles.size,g.index.count/3)
ridge.onAfterShadow()
assert.equal(g.drawRange.count,Infinity)
console.log('Terreno llano, pendientes, hondonadas, crestas y sombras verificadas.')
