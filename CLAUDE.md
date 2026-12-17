# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

厦门市疾控中心业务地图模块：Vue 3 + 原生 OpenLayers 9，**默认离线内网部署**（本地 XYZ 瓦片，
无外网依赖），外网环境可切高德在线瓦片。地图库固定 OpenLayers，
不要引入 MapLibre/Leaflet/Cesium 或重型 GIS 封装框架。业务城市为厦门（adcode 350200，六区）。

## 常用命令

```bash
npm install
npm run dev        # Vite 开发服务器，端口 5173
npm run build      # 生产构建（同时承担编译校验职责，工程无 lint/test 脚本）
npm run preview    # 预览构建产物
```

工程没有测试框架与 lint。验证纯函数（坐标转换、polyline 解析等）用临时 Node ESM 脚本：
`node --input-type=module -e "import { x } from './src/utils/...js'; ..."`，不要为此引入测试框架，
除非用户明确要求。

## 环境变量（.env，模板见 .env.example）

- `VITE_TILE_SOURCE`：底图模式，`offline`（默认，内网本地瓦片）/ `amap`（仅外网在线瓦片）
- `VITE_OFFLINE_TILE_BASE`：离线瓦片基路径，默认 `/tiles`（public/tiles，构建后在 dist/tiles）
- `VITE_TILE_CRS`：离线瓦片坐标系，`GCJ02`（高德/谷歌中国系瓦片，默认）/ `WGS84`（OSM 自建系）
- `VITE_USE_MOCK`：业务数据（病例点/机构/轨迹/统计）Mock 与真实后端开关，默认 true
- `VITE_DISTRICT_SOURCE`：行政区边界源，`mock`（内网默认）/ `amap`（高德 REST，仅外网且需 Key）
- `VITE_AMAP_KEY` / `VITE_AMAP_BASE`：仅外网模式使用；内网部署保持留空/mock，代码不得强依赖它们
- `VITE_API_BASE`：自有后端 axios baseURL，默认 `/api`（Vite 代理已预留）

## 架构：分层与数据流

```
views/MapView.vue        唯一装配点：OlMap @ready 后按序实例化所有 composable，Promise.allSettled 加载数据
components/              纯 UI 面板/弹窗，不直接持有 OL 核心对象（通过 props 接收 composable 实例）
composables/useXxxLayer  一个业务图层一个 composable，所有 OL 交互事件在其内部注册
api/                     axios 接口层 + 高德适配层，Mock/后端差异只允许出现在这一层
utils/                   坐标转换、几何、色带，纯函数
layers/styles.js         全部 OL 样式集中管理并按 key 缓存
```

新增业务图层的固定套路：写 `useXxxLayer.js`（内部 `manager.register`）→ 在 `MapView#onReady`
实例化 → 图层面板自动获得显隐/透明度/排序能力，无需改 LayerPanel。

## 必须遵守的架构约定

### 1. 坐标转换是红线，统一收口且受底图 CRS 开关控制

- 业务点位和自有后端 GeoJSON 固定 **WGS84**；底图可能是 GCJ02（高德系离线瓦片，默认）
  或 WGS84（OSM 自建瓦片），由 `utils/crsConfig.js` 的 `VITE_TILE_CRS` 在构建期固化。
- 业务代码禁止直接调 `ol/proj` 的 `fromLonLat/toLonLat`，只能走 `utils/geo.js` 的
  `wgsToMap / mapToWgs / toTileCrs / fromTileCrs`，是否做火星偏移全部收口在该文件。
- `useDistrict.loadData` 比较数据源 CRS（未标记按 WGS84；`amapDistrict.js` 标记 GCJ02）
  与 `TILE_CRS`，**不一致才转换**。改动这条链路时保留该比较逻辑，避免双重偏移或该转不转。
- 缓冲区必须在 WGS84 经纬度上用 `Polygon.circular` 按球面米计算（`bufferRingsWgs`），
  再按 `TILE_CRS` 决定环坐标是否转换；先转中心点再画圆会让半径混入偏移误差。

### 2. 离线瓦片约定

- 瓦片目录固定 XYZ 结构 `tiles/{road,satellite,annotation}/{z}/{x}/{y}.{png|jpg}`，
  `useOlMap.js` 的 `tileLoadFunction` 在瓦片加载失败时（404 或 SPA 回退 HTML 解码失败）
  回退 `tiles/placeholder.png`（由 `scripts/gen-placeholder-tile.mjs` 零依赖生成），改动加载逻辑时保留回退。
- 仓库已内置厦门道路层 z8-z14 瓦片（`public/tiles/road`，npm 脚本 `tiles:road`，
  下载器在 `scripts/download-tiles.mjs`，bbox/层级在脚本顶部配置）；补层级或影像层用同一脚本，
  不要新写下载逻辑。瓦片只铺到 z14，地图 maxZoom=18，超出层级显示占位图是预期行为。
- 离线同源模式**不要设置 crossOrigin**（无 CORS 头的内网瓦片服务器会因此加载失败）；
  只有 amap 在线模式保留 `crossOrigin:'anonymous'`。
- 新增任何外网 URL（在线瓦片、REST、CDN 资源）都违背离线部署目标，默认不允许；
  外网能力只能作为 `VITE_TILE_SOURCE=amap` 等显式开关下的可选分支。

### 3. 数据源切换只在 api 层解决

`api/mapData.js` 是 Mock / 高德 / 自有后端的唯一分叉点，组件与 composable 只认函数签名。
边界与业务统计刻意解耦：高德只提供边界几何，病例/机构/床位数字始终走 `getDistrictStats()`
（自有口径），按 `adcode` 在 `useDistrict` 内合并。改接口契约时同步更新 README 的接口表。

### 4. 弹窗竞态模式（useMapPopup.js）

要素详情是异步请求，快速连续点击靠两道防线保证无残留：
单调递增序列号 `seq`（回调时 `mySeq !== seq` 直接丢弃）+ `AbortController` 中断在途请求。
`close()` 也推进 seq。新增任何弹窗类交互必须复用 `popup.open({ id, coordinate, title, fetcher })`，
不要另起请求逻辑。详情接口返回任意键值对象，MapPopup 通用表格直接渲染。

### 5. OL 与 Vue 响应式的边界

- OL 的 Map/Layer/Source 等类实例存入 Vue 响应式结构时必须 `markRaw`（图层管理器已处理），
  地图实例本身用 `shallowRef` 承载；不要把 OL 对象放进 `ref/reactive` 深度代理。
- 样式函数每帧执行，Style 对象必须经 `layers/styles.js` 的缓存工厂获取，禁止在 style function 内 new。
- 聚合：Cluster 源包裹原始 VectorSource；**Heatmap 只能接原始点源**，接 Cluster 源会只剩簇心且权重错乱。
- 行政区选中高亮通过 `selectedId` ref + `layer.changed()` 触发样式重算，不要替换整个图层。

### 6. 地图事件仲裁

- 缓冲区绘制模式是独占交互：各图层 click/pointermove 先查 `isBlocked()`（读 buffer.state.drawMode），
  为真时直接 return，且不得改光标样式（绘制期保持 crosshair）。
- 事件解绑用 `ol/Observable` 的 `unByKey`，不要用 `map.un`。
- 点图层（病例/机构）优先于行政区面响应点击：useDistrict 命中前先检查 guardLayers。
- `MapView` 用 `Promise.allSettled` 加载数据，单源失败（如高德 Key 缺失）只缺一个图层，控制台报错即可。
