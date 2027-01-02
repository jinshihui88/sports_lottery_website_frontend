# 体彩投注记录管理系统 · 前端

## 1、项目简介

`sports-lottery-website` 是体育彩票投注记录管理系统的前端单页应用，基于 Vue 3 + TypeScript + Vite 构建。用于记录、复盘个人投注数据，并围绕"记录 → 统计 → 复盘 → 自律"提供投注记录、推荐记录、数据统计、年度盈亏热力图、纪律复盘、资金守卫、赔率画像、跟单归因、一键结算、AI 复盘教练等功能。

后端为独立仓库 `sports_lottery_website_backend`，前端通过 `/api` 前缀与后端交互。

## 2、技术栈

| 类别 | 选型 | 版本（`package.json`） |
| --- | --- | --- |
| 框架 | Vue 3（`<script setup>` + Composition API） | ^3.3.8 |
| 语言 | TypeScript | 5.3.3 |
| 构建 | Vite | ^5.0.8 |
| 路由 | Vue Router（History 模式） | ^4.2.5 |
| 状态管理 | Pinia | ^2.1.7 |
| UI 组件库 | Element Plus、@element-plus/icons-vue | ^2.4.4 / ^2.3.2 |
| 图表 | ECharts、vue-echarts（按需注册组件） | ^5.4.3 / ^6.6.1 |
| 请求 | Axios | ^1.6.2 |
| 日期 | dayjs | ^1.11.10 |
| 样式 | 原生 CSS（全局 `src/assets/main.css` + 组件 `scoped` 样式）、PostCSS + Autoprefixer | - |

> 已移除历史遗留的 Next.js 配置、Tailwind CSS、FullCalendar、lodash-es、vee-validate/yup、ESLint 及 unplugin 自动导入插件（见第 7 节）。

## 3、快速开始

### 3.1 环境要求

- Node.js 18+（当前验证环境 Node 22.23.4、npm 10.9.9）
- 本地已启动后端服务（默认 `http://localhost:49152`）

### 3.2 初始化与启动

```bash
npm install
npm run dev      # 开发服务，端口 80，自动打开浏览器
npm run build    # 生产构建，产物输出到 dist/
npm run preview  # 本地预览构建产物
```

### 3.3 验证

- 执行 `npm run build` 无报错，`dist/` 生成 `index.html`、`assets/`、`favicon.svg`。
- 访问 `http://localhost` 打开登录页，使用后端已注册账号登录后进入 `/dashboard`。

## 4、环境变量

配置位于 `.env.development`（开发）与 `.env.production`（生产），类型声明见 `src/env.d.ts`。

| 变量 | 作用 |
| --- | --- |
| `VITE_APP_ENV` | 运行环境标识（development / production） |
| `VITE_API_BASE_URL` | 后端接口基础地址；未配置时代码回退为 `/api` |
| `VITE_APP_DEBUG` | 调试开关标识 |

说明：开发环境变量中的地址会绕过 Vite 代理直连后端；若希望走代理，将 `VITE_API_BASE_URL` 设为 `/api` 或留空。

## 5、工程结构

```text
.
├── index.html                  # SPA 入口 HTML
├── vite.config.ts              # Vite 配置（@ 别名、80 端口、/api 代理到 localhost:49152）
├── postcss.config.js           # PostCSS（仅 autoprefixer）
├── tsconfig.json               # TS 配置（strict，@/* -> src/*）
├── tsconfig.node.json          # vite.config.ts 的 TS 配置
├── .env.development / .env.production
├── public/
│   └── favicon.svg             # 站点图标（原样复制到 dist 根目录）
├── docs/
│   ├── 前端技术栈.md           # 架构、路由、状态流、请求流说明
│   └── 功能亮点规划.md         # 页面走查与功能规划记录
├── src/
│   ├── main.ts                 # 应用初始化：Pinia、Router、Element Plus、全局样式
│   ├── App.vue                 # 根组件，承载 router-view
│   ├── env.d.ts                # Vite 客户端类型与 import.meta.env 类型
│   ├── assets/
│   │   └── main.css            # 全局样式：基础样式重置 + 根样式
│   ├── components/
│   │   ├── Layout.vue          # 后台布局：侧边菜单 + 顶栏 + 头像
│   │   ├── RecordDialog.vue    # 投注记录新增/编辑弹窗（含纪律字段、资金守卫预检、EV/凯利计算）
│   │   └── BatchAddDialog.vue  # 批量新增投注记录弹窗
│   ├── router/
│   │   └── index.ts            # 路由表与登录守卫
│   ├── stores/
│   │   ├── auth.ts             # 登录、注册、用户信息、头像与 token 状态
│   │   └── records.ts          # 投注记录列表、分页与增删改查
│   ├── types/
│   │   └── index.ts            # 共享类型：用户、投注记录、统计、分页、接口响应等
│   ├── utils/
│   │   ├── api.ts              # Axios 实例、拦截器、登录/注册/用户/推荐记录接口
│   │   ├── statistics.ts       # 统计与业务接口封装（总览/趋势/联赛/玩法/纪律/风险/推荐统计/待结算/结算）
│   │   ├── format.ts           # 日期、金额、百分比、盈亏格式化与 EV/凯利计算
│   │   ├── reportPoster.ts     # 年度投注报告长图 Canvas 绘制
│   │   └── ai.ts               # AI 复盘/对话请求与 SSE 流式读取
│   └── views/                  # 页面级组件（见第 6 节）
└── README.md
```

