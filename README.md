# Flockade Webgame

独立于 3BMod 的《Cult of the Lamb》小游戏 Flockade 网页复刻。

![Flockade 首页](docs/screenshots/landing.png)

## 功能

- PVE：可选原游戏六名棋手 BOT，包含按难度变化的决策随机性。
- PVP：创建房间、复制链接、由服务器权威同步棋局。
- 联机房间人数不足 2 人时显示 3 分钟关闭倒计时；两名玩家在线后暂停倒计时，掉线后重新计时。
- 标准 2×2 与困难 2×3 棋盘。
- 资源中可见的 37 枚原版棋子、全部生效祝福与两胜制。
- 直接使用游戏资源包中抽取的棋子、祝福、棋盘、装饰和 Lamb / Goat 头像。
- 鼠标、键盘和标准手柄导航。

## 启动

需要 Node.js 20 或更高版本。项目没有第三方运行时依赖。

```powershell
cd Flockade-webgame
npm start
```

打开 `http://localhost:3000`。

如果从 `localhost` 创建 PVP 房间，邀请链接会自动替换为当前电脑的局域网 IP。两台设备需要处于同一局域网。部署到公网时，可通过环境变量指定固定地址：

```powershell
$env:PUBLIC_URL="https://your-domain.example"
npm start
```

## 测试

```powershell
npm test
```

## 资源提取

项目内附有可复现的资源提取脚本：

```powershell
..\ModDev\Tools\python-unitypy\python.exe .\tools\extract_assets.py
```

脚本只读取本机游戏安装目录中的 Flockade Addressables 资源并输出到 `public/assets`。

## 规则实现来源

规则与流程依据本机反编译的 `Assembly-CSharp/Flockade`，并结合用户提供的 Wiki 图鉴校正棋子名称、类别和祝福说明。
