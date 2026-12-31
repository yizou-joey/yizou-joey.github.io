# 贴纸工具入口已迁移

独立工具位于 [tools/sticker](../tools/sticker/README.md)，双击其中的 `index.html` 使用。无需主站 Vite、构建、Node 或安装依赖。旧根目录入口已经移除。

历史研究见 [研究记录](sticker-study-history.md)；完整冻结档案继续保存在 `.local/`，不随主站部署。

## 正式网站素材

`npm run optimize:images -- --stickers` 可单独生成贴纸。常规开发和构建也会执行这一步。`scripts/sticker-images.mjs` 复用独立试样的原图、纸底、压凸和光照配方。水獭和字标使用工具内的透明原图，考拉使用透明 PNG，公鸡使用高清印刷版，MMSys 保留中性灰 `recolor: 90`。`js/sticker-prints.js` 记录五张成品的路径、尺寸和材质。输出目录为 `public/files/generated/logos/`：

- `*-sticker.webp`：400px 宽的纸质正面，WebP 质量 95，保留无损透明度。缩略图、图库、无脚本链接和动态加载前的首帧都使用同一张图。
- `*-sticker.material.webp`：每张贴纸各一份。无损 WebP 上半为未打光的印刷图，下半 RG 两通道按高低字节存储 12 位高度，B 存储专属材质遮罩。构建时逐像素复核轮廓和编码。纸纹由固定种子生成，避免下载随机纹理。浏览器无需解码原始 PNG 或计算距离场。

## 单张贴纸大图

直接打开贴纸或在图库选中贴纸，始终从纸质压凸开始。点击或轻触切换正反面，移动鼠标或按住拖动调整倾角和光照，超过 6px 的拖动不翻面。Enter 和空格直接换面，Shift 加方向键调整倾角，Home 回正。减少动态效果时只保留直接切面。背面分别是考拉变色镜片、水獭珠光浪花与护目镜、IEEE VR 蓝色烫箔、公鸡陶瓷釉面和 MMSys 拉丝银。镜像轮廓保持不变，字标的年份移到右上，文字正读。

主站与[独立试样](../tools/sticker/README.md)共用图注、阻尼、投光和手势处理，调节面板仅留在试样中。图注按「会议、年份、素材名 · 当前材质」排列，翻到侧面时同步更新材质名。为两面的图注预留宽高，避免换面时贴纸或手记移位。纸面统一为 `Paper Relief`，背面依次为 `Iridescent Lenses`、`Pearlescent Ink`、`Blue Foil`、`Ceramic Glaze` 和 `Brushed Silver`。

五张贴纸正反面均为个人改编。为给手记留出空间，`My unofficial adaptation, for display only.` 收在图注末尾的星号里。仅悬停星号、用键盘聚焦或点按时显示；指针可移入说明，Esc 先关闭说明。气泡与图注使用同一字体和主题色，优先靠右同行，空间不足时在逗号处换行，再退到图注上方。关闭查看器时清理计时器和事件。支持原生悬停调用的浏览器无需额外脚本；主站在需要兼容时才随单张贴纸按需加载 `interestfor`。离线试样和兼容脚本加载失败时使用本地事件。

主站沿用原生对话框与 340ms 返回动画。优先 WebGL 2，初始化失败或上下文丢失时使用 Canvas 2D；材质或模块无法加载时保留纸面、正面图注和星号。首次绘制时分开处理贴图解码和着色器编译。保留可点击的纸面，逐帧检查 GPU 是否完成绘制，等待预算为 160ms，期间可以翻面或关闭。静止和页面隐藏时停帧；关闭后释放纹理、像素数据和监听器，保留可复用的上下文。

页面可见且网络允许时，距相关行 320px 开始准备手记字体、渲染模块和 Services 小图。单张缩略图出现后才取该张材质或照片原图；点开 ISMAR 图库后才取公鸡材质与证书大图。这样既能利用点选前的时间，也避免路过配对缩略图就下载 442 KiB 证书。浏览器报告省流或 3G 及以下时，直接打开仍可按需加载。只有聚焦贴纸才会准备像素和创建绘图上下文。

贴纸连续转动时，对话框入场结束后由静止的各页面区块分别承担 7px 模糊。整页实时背景滤镜在软件渲染下会随每帧重新采样，去掉模糊又会让正文干扰贴纸。分区处理保留纸张背景与可辨认的页面轮廓。退出、浏览照片或证书、减少动态效果时沿用原来的背景滤镜。

主站浏览器回归：先提供主站预览，将 `BASE_URL` 指向网站根目录，执行 `npm run check:sticker-viewer`。`BROWSER` 支持 `chromium`、`firefox` 和 `webkit`。独立工具另有像素和阻尼测试。

## Sources and credits

