# Flockade Webgame 交接

更新时间：2026-11-18（Asia/Shanghai）

## 当前目标

继续开发独立的 `Flockade-webgame`。该任务独立于 3BMod，不要修改 `ModDev/` 下的 3BMod 规则或文档。

当前版本已经具备 PVE、PVP、36 枚可收集棋子、完整祝福、原版素材、原版音频、中英文切换、推演、悬停说明和结算动画。最新修改尚未经过设计者最终复测。

## 当前状态

- 最后提交：`53d59a0`，标签 `v0.1`，提交信息“v0.1 羊群之围基础资源”。
- Git 分支：`master`，跟踪 `origin/master`。
- 工作树：大量未提交修改和新增文件，共 95 个 Git 状态项；不要执行 `reset --hard`、`clean` 或覆盖这些改动。
- 当前服务：`http://localhost:3000`，局域网 `http://192.168.3.8:3000`。
- 最近服务状态：`/api/health` 返回 200。

## 最新实现状态

- PVE：六名原版 BOT，难度影响随机决策比例。
- P2P PVP：1P 浏览器权威持有棋局并生成带私密密钥的邀请链接，2P 打开链接后通过 WebRTC DataChannel 加入；Node 仅提供 SSE 信令与三分钟房间保留。
- PVP 为 1P=Lamb、2P=Goat；PVE 的 2P 显示原版 NPC 身份（Aniel、Baraq、Koka、Rami、Chazaq、Sariel）。
- 标准 2×2 / 困难 2×3；困难布局已验证可在 1366×768 中同时显示棋盘和候选棋子。
- P2 棋盘已镜像，决斗中同索引为内侧对内侧、外侧对外侧。
- 棋盘满的玩家会被自动跳过；已修复“回到自己的回合但无候选棋子”的 UI 死局。
- 36 枚可收集棋子；无祝福基础牧羊人仅作为内部失效姿态，不入图鉴和随机库。
- 行列移动和佣兵换位在真实棋盘上独立播放，不与决斗舞台共用动画流程。
- 堕落、复生、佣兵采用两阶段放置：第一次标记，点击“推演”查看最终布局，第二次点击原位置确认。
- 决斗胜利方使用攻击姿态，失败方使用畏缩姿态，平局使用普通姿态。
- 碰撞光路指获胜方；平局无方向光。
- 音乐：放置阶段使用 `Flockade excited 2`，决斗阶段使用 `Flockade Epic 2`；不再使用 Title/Ambient 轨。
- 音效：使用从 `DLC1_Flockade` FMOD bank 导出的原版采样。
- 棋盘 / 候选祝福图标使用去透明留白的原版显示副本；桌面为 48px / 56px，紧凑布局为 42px / 50px。
- 祝福显示副本按原版颜色着色，并使用 `?v=color-2` 版本化 URL；显示目录改为 `no-cache`，避免旧白图缓存。
- 主界面语言选择记忆为中文或 English；英语棋子、类别、祝福、规则和 NPC 术语来自游戏 `I2Languages`。
- 中文首页大标题为“羊群之围”，英文为 `FLOCKADE`；副标题使用游戏原版 Flockade Subhead 译文，旧底部克制链已删除。
- 中文大标题单独增加行高和顶部间距，桌面与移动端均与上方眉题保持至少 20px 间隔。
- 英文标题使用 Lapture Display，正文与控件使用 Fira Sans，字体均来自游戏资源包。
- 悬停/键盘聚焦棋盘棋子或候选棋子会显示名称、故事、说明、祝福和三类别克制图。
- 最近一次要求已将棋盘移动和决斗动画时长在上一版基础上统一翻倍。

## 自动验证

最近结果：

