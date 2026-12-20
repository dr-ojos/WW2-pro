import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

// Build a fresh archive so older exports cannot contribute stale files.
const files = [
  'index.html', 'frente.js', 'style.css', 'README.md', 'MOTION.md', 'LICENSE-three.txt',
  'vendor/muster/LICENSE', 'vendor/ez-tree/LICENSE', 'vendor/ez-tree/TEXTURES.md',
  'docs/derrumbe.jpg', 'docs/cableado.jpg', 'docs/vereda.jpg', 'docs/antes.jpg', 'docs/despues.jpg',
  'docs/galeria.jpg', 'docs/torre.jpg', 'docs/camion.jpg', 'docs/blindado.jpg',
  'docs/plano.html', 'docs/avenida.jpg', 'docs/ruinas.jpg', 'docs/stalingrad-sud.jpg', 'docs/patio.jpg', 'docs/paso.jpg', 'docs/barrios.jpg', 'docs/interior.jpg',
  'docs/stalingrado.jpg', 'docs/plaza.jpg', 'docs/enero.jpg', 'docs/estacion.jpg', 'docs/parque-movil.jpg', 'docs/tripulacion.jpg', 'docs/transporte.jpg', 'docs/proporcion.jpg'
]
const name = 'Frente-del-Rio.zip'
const dir = mkdtempSync('.portable-')
try {
  const output = join(dir, name)
  // Another local build can replace frente.js while zip is reading it.
  // Check the exact snapshot being delivered before replacing the last export.
  for (const file of files) {
    const target = join(dir, file)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(file, target)
  }
  execFileSync(process.execPath, ['--check', 'frente.js'], { cwd: dir, stdio: 'inherit' })
  execFileSync('zip', ['-q', name, ...files], { cwd: dir, stdio: 'inherit' })
  execFileSync('unzip', ['-t', output], { stdio: 'inherit' })
  renameSync(output, name)
  console.log(name)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
