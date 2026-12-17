/**
 * 生成离线瓦片占位图（256x256 PNG，零依赖）。
 * 用途：内网瓦片尚未铺设或请求 404 时，OL tileLoadFunction 回退到此图，
 * 避免控制台持续报错和地图红块；边框线便于在调试时辨认瓦片网格。
 *
 * 运行：node scripts/gen-placeholder-tile.mjs
 * 输出：public/tiles/placeholder.png
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SIZE = 256
const FILL = [235, 238, 242] // 浅灰底
const BORDER = [180, 186, 194] // 网格边框
const BORDER_WIDTH = 2

// 原始像素数据：每行首字节是 PNG filter type（0=None）
const rowBytes = SIZE * 3
const raw = Buffer.alloc((rowBytes + 1) * SIZE)
for (let y = 0; y < SIZE; y++) {
  const rowStart = y * (rowBytes + 1)
  raw[rowStart] = 0
  for (let x = 0; x < SIZE; x++) {
    const onBorder = x < BORDER_WIDTH || y < BORDER_WIDTH || x >= SIZE - BORDER_WIDTH || y >= SIZE - BORDER_WIDTH
    const [r, g, b] = onBorder ? BORDER : FILL
    const p = rowStart + 1 + x * 3
    raw[p] = r
    raw[p + 1] = g
    raw[p + 2] = b
  }
}

/* ---- 最小 PNG 编码器：签名 + IHDR + IDAT + IEND ---- */

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 2 // color type: truecolor RGB
ihdr[10] = 0 // compression
ihdr[11] = 0 // filter
ihdr[12] = 0 // interlace

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
])

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'tiles', 'placeholder.png')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, png)
console.log(`占位瓦片已生成：${out}（${png.length} 字节）`)
