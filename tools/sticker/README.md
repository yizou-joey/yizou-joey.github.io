# 独立贴纸工具

双击 `index.html`，选择或拖入静态 PNG、WebP、JPEG 即可生成。将本目录整体复制到其他位置也可使用。无需 Vite、Node、依赖安装或构建；没有远程脚本、字体或图片服务。

## 使用

### 材质试样

打开 [materials.html](./materials.html)，或从制作台顶部进入。五行对应首页五张贴纸。每行从左到右是当前原色浮雕、纸质压凸、局部光油、专属材质和轻量静态版。切换「网页尺寸」检查小字与桥索；「展示」可以单独查看某一列。原版保留现有配方，新试样按源像素覆盖面积进行预乘透明度缩放，减少细线丢失。

点开试样后切换材质可保留光位。移动鼠标、拖动或聚焦图案后使用方向键可调光；系统开启减少动态效果时需主动按下或使用键盘。切换检视内容可看法线、高度与光泽遮罩，下载当前画面为 PNG。高度显示未乘强度的基础起伏，法线含纸纹，遮罩显示光油或特殊反射覆盖范围。耗时仅计 JavaScript 像素计算和 Canvas 写入，未测屏幕合成。停止输入后不持续绘制。

按「选用这款」为每张贴纸保存一套参数。「我的搭配」显示选中的版本和光位，未选的以原版填入；对照页保留初始参数。选择只保存在当前浏览器的本地存储中，禁用存储时只在本页有效。

专属效果是独立试验：考拉的变色镜片、水獭的珠光浪花和护目镜、字标的蓝色烫箔、公鸡的陶瓷釉面、MMSys 的拉丝银。程序根据透明度、色块范围和距离场估算表面，反射带模拟柔光箱。固定光照的轻量版降低起伏与高光，去除随机纸纹以控制体积；按浏览器 WebP 质量 0.98 有损编码，缺少编码支持时回退 PNG。预览重新解码下载文件，页面显示实际字节大小。原版体积是本轮主站无损 WebP 的基准值。两种静态列均不随指针重绘。

`js/material-originals.js` 仅在试样页加载，包含考拉、MMSys 和两版公鸡的未加工 PNG。公鸡原版沿用官网 `static.png`；其余四款取自 [官方资源页](https://www.ieeeismar.net/2026/resources/conference-logo/) 的 [1080px 透明插画](https://www.ieeeismar.net/2026/resources/logos/Rooster.png)，图案占比与白底形状有所变化。官方要求保持原设计，材质处理仅作内部试样，公开使用前需核对规范。MMSys 原图与官网相同，沿用网站中性灰。此页不含外部资源，也不改变主站导出。

### 制作与导出

默认原色浮雕、4px 白边、80px 图案画布宽度、4× PNG。支持平面、盲压凸、淡彩；3/4/5px 白边；40–320px 显示宽度；1/2/4× 导出。PNG/WebP 图片与参数 JSON 均由浏览器下载。背景、2× 检视、接触阴影不进入导出。

双击（file 协议）及 HTTP 模式均可点击示例直接生成。`js/examples.js` 保存两张原图的 Base64 字节，点击后转成 Blob 并复用上传流程，不 fetch 磁盘、不请求权限、不跳转页面。所有效果仍即时计算，HTML 不内嵌图片。`examples/` 保留可查看的原始 PNG；独立数据脚本是它们的离线副本，测试逐字节核对一致性。

输入限制仍为 20MB、1600 万像素；SVG、动画、批量暂不支持。保留源图透明留空，不自动去白、抠图、移除已有白边或重着色。无透明背景会得到矩形底形。

原图显示宽度不等于成品画布宽度：左右各保留 10px，所以 80px 图案的成品应显示为 100px；4× 导出宽度为 400px。

后台运算使用 Blob Worker。若浏览器阻止 Worker，会显示“使用兼容模式”；选择后在主线程用同一算法运算，大图可能使页面暂时卡顿。编码使用页面 Canvas，无需 OffscreenCanvas；浏览器不支持所选编码时会提示切换 PNG。

## 文件与接口

- `js/core.js`：唯一的纯像素算法工厂 `Sticker.createCore()`；`Sticker.core` 提供 `recipe`、`prepare`、`finish`。无 DOM、文件操作或素材依赖。
- `js/input.js`：输入类型校验；`js/processor.js`：各效果及过程图组合。
- `js/app.js`：读取文件、Blob Worker、显式兼容模式、Canvas 编码、交互与下载。
- `js/materials.js`：材质试验使用的抗锯齿、法线、遮罩与光照算法。`js/material-study.js`：对照页、缓存、选样与下载。按行在 Worker 中生成高度和遮罩；无法创建 Worker 时在主线程生成。
- `styles.css`：仅工具样式与基础变量，不加载主站 CSS。
- `notes.html`：轻量研究说明；历史图片不在本目录。

`sticker-1` 配方及算法保持原样。Worker 将同一份工厂函数序列化，Node 适配器在独立 VM 中加载同一脚本，不维护另一份算法。预览直接显示编码后的下载 Blob。

## 可选维护命令

以下命令在仓库根目录执行，使用已有 Node/Sharp，普通使用者不需要：

```sh
npm run check:stickers
npm run preview:stickers -- input.png recipe.json output.png
npm run preview:stickers -- input.png recipe.json output.webp
```

无参数导出命令只显示用法。测试图片在临时目录生成并自动清理。主站 `npm run check` 不执行贴纸测试；Vite 不构建或部署此目录。浏览器 WebP quality=0.95，CLI WebP 为无损编码，文件字节不要求相同。

## 原图与历史

两张原图来自 Figma「IEEE VR 2026 Materials」（oGMMFTLlcVp0yggE4grSiK）：水獭节点 55:2，字标节点 102:68。PNG 与离线示例脚本保存相同原图字节，不含后加的贴纸底层。

MMSys 仓库原图为 `public/files/logos/MMSys 26 Logo.png`，可以手动上传；中性灰仅用于指定试样，普通上传保留原色。离线回归测试会在仓库中使用该原图。

完整冻结档案留在仓库 `.local/sticker-study-archive/`，可用 `npm run archive:stickers` 查看。它不参与发布，本地保存不等于异地备份。

## 本轮验证与限制

主站 `npm run check` 与独立 `npm run check:stickers` 通过。独立测试含序列化 Worker 工厂与兼容处理器像素一致性、原图保持、参数重放、PNG/WebP 编码，以及 HTML 相对资源检查。普通 Python 静态服务器下的子目录访问、Blob Worker、PNG/WebP、快速切换与下载按钮已验证；桌面和 390px 视口无横向溢出。

浏览器自动化安全策略禁止访问 `file://`，所以本轮不能自动完成双击打开及该模式下的原生文件选择/拖放端到端验证；没有以其他浏览器或命令绕过此限制。示例在所有模式下均不执行 fetch，普通脚本和相对路径已检查。兼容模式计算与 Worker 一致性通过测试，未人工触发浏览器阻止 Worker 的场景。
