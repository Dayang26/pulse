<p align="center">
  <img src="./public/logo.png" alt="Pulse Logo" width="88" height="88" />
</p>

<h1 align="center">Pulse</h1>

<p align="center">
  面向 <strong>uTools</strong> 的一站式信息聚合插件 —— 实时热搜、A/港/美股与加密行情、今日金价、汇率换算及多语言在线翻译。
</p>

## 🖼️ 界面预览

| 实时热搜 | 行情与金价 | 汇率换算 |
| :---: | :---: | :---: |
| <img src="./imgs/Pasted%202026-12-22%20at%209.22.34%20PM.png" alt="实时热搜" width="280" /> | <img src="./imgs/Pasted%202026-12-22%20at%209.22.58%20PM.png" alt="行情与金价" width="280" /> | <img src="./imgs/Pasted%202026-12-22%20at%209.23.12%20PM.png" alt="汇率换算" width="280" /> |

<sub>注：以上截图摄于 v0.0.1，后续版本已扩充至 17 个热榜并在底部导航栏新增「翻译」入口。</sub>

---

## ✨ 功能特性

- **实时热搜聚合（17 个榜单）**
  - 默认全部开启，并按平台大众覆盖度排序（百度、微博、知乎、头条、抖音、小红书、B站、贴吧、夸克、网易云热歌榜、猫眼电影实时票房 / 全球票房总榜、豆瓣全球口碑电影榜 / 华语口碑剧集榜、懂车帝、IT之家、Hacker News）。
  - 支持在设置中自由开关平台、调整顺序或一键恢复默认。
  - 支持通过 uTools 子输入框实时筛选当前榜单标题。
- **金融行情与今日金价**
  - **核心指数 & 自选股**：覆盖 A 股、港股、美股主要指数与自选标的，支持搜索代码或名称添加/移除自选。
  - **今日金价**：内嵌在行情视图中（支持筛选直达），展示大盘贵金属、品牌金店、银行金条及回收参考报价，支持常用品牌置顶。
  - **加密货币**：展示市值 Top 15 币种（支持置顶），并自动结合汇率缓存折算参考价格。
  - **涨跌配色**：支持切换红涨绿跌（国内）或绿涨红跌（国际）。
- **汇率换算**
  - 支持常用货币日更基准汇率查看、双向互换与常用币种收藏。
  - 金额输入框支持彻底删空、一键清空重写、粘贴自动清洗千分位逗号与空白，并带防抖持久化。
- **在线翻译**
  - 支持自动检测语言与 100+ 种语言互译。
  - 双栏对照、语言与译文互换、识别语种与音标展示、一键复制译文。
  - 输入停顿自动翻译（也支持 `Cmd/Ctrl + Enter` 立即翻译），并在本地缓存最近 12 条翻译记录（不占用云同步空间）。
- **uTools 原生体验**
  - 支持 `mainPush` 搜索框快捷预览（热搜 / 行情 / 金价）。
  - 四种外观模式：跟随系统、按时间段自动切换、始终浅色、始终深色。
  - 底部悬浮液态玻璃导航栏（基于 `liquid-glass-surfaces`，无 WebGL2 环境自动降级为纯 CSS 毛玻璃）。
  - `utools.dbStorage` 仅存储轻量偏好设置，高频数据缓存与翻译历史保存在本地数据目录。

## ⌨️ 快捷唤醒指令

对应 [public/plugin.json](./public/plugin.json)：

| 指令 | 功能 | `mainPush` 预览 |
| --- | --- | :---: |
| `Pulse` | 打开插件主界面 | - |
| `热搜` | 直达多平台实时热搜 | ✅ |
| `行情` | 直达 A/港/美股与加密货币行情 | ✅ |
| `金价` | 直达行情中的金价板块 | ✅ |
| `汇率` | 直达汇率换算 | - |
| `翻译` | 直达多语言在线翻译 | - |

## 🛠️ 技术栈

- **前端**：React 19 + TypeScript + Vite 6
- **UI & 动效**：`lucide-react`、`liquid-glass-surfaces`（Apache-2.0）
- **桥接层**：零第三方依赖的 CommonJS `bridge/preload.js`（最小暴露原则，仅向前端挂载 `window.services`；网络请求仅允许 `https:` 与本地回环 `http:` 地址）
- **包管理**：`pnpm`

## 📦 数据来源

- **热搜榜单 / 金价 / 汇率 / 在线翻译**：基于开源项目 [60s API](https://github.com/vikiboss/60s) 公共实例池（内置自动故障转移与测速）。
- **A/港/美股行情与联想搜索**：腾讯行情（主源）/ 东方财富（备源）。
- **加密货币行情**：CoinGecko（主源）/ OKX 现货（备源）。
- **汇率兜底源**：`open.er-api.com`。

> 部分上游榜单（如猫眼票房、懂车帝）受源站策略影响可能偶发返回异常，属公共上游波动。如需更高稳定性，可自行部署 `vikiboss/60s` 实例后按需替换 `src/config/defaults.ts` 中的默认地址。

## 🚀 本地开发与构建

环境要求：Node.js、`pnpm`、uTools 客户端及「uTools 开发者工具」。

```bash
# 安装依赖
pnpm install

# 本地开发预览（浏览器环境，部分原生桥接能力自动降级）
pnpm dev

# 类型检查
pnpm typecheck

# 生产构建（输出到 dist/，并自动复制 bridge/preload.js）
pnpm build
```

在 uTools 中加载运行：

1. 打开 **uTools 开发者工具**，新建或打开插件项目。
2. 将开发配置中的 `plugin.json` 指向构建产物目录 `dist/plugin.json`（先执行 `pnpm build`）。
3. 在开发者工具中重载/运行插件即可调试；打包发布时直接打包 `dist/` 目录。

## 📁 项目结构

```text
pulse/
├── bridge/
│   └── preload.js            # uTools 预加载桥接层（本地缓存与受限 HTTP 请求）
├── public/
│   ├── logo.png              # 插件图标
│   └── plugin.json           # uTools 插件清单与入口指令配置
├── src/
│   ├── components/           # 界面面板（热搜/行情/金价/汇率/翻译/设置/Dock 等）
│   ├── config/defaults.ts    # 默认配置、平台列表与缓存 TTL
│   ├── hooks/                # 轻量 SWR 缓存与刷新 Hook
│   ├── services/             # 数据适配、实例池、缓存与设置存储、mainPush
│   ├── styles/global.css     # 全局样式与深浅色主题变量
│   ├── types/                # 数据模型与 uTools 类型声明
│   ├── App.tsx               # 主入口与生命周期联动
│   └── main.tsx              # React 挂载入口
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## ⚠️ 免责声明

- 本插件聚合的所有热搜、行情、金价、汇率及翻译数据均来自公开第三方接口，**仅供参考，不构成任何投资建议**。

## 📄 开源许可

本项目基于 [MIT License](./LICENSE) 开源。