News 与 Services 的悬浮小图和原页查看交互受 [Danny Williams 的 About 页面](https://dannyjpwilliams.com/about/) 启发。

- ISMAR 2026 的公鸡取自[官方高清插画](https://www.ieeeismar.net/2026/resources/logos/Rooster.png)。[视觉识别说明](https://www.ieeeismar.net/2026/visual-identity/)将其描述为源自 Puglia 陶瓷的传统图案，象征好运与新生。[官方资源页](https://www.ieeeismar.net/2026/resources/conference-logo/)要求保持素材原样；公开发布带镜像和釉面效果的版本前应确认使用许可。
- [IEEE VR 2026 的说明](https://ieeevr.org/2026/attend/On-siteServices/)介绍了水獭吉祥物 Sudal 与当地生态恢复的联系。图注使用名字，物种信息留在替代文本里。
- IEEE VR 2027 的[考拉吉祥物](https://github.com/ieeevr/2027/commit/0587855559ac1f4110e305f78780e0e4667581ab)和字标取自[官方赞助手册](https://ieeevr.org/2027/assets/documents/ieee-vr-2027-sponsorship-exhibition-prospectus.pdf)封面。`assets/original-images/files/logos/ieee-vr-2027-koala.png` 保留头显渐变和高光。备用字标 `ieee-vr-2027-wordmark.svg` 保留原字形和配色，将年份移到第二行居中。

## Entry previews

[指南中的真实示例](/design-components.html#design-news)与首页共用定位规则。上方空间属于标题、分隔线或相邻条目时，优先靠近本条末行右侧；空间不足时依次尝试紧凑尺寸和日期栏入口。示例中的说明文字也参与避让。[素材页](/design-material.html#material)的放大静态图只展示轮廓和纸张阴影。

首页 News 与 Services 静止时只排文字。从日期到文字末端外 24px 可触发小图，右侧远处留白不触发。出现后整行可保持预览，移入链接或小图时不跟随指针。News 在会议名、奖项或正文末尾上方浮出，允许 ±24px 的初始偏移。Services 贴纸靠近角色和会议名的右上角，偏移不超过 ±8px，避开分隔线和下划线。Services 会议全名同时沿下划线向右展开。只有点击贴纸或照片小图才打开原页半透明浮层，日期、正文、留白和小图下方的悬停间隙不触发全屏。触屏先轻点日期或正文显示小图，再轻点小图打开；行内链接直接跳转。仅有手记时，点悬浮的 Note 查看。单图直接打开，多图先散开再聚焦，底部关闭键始终为 44px 圆形，使用居中的 SVG 叉号。返回图库时按钮保持原位，退出浮层时等比缩小并淡出。从小图打开时，贴纸飞回原位并对齐原始尺寸与倾角。落稳后小图停留 900ms，忽略关闭位置周围 8px 内的指针微动，再按与 Selected Projects 共用的 200ms 节奏渐隐。指针仍在条目内时保留小图。完整规则见 [DESIGN.md](../DESIGN.md)，字段见 [内容规范](content-schema.md)。

## Archived spatial study

以下为归档版本的交互记录，不适用于当前首页。

News 的每一行包含正文 article 和同级 sticker。桌面正文最长 264px，贴纸位于正文右边界至顶部 About 右边界之间；窄屏保留独立右栏并缩小贴纸。滚动区域没有负边距外溢。

桌面内部滚动时，贴纸显示在独立固定图层。100ms 旧图淡出后，新图使用一段 250ms easeOutBack 轨迹（`cubic-bezier(0.34, 1.56, 0.64, 1)`，来源 easings.net / postcss-easings）进入、轻微过冲并归位，不设旧第三级峰值，也不拼接独立回落。125ms 淡入与回弹并行。总计约 350ms，属于低频、非阻塞装饰反馈；正文与按钮立即响应。

只有静止和链接关联两种持续状态。链接关联保留 1.08 倍与轻微抬升；换贴途中关联变化从当前姿态重定向，快速切换仅保留最终目标。贴纸本身不响应 hover。键盘换图与焦点关联直接呈现；减少动态效果仅淡变。阴影固定，动画只改变 transform / opacity。移动端和无需内部滚动时保留逐条静态贴纸。

活动贴纸由滚动模块按新闻顶部距滚动区域顶部最近的规则选择，同距取前一条。按钮先将目标位置限制到可滚动范围，再按相同规则提前换图；手动滚动停稳后核对，保留 80ms 停稳回退。合法新闻未配置 mascot 时不显示贴纸，非法换图索引忽略。

键盘直接呈现仅指已有的贴纸换图与焦点关联处理，不改变正文滚动，也不新增任意按键强制终止鼠标动画的行为。键盘、指针及滚轮输入统一维护输入模式，滚轮会清除键盘模式残留。静止与链接关联姿态统一定义在 news sticker 的 CSS token 中，JS 入场与重定向读取同一落点。
