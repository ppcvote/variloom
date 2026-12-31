import { deflateSync } from 'node:zlib'
import { hash } from './recipe.js'

function chunk(type, bytes) {
  const body = Buffer.concat([Buffer.from(type), bytes])
  let crc = 0xffffffff
  for (const b of body) {
    crc ^= b
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  const length = Buffer.alloc(4), checksum = Buffer.alloc(4)
  length.writeUInt32BE(bytes.length)
  checksum.writeUInt32BE(~crc >>> 0)
  return Buffer.concat([length, body, checksum])
}

// The four swatches belong to individual traits. Shared traits keep their
// colors in later generations. A repeated quarter circle forms the motif.
export function mock({ axes, prompt }) {
  const traits = Object.entries(axes)
  const colors = Array.from({ length: 4 }, (_, i) =>
    Buffer.from(hash([traits[i % traits.length], i]), 'hex').subarray(0, 3).map(c => 32 + c * 0.78))
  const pattern = Buffer.from(hash(prompt), 'hex')
  const size = 240
  const raw = Buffer.alloc(size * (1 + size * 3))
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = Math.floor(x / 60), row = Math.floor(y / 60)
      const rot = pattern[(col % 2) + (row % 2) * 2]
      const a = rot & 1 ? x % 60 : 59 - x % 60
      const b = rot & 2 ? y % 60 : 59 - y % 60
      const r = a * a + b * b
      const index = r < 324 ? 0 : r < 1764 ? 1 : r < 3600 ? 2 : 3
      raw.set(colors[(index + row + col) % 4], y * (1 + size * 3) + 1 + x * 3)
    }
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'), chunk('IHDR',header),
    chunk('IDAT',deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

export function imageType(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 24) throw Error('Missing image bytes')
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.subarray(-8).toString('hex') === '49454e44ae426082') return 'png'
  if (bytes.readUInt16BE() === 0xffd8 && bytes.readUInt16BE(bytes.length - 2) === 0xffd9) return 'jpg'
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' &&
      bytes.readUInt32LE(4) === bytes.length - 8) return 'webp'
  throw Error('Expected PNG, JPEG or WebP image bytes')
}
