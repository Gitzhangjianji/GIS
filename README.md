# 厦门市疾控中心业务地图模块（Vue3 + OpenLayers · 离线内网部署）

面向厦门市疾控中心业务场景：传染病点位分布与热力、医疗机构资源、应急缓冲区分析、
行政区 choropleth 统计（厦门六区）、轨迹监控回放、图层管理一体化的 WebGIS 工程骨架。
**默认离线模式**：底图走本地瓦片目录，无任何外网依赖，可直接部署进医院内网；
外网环境下也可切换回高德在线瓦片与高德行政区 REST。

## 一、目录结构

```
GIS/
├── index.html
├── package.json
├── vite.config.js              # @ 别名、/api 与 /amap 代理
├── .env.example                # 环境变量模板（复制为 .env 使用）
├── scripts/
│   └── gen-placeholder-tile.mjs# 零依赖生成瓦片占位图（public/tiles/placeholder.png）
├── public/
│   └── tiles/                  # 离线瓦片部署目录（结构见第三章），构建时原样拷贝
└── src/
    ├── main.js
    ├── App.vue
    ├── styles/index.css
    ├── api/
    │   ├── request.js          # axios 实例（支持 AbortSignal）
    │   ├── mapData.js          # 业务接口层（Mock/后端/高德源开关）
    │   └── amapDistrict.js     # 高德行政区域查询适配（仅外网模式，polyline -> GeoJSON）
    ├── utils/
    │   ├── coordTransform.js   # WGS84 <-> GCJ02 算法 + GeoJSON 深转换
    │   ├── crsConfig.js        # 底图坐标系开关 VITE_TILE_CRS（离线瓦片来源决定）
    │   ├── geo.js              # 统一坐标收口、球面缓冲区、包围盒
    │   └── color.js            # 分级断点 + 色带插值
    ├── layers/
    │   └── styles.js           # 全部 OL 样式（带缓存）与分类 SVG 图标
    ├── composables/            # 一个业务图层一个 composable
    │   ├── useOlMap.js         # 地图初始化 + 离线/在线双模式瓦片
    │   ├── useLayerManager.js  # 图层注册、显隐、透明度、层级排序
    │   ├── useMapPopup.js      # Overlay 弹窗 + 请求序列号竞态控制
    │   ├── useDiseaseLayer.js  # 传染病聚合点位（Cluster）
    │   ├── useHeatLayer.js     # 热力图（复用原始点源）
    │   ├── useFacilityLayer.js # 医院/疾控/急救分类图标
    │   ├── useBuffer.js        # 球面缓冲区绘制与清除
    │   ├── useDistrict.js      # 行政区 GeoJSON + 分级着色 + 选中
    │   └── useTrack.js         # 轨迹回放 + 实时追踪
    ├── components/             # OlMap / MapPopup / LayerPanel / BufferToolbar
    │                           # DistrictPanel / TrackPlayer
    ├── mock/
    │   ├── points.js           # 病例点/机构/轨迹 Mock 生成器
    │   └── districts.geo.json  # 厦门六区简化边界（内网默认边界数据源）
    └── views/
        └── MapView.vue         # 总装配页面
```

