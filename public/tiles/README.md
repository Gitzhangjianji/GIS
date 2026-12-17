# 离线瓦片目录

本目录为离线瓦片根目录，构建后内容原样拷贝到 dist 根下：

```
tiles/
├── placeholder.png        # 缺失瓦片回退图（已内置，勿删）
├── road/                  # 矢量底图：{z}/{x}/{y}.png（已内置厦门 z8-z14 共 1214 张）
├── satellite/             # 影像底图（可选）：{z}/{x}/{y}.jpg
└── annotation/            # 影像注记（可选）：{z}/{x}/{y}.png
```

示例完整路径：`tiles/road/11/1695/880.png`

补充/重新下载瓦片在外网机器执行 `npm run tiles:road`，
或 `node scripts/download-tiles.mjs --layer=<road|satellite|annotation> --min=z --max=z`，
脚本自动写入本目录，已存在文件会跳过。

注意：
- 瓦片坐标系必须与 `.env` 的 `VITE_TILE_CRS` 匹配：高德/谷歌中国系下载的瓦片选 GCJ02（默认），
  OSM/OpenMapTiles 自建瓦片选 WGS84。
- 推荐只铺设业务范围（厦门 bbox 约 117.9~118.4, 24.4~24.9）与所需层级（建议 z8~z16），
  未铺设的层级/区域自动显示 placeholder.png，不影响系统运行。
