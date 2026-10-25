// Menjalankan backend (port 4000) dan frontend (port 5173) sekaligus
import { spawn } from 'node:child_process'

const procs = [
  ['api', ['--prefix', 'server', 'run', 'dev']],
  ['web', ['run', 'dev:web']],
].map(([name, args]) => {
  const p = spawn('npm', args, { shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
  const tag = name === 'api' ? '\x1b[33m[api]\x1b[0m ' : '\x1b[36m[web]\x1b[0m '
  for (const stream of [p.stdout, p.stderr]) {
    stream.on('data', (d) => process.stdout.write(d.toString().replace(/^(?=.)/gm, tag)))
  }
  p.on('exit', (code) => {
    console.log(`${tag}exited with code ${code}`)
    procs.forEach((x) => x.kill())
    process.exit(code ?? 0)
  })
  return p
})

process.on('SIGINT', () => procs.forEach((p) => p.kill()))
