// node:test also runs as a library, without spawning a worker per file on Node 20.
import { readdirSync } from 'node:fs'
const root = new URL('../test/', import.meta.url)
const files = readdirSync(root).filter(s => s.endsWith('.test.js')).sort()
if (!files.length) throw Error('No tests found')
for (const file of files) await import(new URL(file, root))
