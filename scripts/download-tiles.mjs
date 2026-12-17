/**
 * 离线瓦片下载器（零依赖，Node 18+ 全局 fetch）。
 *
 * 用法：
 *   node scripts/download-tiles.mjs                         # 默认下载厦门道路层 z8-z14
 *   node scripts/download-tiles.mjs --layer=road --min=8 --max=14
 *   node scripts/download-tiles.mjs --layer=satellite --min=8 --max=13
 *   node scripts/download-tiles.mjs --layer=annotation --min=8 --max=14
 *
 * 特性：XYZ 范围按 bbox 自动计算、固定并发池、失败指数退避重试、
 * 已存在文件自动跳过（可中断重跑）、输出目录与 useOlMap.js 离线约定一致。
 *
 * 合规提示：仅限内网疾控项目离线部署使用，请遵守高德地图服务条款，勿公开分发瓦片数据。
 */
import { mkdirSync, existsSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/* ---------------- 参数解析 ---------------- */

function arg(name, def) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.split('=')[1] : def
}
const LAYER = arg('layer', 'road')
const MIN_Z = Number(arg('min', 8))
const MAX_Z = Number(arg('max', 14))

// 厦门六区外扩范围（WGS84/GCJ02 经纬度在切片计算上差异可忽略，bbox 本身留了余量）
const BBOX = [117.85, 24.35, 118.45, 24.95]

/** 各图层对应的高德瓦片模板（与 useOlMap.js 在线分支保持同一数据源，坐标系一致） */
const LAYER_CONF = {
  road: {
    hosts: ['webrd01', 'webrd02', 'webrd03', 'webrd04'],
    query: 'lang=zh_cn&size=1&scale=1&style=8',
    ext: 'png'
  },
  satellite: {
    hosts: ['webst01', 'webst02', 'webst03', 'webst04'],
    query: 'style=6',
    ext: 'jpg'
  },
  annotation: {
    hosts: ['webst01', 'webst02', 'webst03', 'webst04'],
    query: 'style=8',
    ext: 'png'
  }
}

const conf = LAYER_CONF[LAYER]
if (!conf) {
  console.error(`未知图层 ${LAYER}，可选：${Object.keys(LAYER_CONF).join(', ')}`)
  process.exit(1)
}
const OUT_DIR = join(ROOT, 'public', 'tiles', LAYER)

/* ---------------- XYZ 切片范围 ---------------- */

const lonToX = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z)
const latToY = (lat, z) =>
  Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z)

const tasks = []
for (let z = MIN_Z; z <= MAX_Z; z++) {
  const x0 = lonToX(BBOX[0], z)
  const x1 = lonToX(BBOX[2], z)
  const y0 = latToY(BBOX[3], z) // 纬度越大 y 越小
  const y1 = latToY(BBOX[1], z)
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      tasks.push({ z, x, y })
    }
  }
}

/* ---------------- 并发下载 ---------------- */

const CONCURRENCY = 10
const RETRY = 3
let done = 0
let skipped = 0
let failed = []
let bytes = 0

function tileUrl({ z, x, y }) {
  const host = conf.hosts[Math.floor(Math.random() * conf.hosts.length)]
  return `https://${host}.is.autonavi.com/appmaptile?${conf.query}&x=${x}&y=${y}&z=${z}`
}

async function downloadOne(task) {
  const file = join(OUT_DIR, String(task.z), String(task.x), `${task.y}.${conf.ext}`)
  if (existsSync(file) && statSync(file).size > 0) {
    skipped++
    return
  }
  let lastErr
  for (let attempt = 1; attempt <= RETRY; attempt++) {
    try {
      const res = await fetch(tileUrl(task), {
        headers: {
          // 模拟浏览器请求，降低被网关拦截概率
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
          Referer: 'https://console.amap.com/'
        }
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 100) throw new Error('响应体过小，疑似异常瓦片')
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, buf)
      bytes += buf.length
      return
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 300 * 2 ** attempt)) // 指数退避
    }
  }
  failed.push({ ...task, reason: lastErr.message })
}

async function run() {
  console.log(`图层=${LAYER} 层级=z${MIN_Z}~z${MAX_Z} 待处理=${tasks.length} 并发=${CONCURRENCY}`)
  const startedAt = Date.now()
  for (let i = 0; i < tasks.length; i += CONCURRENCY) {
    await Promise.all(tasks.slice(i, i + CONCURRENCY).map(downloadOne))
    done = Math.min(i + CONCURRENCY, tasks.length)
    if (done % 100 < CONCURRENCY || done === tasks.length) {
      console.log(`进度 ${done}/${tasks.length}（${((done / tasks.length) * 100).toFixed(1)}%）`)
    }
  }
  const secs = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log('------------------------------')
  console.log(`完成：新下载 ${done - skipped - failed.length}，跳过已存在 ${skipped}，失败 ${failed.length}`)
  console.log(`新增体积 ${(bytes / 1024 / 1024).toFixed(1)} MB，耗时 ${secs}s，目录 ${OUT_DIR}`)
  if (failed.length) {
    console.log('失败明细（可直接重跑本命令，已下载文件会跳过）：')
    failed.slice(0, 20).forEach((f) => console.log(`  z${f.z}/${f.x}/${f.y} ${f.reason}`))
    process.exitCode = 1
  }
}

run()