## 二、安装与运行

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run dev              # http://localhost:5173（内置离线瓦片，断网亦可完整出图）
npm run build            # 产物在 dist/，连同 public/tiles 一起部署
```

## 三、离线地图部署（医院内网）

### 3.1 瓦片目录约定与占位机制

`VITE_TILE_SOURCE=offline`（默认）时，`useOlMap.js` 用 `ol/source/XYZ` 读取同源静态瓦片。
**仓库已内置厦门道路层 z8~z14 共 1,214 张瓦片（约 8MB），克隆后无需任何外网访问即可出图：**

```
public/tiles/（或 nginx 挂载的同名 URL 路径）
├── placeholder.png            # 占位图，未铺设层级/区域加载失败时自动回退，不报红块
├── road/{z}/{x}/{y}.png       # 矢量底图（已下载 z8-z14，共 1214 张）
├── satellite/{z}/{x}/{y}.jpg  # 影像底图（可选，按需下载）
└── annotation/{z}/{x}/{y}.png # 影像注记（可选，缺失自动占位）
```

`VITE_OFFLINE_TILE_BASE` 可改瓦片基路径（默认 `/tiles`），指向独立瓦片服务器地址也可以。
未铺设的瓦片（如 z15 以上、bbox 外区域）无论返回 HTTP 404 还是 SPA 回退的 HTML，
`img` 加载失败都会触发 `tileLoadFunction` 改用占位图，地图不出红块、控制台无持续报错。
占位图由 `npm run tiles:placeholder` 重新生成，勿手工删除。

### 3.2 瓦片生产与补充下载

**方式一（推荐，已配套脚本）**：在外网机器上用内置下载器拉取高德 XYZ 瓦片，
零依赖、支持并发/重试/断点续跑，bbox 与层级在 `scripts/download-tiles.mjs` 顶部配置：

```bash
npm run tiles:road                                                 # 道路层 z8-z14（当前内置数据即由此生成）
node scripts/download-tiles.mjs --layer=satellite --min=8 --max=13 # 补影像层
node scripts/download-tiles.mjs --layer=annotation --min=8 --max=14# 补影像注记
node scripts/download-tiles.mjs --layer=road --min=15 --max=15     # 后续补更精细层级
```

脚本输出直接落入 `public/tiles/`，构建时随 `dist/` 一起拷贝，拷入内网即可（纯静态文件摆渡）。
当前地图 `maxZoom=18` 但瓦片只铺到 z14，再放大将显示占位灰格；需要楼栋级细节时按上面的
命令补 z15/z16（参考量级：z15 约 3,400 张、z16 约 13,000 张）。

**方式二（第三方工具/开源数据）**：水经注、BIGEMAP 导出 XYZ 目录，或 OSM 数据 +
[tilemaker](https://github.com/systemed/tilemaker) 自建。开源数据自建瓦片是 WGS84，
需把 `.env` 的 `VITE_TILE_CRS` 改为 `WGS84`，业务点坐标链路会自动切换为不做火星偏移。

合规提示：高德瓦片仅限授权场景与内网部署使用，勿公开分发；商用以高德服务条款为准。

### 3.3 坐标系选择（决定业务点是否做火星偏移）

`.env` 的 `VITE_TILE_CRS` 必须与瓦片来源匹配，由 `utils/crsConfig.js` 在构建期固化：

| 瓦片来源 | VITE_TILE_CRS | 业务 WGS84 点位处理 |
| --- | --- | --- |
| 高德/谷歌中国系下载的瓦片（带火星加密） | `GCJ02`（默认） | 自动 WGS84→GCJ02 后投影 |
| OSM/OpenMapTiles 等开源数据自建瓦片 | `WGS84` | 直接投影，不做偏移 |

配错的现象是全部业务点相对底图同向偏移 100~600 米。行政区边界同理：
`useDistrict` 自动比较数据源 CRS（Mock/后端 WGS84、高德源 GCJ02）与底图 CRS，不一致才转换。

### 3.4 nginx 部署示例

```nginx
server {
    listen 80;
    server_name gis.cdc.local;
    root /opt/cdc-gis/dist;

    location / {
        try_files $uri $uri/ /index.html;          # SPA 路由回退
    }
    location /tiles/ {
        alias /data/map-tiles/xiamen/;             # 瓦片可挂独立数据盘
        expires 7d;
    }
    location /api/ {
        proxy_pass http://127.0.0.1:8080/;          # 疾控业务后端
        proxy_set_header Host $host;
    }
}
```

### 3.5 外网环境的在线模式（可选保留）

外网演示时可切回高德在线服务，无需改代码：

- 底图：`VITE_TILE_SOURCE=amap`，使用高德 `webrd/webst` 公共瓦片（此时 `VITE_TILE_CRS` 保持 GCJ02）；
- 行政区实时边界：配「Web 服务」类型 Key（注意与 JS API Key 不同），
  `VITE_AMAP_KEY=xxx` + `VITE_DISTRICT_SOURCE=amap`，适配层 `api/amapDistrict.js`
  调 `v3/config/district?keywords=350200&subdistrict=1&extensions=all` 拉取厦门六区真实边界；
  浏览器跨域受限时配 `VITE_AMAP_BASE=/amap` 走代理（vite/nginx 均已预置/示例）。
- **内网部署时这两项必须保持离线默认值**，浏览器无法访问 `restapi.amap.com` 与在线瓦片域名。

## 四、Mock 数据与后端切换

`.env` 中 `VITE_USE_MOCK=true` 走本地 Mock；接后端时置为 `false`，
保证接口路径与返回字段同名即可，前端无需改组件：

| 接口函数 | 方法/路径 | 返回结构 |
| --- | --- | --- |
| `getDiseasePoints` | GET `/disease/points` | `[{id, diseaseType, coord:[lng,lat](WGS84), cases, weight, ...}]` |
| `getDiseaseDetail` | GET `/disease/detail/:id` | `{字段名: 值}`（弹窗通用渲染） |
| `getFacilities` | GET `/facility/list` | `[{id, name, type:'hospital'|'cdc'|'emergency', coord, ...}]` |
| `getDistrictGeo` | 数据源由 `VITE_DISTRICT_SOURCE` 决定：`mock` 本地 / `amap` 高德 REST（仅外网）/ 后端 GET `/district/geojson`（WGS84） | 带 `sourceCrs` 标记的 FeatureCollection |
| `getDistrictStats` | GET `/district/stats` | `[{adcode, name, cases, hospitals, beds}]`，按 adcode 合并到边界 |
| `getTrackRoute` | GET `/track/route` | `[[lng,lat], ...]`（WGS84） |

内网行政区边界的两条路线：默认用内置 `mock/districts.geo.json`（厦门六区简化边界，零依赖）；
需要真实边界时，在外网环境用高德 REST 或 GIS 工具导出 GeoJSON，交由后端通过
`/district/geojson` 在内网提供，前端按 WGS84 源处理。边界几何与业务统计刻意解耦：
病例/机构/床位数字始终走 `/district/stats` 自有口径。

行政区 GeoJSON 最小示例（完整见 `src/mock/districts.geo.json`）：

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "adcode": "350203", "name": "思明区", "cases": 128, "hospitals": 14 },
      "geometry": { "type": "Polygon", "coordinates": [[[118.075, 24.435], [118.155, 24.432]]] }
    }
  ]
}
```