- `npm test`：52 项全部通过。
- `npm run verify:localization`：通过；中英文、正式术语、NPC 2P 名称、祝福图标尺寸、1366×768 与 390×844 布局正常。
- `npm run verify:p2p`：通过；两个独立浏览器通过邀请链接建立 WebRTC DataChannel，并完成双向落子。
- `npm run verify:localization` 同时检查中英文主标题、原版副标题、英文原生字体加载和克制链已删除。
- 彩色祝福图标浏览器画布采样非灰度；磁盘文件与新版本 URL 的 SHA-256 一致。
- `npm test` 新增全索引移位轴、标准/困难棋盘屏幕坐标和用户报告位置对应用例；结论与原版反编译一致。
- `npm run verify:deadlock`：通过；固定种子复现满盘跳回合。
- `npm run verify:board-animation`：通过；行列移动先于决斗舞台。
- `npm run verify:animation`：通过；包含 2P 镜像、胜负姿态和光路方向检查。
- `npm run verify:inspector`：通过；候选与棋盘棋子信息卡正常。
- `npm run verify:preview`：通过；推演和二次确认正常。
- `npm run verify:hard-layout`：通过；1366×768 无缩放可完整显示。
- `npm run check:lan`：通过；`192.168.3.8:3000` 非回环访问返回 200。

## 最近真实测试

设计者已复测上一版本并反馈中文译文、字号、祝福图标颜色和移位疑问。本轮已完成对应修正与反编译核对，**尚待设计者复测新版**。

按项目规则，助手不得自行启动或控制游戏进行测试。网页端无头浏览器测试不等于玩家验收。

## 关键文件

- `shared/game-core.js`：规则、回合、祝福、BOT、联机权威状态。
- `shared/movement-preview.js`：移动类棋子的无副作用推演。
- `shared/duel-view.js`：左右胜负姿态映射。
- `shared/pieces.js`：36 枚棋子、祝福、BOT、头像映射。
- `shared/i18n.js`：中英文正式术语、棋子故事、祝福说明和错误文案。
- `docs/movement-mechanics.md`：原版移位代码证据、棋盘编号与屏幕位置说明。
- `public/js/app.js`：界面、落子、推演、动画、悬停卡和联机客户端。
- `public/js/audio.js`：原版音乐状态与音效映射。
- `server/index.js`：HTTP、静态资源、局域网地址检测。
- `server/rooms.js`：PVP 房间、3 分钟倒计时、权威棋局。
- `server/p2p-rooms.js`：P2P 信令房间，不保存棋局。
- `public/js/p2p-session.js`：浏览器 WebRTC/DataChannel 接口。
- `docs/p2p-architecture.md`：主机权威、信令、STUN/TURN 和可靠性边界。
- `TASK.md`：验收项、验证记录、风险和下一步。
- `README.md`：启动、联机排查和资源再生成说明。

## 资源约束

- 原版棋子和 UI：`public/assets/pieces/`、`public/assets/ui/`。
- NPC 和 Lamb/Goat：`public/assets/avatars/`。
- 原版音乐约 37 MB，音效约 26 MB。
- 音频再生成：`powershell -ExecutionPolicy Bypass -File .\tools\extract_audio.ps1`。
- NPC 头像再生成：`npm start` 后运行 `node .\tools\render_npc_avatars.mjs`。
- VGMStream 位于 `tools/COTLSoundExtract/`，许可证随目录保留。

## 已知风险

- 尚未完成两台实体笔记本的最终局域网复测；可能受两机网段、防火墙配置或路由器 AP 隔离影响。
- PVP 自动推进已设为 32 秒以容纳翻倍动画，实际双端节奏仍待验收。
- P2P 主机必须保持标签页在线；严格 NAT 未配置 TURN 时连接可能失败。
- BOT 头像是原版 Spine 静态待机帧，没有实时 Spine 动画。
- 原版角色 Spine 动态立绘、完整粒子/Shader 和逐帧原版时间轴仍未移植。
- 音频按原始采样和状态重建，不等同于直接运行原 FMOD Studio 事件。
- 键盘/鼠标为当前重点；基础手柄导航存在，但尚未做物理手柄完整回归。

## 新对话下一步

1. 阅读本文件、`TASK.md`、`README.md`，再按需查看对应源码；不要全量读取游戏日志。
2. 启动 `npm start`，在 1366×768 和标准桌面窗口各验收一次 PVE；重点检查中英文字号、正式译文、NPC 名称、彩色祝福图标和移位表现。
3. 用两台实体设备复测局域网 PVP；若失败，先运行 `npm run check:lan`，再检查两机 IPv4 前三段、32 秒自动推进和路由器客户端隔离。
