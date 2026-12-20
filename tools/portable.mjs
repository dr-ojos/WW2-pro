import { execFileSync } from 'node:child_process'
import { mkdtempSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'

// Build a fresh archive so older exports cannot contribute stale files.
const files = [
  'index.html', 'frente.js', 'style.css', 'README.md', 'LICENSE-three.txt',
  'vendor/muster/LICENSE', 'vendor/ez-tree/LICENSE', 'vendor/ez-tree/TEXTURES.md',
  'docs/despliegue.jpg', 'docs/aldea.jpg', 'docs/escala.jpg', 'docs/personal.jpg', 'docs/posicion.jpg'
]
const name = 'Frente-del-Rio.zip'
const dir = mkdtempSync('.portable-')
try {
  const output = join(dir, name)
  execFileSync('zip', ['-q', output, ...files], { stdio: 'inherit' })
  execFileSync('unzip', ['-t', output], { stdio: 'inherit' })
  renameSync(output, name)
  console.log(name)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