## 五、关键坑点手册

### 1. 坐标系转换（最高优先级）
底图 CRS 由 `VITE_TILE_CRS` 决定（GCJ02 高德系 / WGS84 开源自建系），业务 GPS 数据固定 WGS84。
工程内禁止业务代码直接调用 `fromLonLat`，统一走 `utils/geo.js` 的 `wgsToMap / mapToWgs`，
内部按 `crsConfig` 决定是否偏移；行政区 GeoJSON 由 `useDistrict` 比较源 CRS 与底图 CRS 后
按需 `transformGeoJSON`。配错 CRS 的典型现象是所有点位同向偏移 100~600 米。

### 2. 离线瓦片加载
XYZ 源读取 `{z}/{x}/{y}` 标准 3857 切片，无需自定义 TileGrid；同源部署**不要设 crossOrigin**
（独立瓦片服务器未配 CORS 头时设了 anonymous 反而加载失败）。瓦片缺失走
`tileLoadFunction` 回退占位图，避免 404 红块。在线 amap 模式才需要 `crossOrigin:'anonymous'`
防止 canvas 跨域污染（热力图/出图依赖）。

### 3. 弹窗竞态（快速连续点击）
`useMapPopup.js` 用**单调递增序列号 seq** 保证正确性：每次 open/close 推进 seq，
异步详情返回时 `mySeq !== seq` 一律丢弃；同时 `AbortController` 主动中断在途请求。
关闭弹窗即作废所有旧回调，杜绝上一次数据残留。

### 4. 聚合
Cluster 源必须包裹原始 VectorSource；样式函数按簇大小分档并缓存 Style 对象，
禁止每帧 new。簇点击 `view.fit(子要素包围盒)` 逐级解聚，单点点击才弹窗。
点位量更大（万级）时可调大 `distance` 或开启服务端网格聚合。

### 5. 热力图
Heatmap 的 source **只能是原始点源**，接 Cluster 源会只剩簇心且权重错乱；
权重读 `raw.weight`（0~1）；图层默认不可见，OL 对不可见图层跳过渲染，开关零成本。

### 6. 缓冲区精度
`Polygon.circular` 在 WGS84 经纬度上按球面算米级半径，再按底图 CRS 转换环坐标
（GCJ02 模式转火星、WGS84 模式恒等）；若先转中心点再画圆，半径会混入偏移误差。
绘制模式用 `unByKey` 正确解绑事件。

### 7. 性能策略
- 聚合 + `declutter:true` 防重叠；样式对象全部缓存；
- 图层 `setVisible(false)` 即跳过渲染，面板开关天然省电；
- 数据走接口层按需加载，后续可按地图视野 `moveend` 做空间过滤增量加载。

## 六、扩展指引

- 新增业务图层：新建 `useXxxLayer.js` → 在 `MapView#onReady` 注册到 manager，自动获得显隐/排序能力。
- 新增弹窗类型：调用 `popup.open({ id, coordinate, title, fetcher })`，详情返回任意键值对象即可渲染。
- 缓冲区对接业务点：`buffer.addBufferForFeature(feature)` 可直接对医院等要素生成救援圈。