## 6、页面与功能清单

| 路由 | 页面文件 | 功能 |
| --- | --- | --- |
| `/login` `/register` | `Login.vue` `Register.vue` | 登录、注册（对接后端 `/user/login`、`/user/register`） |
| `/dashboard` | `Dashboard.vue` | 总览指标、投注趋势、类型分布、风险仪表盘、最近记录、待结算入口 |
| `/recommend-records` | `RecommendRecords.vue` | 推荐记录分页查询、新增、编辑、删除 |
| `/records` | `Records.vue` | 投注记录多条件筛选、分页、增删改、批量添加、导出 |
| `/settle` | `Settle.vue` | 一键结算工作台（待结算记录批量结算、比分录入） |
| `/statistics` | `Statistics.vue` | 概览、趋势、类型分布、联赛胜率、时间分布、明细分析 |
| `/calendar` | `Calendar.vue` | 年度盈亏热力图、日期详情弹窗、年度报告长图导出 |
| `/review` | `Review.vue` | 纪律复盘：综合评分、五维雷达、洞察与分组明细 |
| `/odds-profile` | `OddsProfile.vue` | 赔率画像：赔率-胜率散点、赔率区间画像表 |
| `/attribution` | `Attribution.vue` | 跟单归因：推荐人排行榜、归因偏差、回测曲线 |
| `/ai-coach` | `AiCoach.vue` | AI 复盘教练：生成复盘报告、流式输出、历史报告与追问对话 |
| `/profile` | `Profile.vue` | 个人资料、头像、偏好/资金守卫规则、通知与安全设置 |

## 7、关键配置与约定

- 路径别名：`@/*` 指向 `src/*`（`vite.config.ts` 与 `tsconfig.json` 保持一致）。
- 组件与 API 均为显式导入，Element Plus 在 `main.ts` 全量注册并引入全量样式。
- 开发服务：`host: true`（IPv4/IPv6 双栈）、端口 `80`、`/api` 代理到 `http://localhost:49152`。
- 请求封装：`src/utils/api.ts` 的拦截器直接返回 `response.data`，业务侧按 `res.code === 200` 判断成功；401 清理本地登录信息并跳转 `/login`。
- 配色约定：盈利/中奖为红，亏损/未中奖为绿（`text-red-500` / `text-green-500` 为各页面 `scoped` 样式内自定义类，非 Tailwind）。
- 仓库不再包含 Next.js 配置、Tailwind CSS、FullCalendar、lodash-es、vee-validate/yup、ESLint、unplugin 自动导入插件及其生成声明文件（`auto-imports.d.ts`、`components.d.ts`）、构建产物 `dist/`、截图等非源码文件。

## 8、踩坑备忘与后续建议

1. `npm run lint` 已随 ESLint 一并移除；当前未配置静态检查工具。
2. `npx vue-tsc --noEmit` 仍存在历史类型告警（如 `stores/auth.ts` 的响应断言、未使用导入等），`vite build` 不做类型检查，因此构建可通过；后续可先清理这些告警再补充 `type-check` 脚本。
3. `dist/` 已加入 `.gitignore`，部署前需重新执行 `npm run build`。
4. 生产环境地址配置在 `.env.production`，请勿把敏感配置提交入库。
