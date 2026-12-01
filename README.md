# 即筑网站 1.0

## 启动

```bash
npm run dev
```

浏览器打开 `http://127.0.0.1:4173`。

线索表单提交到 `POST /api/leads`，保存到本地 `data/leads`。正式部署前再把该接口替换为项目确认后的企业微信或邮件通知渠道。

3D 查看器使用项目内的 Three.js、GLTFLoader、OrbitControls 和 RoomEnvironment 模块，模型文件放在 `public/assets/model_2026-11-26.glb`。

查看器支持 3D 模型、户型图、户型图与模型对比三种模式，支持对比分割线、自动旋转、门窗动画、展示灯光 / 自然采光切换、视角复位和全屏看房。首屏采用 poster 懒加载，滚动到案例区时复用同一份 GLB。

案例效果图和漫游视频暂按交接文档保留占位，待生产端素材补齐后替换。
