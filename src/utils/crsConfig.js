/**
 * 底图坐标系配置（离线部署关键开关）。
 *
 * 离线瓦片有两种常见来源，决定了业务 WGS84 点位是否需要做火星偏移：
 * - GCJ02（默认）：从高德/谷歌中国系下载的瓦片包，切片本身带火星偏移，
 *   业务点必须 WGS84 -> GCJ02 才能与底图对齐。
 * - WGS84：基于 OpenStreetMap/OpenMapTiles 开源数据自建的瓦片，
 *   切片无加密偏移，业务点直接投影即可，再转反而错位。
 *
 * 由 .env 的 VITE_TILE_CRS 控制，构建期固化。
 */
export const TILE_CRS = import.meta.env?.VITE_TILE_CRS === 'WGS84' ? 'WGS84' : 'GCJ02'
