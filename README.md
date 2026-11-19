# Flockade Webgame

独立于 3BMod 的《Cult of the Lamb》小游戏 Flockade 网页复刻。

![Flockade 首页](docs/screenshots/landing.png)

## 功能

- PVE：可选原游戏六名棋手 BOT，包含按难度变化的决策随机性。
- P2P PVP：首位玩家浏览器作为权威主机并生成带私密密钥的邀请链接，第二名玩家打开链接即可加入；服务器仅负责短期信令。
- 主界面支持中文 / English 切换；中英文棋子、类别、祝福和规则术语均取自游戏内 Flockade 本地化表。
- 中文首页大标题为“羊群之围”，英文为 `FLOCKADE`；英文界面使用游戏原生的 Lapture Display 与 Fira Sans。
- PVE 的 2P 显示实际 NPC 身份；PVP 仍为 Lamb / Goat。
- 联机房间人数不足 2 人时显示 3 分钟关闭倒计时；两名玩家在线后暂停倒计时，掉线后重新计时。
- 决斗结算按场播放冲入、攻击/畏缩、碰撞与计分动画，并展示移动、变形和腐化提示。
- 堕落、复生和佣兵的行列移动直接在实际棋盘上播放，不进入决斗舞台。
- 使用原版 FMOD 采样：Flockade 背景音乐、落子、移动、变形、祝福、攻击、受击、计分和胜负音效。
- 音乐跟随原版状态切换：放置阶段使用 Setup 轨，决斗和结算阶段使用 Battle 轨。
- 悬停棋盘棋子或候选棋子时显示名称、说明、祝福效果和三类别克制图。
- 堕落、复生和佣兵棋子采用两阶段落子：第一次标记位置，可点击“推演”查看行列变化，第二次点击原位置确认。
- 困难 2×3 布局针对较矮窗口压缩棋盘比例，常规 1366×768 屏幕无需浏览器缩放。
- 祝福图标已去除透明留白、应用原版祝福颜色并放大；决斗碰撞光路会指向获胜方，平局不显示方向光。
- 标准 2×2 与困难 2×3 棋盘。
- 36 枚可收集原版棋子、全部生效祝福与两胜制。
- 直接使用游戏资源包中抽取的棋子、祝福、棋盘、装饰和 Lamb / Goat 头像。
- 鼠标、键盘和标准手柄导航。

## 启动

需要 Node.js 20 或更高版本。项目没有第三方运行时依赖。

```powershell
cd Flockade-webgame
npm start
```

打开 `http://localhost:3000`。

如果从 `localhost` 创建 PVP 房间，邀请链接会自动替换为当前电脑的局域网 IP。部署到公网时，可通过环境变量指定固定地址：

```powershell
$env:PUBLIC_URL="https://your-domain.example"
npm start
```

局域网连接异常时先运行：

```powershell
npm run check:lan
```

该命令会测试所有活动 IPv4 地址。若本机测试通过、另一台电脑仍然超时，请以管理员身份运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\enable_lan_firewall.ps1
```

同时确认两台电脑 IPv4 地址前三段相同，并关闭路由器的 AP/客户端隔离。

P2P 默认使用公开 STUN，适用于多数家庭网络。严格 NAT 或企业网络可配置 TURN：

```powershell
$env:P2P_ICE_SERVERS='[{"urls":["turn:turn.example.com:3478"],"username":"...","credential":"..."}]'
npm start
```

信令、主机权威、STUN/TURN 和断线边界见 `docs/p2p-architecture.md`。

## 测试

```powershell
npm test
```

完整浏览器验收：

```powershell
npm run verify:localization
```

## 资源提取

项目内附有可复现的资源提取脚本：

```powershell
..\ModDev\Tools\python-unitypy\python.exe .\tools\extract_assets.py
```

脚本只读取本机游戏安装目录中的 Flockade Addressables 资源并输出到 `public/assets`。祝福图标会额外生成 `ui/blessings/display/` 去透明留白显示副本，原图保持不变。

六名 NPC 头像由原版 Spine 骨架预渲染。重新生成时先启动网页服务，再运行：

```powershell
node .\tools\render_npc_avatars.mjs
```

音频由 VGMStream 从游戏原始 FMOD bank 导出。重新生成：

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\extract_audio.ps1
```

`tools\COTLSoundExtract` 内含的 VGMStream 工具及其许可证来自 COTLSoundExtract 项目。

## 规则实现来源

规则与流程依据本机反编译的 `Assembly-CSharp/Flockade`，并结合用户提供的 Wiki 图鉴校正棋子名称、类别和祝福说明。

移位规则和原版索引映射详见 `docs/movement-mechanics.md`。
