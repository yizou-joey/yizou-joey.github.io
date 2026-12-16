# 贴纸工具入口已迁移

独立工具位于 [tools/sticker](../tools/sticker/README.md)，双击其中的 `index.html` 使用。无需主站 Vite、构建、Node 或安装依赖。旧根目录入口已经移除。

历史研究见 [研究记录](sticker-study-history.md)；完整冻结档案继续保存在 `.local/`，不随主站部署。

## 正式网站素材

`npm run optimize:images` 复用 `tools/sticker/js/core.js` 的默认配方（ink、4px 白边、80px 原图画布、4×），生成无损 WebP 到 `public/files/generated/logos/`。IEEE VR 2026 水獭和字标使用工具内的透明原图，2027 考拉使用透明 PNG，ISMAR 使用公鸡标志；MMSys 使用现有透明原图，并保留中性灰 `recolor: 90`。不再压缩历史烘焙贴纸作为正式素材，也不在网页运行生成算法。

## Sources and credits

News 与 Services 的悬浮小图和原页查看交互受 [Danny Williams 的 About 页面](https://dannyjpwilliams.com/about/) 启发。

- ISMAR 2026 的公鸡取自[官方静态图](https://www.ieeeismar.net/assets/2026/img/static.png)。[视觉识别说明](https://www.ieeeismar.net/2026/visual-identity/)将其描述为源自 Puglia 陶瓷的传统图案，象征好运与新生。悬浮和完整查看都使用静态贴纸，无需加载官网动画。
- [IEEE VR 2026 的说明](https://ieeevr.org/2026/attend/On-siteServices/)介绍了水獭吉祥物与当地生态恢复的联系。图注先写会议、年份和素材类型，再补充名字或图案，个人手记另列。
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
