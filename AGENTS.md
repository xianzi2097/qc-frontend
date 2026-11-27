# AGENTS.md — 换智能体必读

本仓库 = CodeNova **React 前端源码**（qx-dashboard-ts）。主开发分支 = **UI**。

## 铁律

- **改了 `src/` 必须 `npm run build` 再提交产物**——build 输出到 `qc-pocket-space/frontend/dashboard/`，源码和产物分两个仓提交；只提交源码 = 服务器还是旧前端
- 部署链：本仓 commit+push → build → `qc-pocket-space` 产物 commit+push → 服务器 pull
- CSS 尺寸一律 Tailwind rem 类；`px` 只许边框/阴影/字间距；lucide 图标用 `className="w-* h-*"` 不用 `size={xx}`
- 改 UI 入口/按钮先扫 `e2e/` 老用例同步改，否则 90 秒超时像卡死

## 测试

- e2e 在 `e2e/`（playwright，webServer 自动起 vite 5173 + uvicorn 8001）
- 跑前清代理：`$env:HTTP_PROXY=$null; $env:HTTPS_PROXY=$null`（Clash 会让健康检查 502 卡满）
- 陷阱清单见仓库记忆/`confirmDelete` 确认钮文本=「确认」、`getByText` 是模糊匹配

## 环境

- 前端只用本仓 node_modules；后端 Python 环境与本仓无关（见 `qc-pocket-space/AGENTS.md`）
- React SPA 无 Router 纯 state 切页；未登录 HomePage|CourseSquare，学生/老师各自 Dashboard

## 已知坑

- Tailwind v4：不用 `@import "tailwindcss" compat`；v4 不支持 @apply，自定义类写原生 CSS（@layer 外）
- 首页背景 `bg-1.png` 只铺主页右侧内容区，侧边栏永远纯色
- UI 是"无底洞"：不主动改 UI，等用户带明确方案来；用户指哪动哪
