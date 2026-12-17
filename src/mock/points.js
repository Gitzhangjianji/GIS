/**
 * 内置 Mock 数据生成器（确定性伪随机，每次刷新数据一致，便于演示与测试）。
 * 后端接入后本文件可整体删除，接口字段保持同名即可。
 */

// 简易确定性随机（LCG）
function lcg(seed) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const CENTER = [118.0894, 24.4798] // 厦门本岛（思明/湖里一带）WGS84
const DISEASE_TYPES = ['肺结核', '手足口病', '流行性感冒', '感染性腹泻', '登革热']
// 厦门六区主要街道（思明/湖里/海沧/集美/同安/翔安）
const TOWN_LIST = [
  '厦港街道', '梧村街道', '筼筜街道', '莲前街道', '鼓浪屿街道',
  '禾山街道', '殿前街道', '江头街道',
  '嵩屿街道', '集美街道', '大同街道', '新店街道'
]

/** 生成 220 个传染病病例点 */
export function mockDiseasePoints() {
  const rand = lcg(20240001)
  return Array.from({ length: 220 }, (_, i) => {
    const lng = CENTER[0] + (rand() - 0.5) * 0.22
    const lat = CENTER[1] + (rand() - 0.5) * 0.18
    return {
      id: `D${String(i + 1).padStart(5, '0')}`,
      diseaseType: DISEASE_TYPES[Math.floor(rand() * DISEASE_TYPES.length)],
      coord: [Number(lng.toFixed(6)), Number(lat.toFixed(6))],
      address: TOWN_LIST[Math.floor(rand() * TOWN_LIST.length)] + `${Math.floor(rand() * 200) + 1}号`,
      cases: Math.floor(rand() * 8) + 1,
      weight: Number((0.3 + rand() * 0.7).toFixed(2)), // 热力权重
      reportTime: `2026-12-${String(Math.floor(rand() * 9) + 1).padStart(2, '0')}`
    }
  })
}

/** 病例详情（模拟异步接口，随机延迟用于验证弹窗竞态处理） */
export function mockDiseaseDetail(id) {
  const rand = lcg(Number(id.replace(/\D/g, '')) + 7)
  return {
    病例编号: id,
    病种: DISEASE_TYPES[Math.floor(rand() * DISEASE_TYPES.length)],
    病例数: Math.floor(rand() * 8) + 1,
    报告日期: `2026-12-${String(Math.floor(rand() * 9) + 1).padStart(2, '0')}`,
    接触史: rand() > 0.5 ? '有聚集性接触' : '无明确接触史',
    报告单位: '厦门市疾病预防控制中心',
    处置状态: rand() > 0.4 ? '已流调' : '随访中'
  }
}

const FACILITY_TYPES = ['hospital', 'cdc', 'emergency']
const FACILITY_NAME = { hospital: '人民医院', cdc: '疾控中心', emergency: '急救站' }

/** 生成 28 个医疗机构资源点 */
export function mockFacilities() {
  const rand = lcg(20240002)
  return Array.from({ length: 28 }, (_, i) => {
    const type = FACILITY_TYPES[i % 3]
    return {
      id: `F${String(i + 1).padStart(4, '0')}`,
      name: `${TOWN_LIST[i % TOWN_LIST.length].slice(0, 2)}${FACILITY_NAME[type]}`,
      type,
      coord: [
        Number((CENTER[0] + (rand() - 0.5) * 0.2).toFixed(6)),
        Number((CENTER[1] + (rand() - 0.5) * 0.16).toFixed(6))
      ],
      beds: Math.floor(rand() * 800) + 50,
      staff: Math.floor(rand() * 300) + 20,
      supplies: { 防护服: Math.floor(rand() * 500), 口罩: Math.floor(rand() * 5000), 疫苗: Math.floor(rand() * 800) }
    }
  })
}

export function mockFacilityDetail(id) {
  const rand = lcg(Number(id.replace(/\D/g, '')) + 13)
  return {
    机构编号: id,
    开放床位: Math.floor(rand() * 800) + 50,
    在岗医护: Math.floor(rand() * 300) + 20,
    应急队伍: `${Math.floor(rand() * 6) + 1} 支`,
    值班电话: '0592-' + String(Math.floor(rand() * 90000000) + 10000000)
  }
}

/** 生成一条人员巡检轨迹（WGS84 点序列，沿东西方向带正弦摆动） */
export function mockTrackRoute() {
  const points = []
  for (let i = 0; i < 40; i++) {
    const t = i / 39
    points.push([
      Number((CENTER[0] - 0.12 + t * 0.24).toFixed(6)),
      Number((CENTER[1] + Math.sin(t * Math.PI * 3) * 0.03).toFixed(6))
    ])
  }
  return points
}

/** 实时轨迹模拟：基于上一位置产生下一个点 */
export function nextRealtimePoint(prev, index) {
  const t = (index % 60) / 60
  return [
    Number((prev[0] + 0.0012 + Math.cos(t * Math.PI * 2) * 0.0004).toFixed(6)),
    Number((prev[1] + Math.sin(t * Math.PI * 2) * 0.0008).toFixed(6))
  ]
}
