# 给我哇哇跳

浏览器试玩：<https://bruceyu08-droid.github.io/wawapro/>

Pages 发布源是分支 `main`、目录 `/`（仓库根目录的 `index.html`）。若这个地址还是 404，到仓库 Settings → Pages，Build and deployment 选 Deploy from a branch，Branch 选 `main`，文件夹选 `/ (root)`，保存后再等一两分钟。仓库主页也可以设成同一个地址。

这是风格化 3D 荷塘跳跃的静态页面。主画布仍是 Canvas 2D，荷塘画在离屏 WebGL 画布上（`js/ww/19c-world3d.js`），再贴回主画布。玩法、分数、皮肤和落点判定与小游戏一致。存档用 `localStorage`。微信接口和云开发在 `js/wx-host.js` 里做成浏览器桩，页面再加载原来的 `js/adapter.js` 和 `js/ww-bundle.js`。

本地打开：在本目录起一个静态服务器，访问站点根目录（不要直接双击 `index.html`）。GitHub Pages 的项目站点前缀是 `/wawapro/`，页面里的地址都是相对路径。

风格化 3D 荷塘跳跃微信小游戏。用微信开发者工具导入本目录。

荷叶、木头、青蛙、鱼、荷花、水草、石头和岸边草丛都是有厚度的圆润模型。太阳从一个方向打下来，它们把软影子留在水面和叶面上。近岸的水更亮、更浅，远处更深，岸边有白沫。雨丝、落叶、花瓣、萤火虫和彩虹也在同一套光里。起跳、飞行、落地和落水都在立体空间里完成。玩法、分数、皮肤解锁和云函数保持原样，落点判定仍用世界坐标。

## 打开

1. 微信开发者工具导入本目录。编译类型是小游戏。
2. `project.config.json` 的 `appid` 现为占位 `wxYOURAPPID`。上传前换成公众平台里的 AppID。
3. 运行时加载 `js/ww-bundle.js`。`js/ww/` 源文件已被忽略，不会打进上传包。

## 改完画面脚本

```
node tools/build-bundle.js
```

这会把 `js/ww` 下按编号排列的文件拼进 `js/ww-bundle.js`，并把 `document` 换成适配层里的 `wwDoc`。

主画布保持 Canvas 2D。荷塘画在一张离屏 WebGL 画布上，再贴回主画布。设备没有 WebGL 时，退回加厚的 Canvas 2D 圆台，不会再创建第二块上屏画布。
