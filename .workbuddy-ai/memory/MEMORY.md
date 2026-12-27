# 项目长期记忆

## 仓库位置（用户约定）
- 前端仓库：`D:/project/sports_lottery_website_frontend`（Vue3 + TS + Vite，当前工作区）
- 后端仓库：`D:/project/sports_lottery_website_backend`（Maven / Spring Boot，`pom.xml`、`src/`、`docs/`）
- 约定：涉及前后端改动时，直接到对应仓库找到相关代码位置修改，无需再向用户确认路径。
- 后端仓库自带 `AGENTS.md`，改动后端前先阅读。

## 统计与口径（用户确认）
- `win_amount` 是净赢利 = 投注额 ×（赔率 − 1）；单条盈亏：中奖 +win_amount、未中奖 −bet_amount、待开奖 0；净收益 = Σ中奖win_amount − Σ未中奖bet_amount。
- 配色红盈绿亏：记录行中奖/成功 `#f89898`、未中奖/失败 `#95d475`（hover 不变色）；结果标签中奖/成功 `danger`、未中奖/失败 `success`、待定 `info`；盈亏正红 `#f56565` 负绿 `#48bb78`。
- 统计接口统一走 `src/utils/statistics.ts`（`/betting/statistics/overview|daily|league|bettype|discipline`），周期 all/7days/30days/3months/6months/1year（服务端计算），指定周期前端补零。
- 本地后端 49152 为用户 IDEA 调试进程，改后端后需用户在 IDEA 重启；验证用临时 `--server.port=49153` 实例 + `VITE_API_BASE_URL=http://localhost:49153/api`，不要杀用户进程。

## 阶段 1 已交付
- 年度盈亏热力图：`src/views/Calendar.vue`（ECharts calendar heatmap + 点击日期详情弹窗）。
- 纪律复盘：`src/views/Review.vue` + 路由 `/review` + 菜单“纪律复盘”；`RecordDialog.vue` 含 reasonType/confidence/isPlanned 选填；后端 `GET /betting/statistics/discipline`；数据库 `betting_record` 已加 `reason_type/confidence/is_planned` 列。

## 阶段 2 已交付
- 资金守卫：数据库 `user_setting` 表（本金/单注上限%/日止损/周止损/连亏冷静期）+ `betting_record.risk_override` 留痕列；`GET|PUT /api/user/setting`、`GET /api/betting/statistics/risk`；Profile 偏好设置落库、Dashboard 风险仪表盘、RecordDialog 实时预检 + 超限冷静期二次确认。
- 凯利/EV 与赔率画像：`utils/format.ts:calcValueEstimate`、`RecordDialog.vue` 自估胜率计算器、`src/views/OddsProfile.vue`（路由 `/odds-profile`、菜单“赔率画像”）。

## 阶段 3 已交付
- 跟单归因：`src/views/Attribution.vue`（/attribution、菜单「跟单归因」）+ `GET /api/recommend/statistics`；推荐人排行榜、模拟收益/ROI/连红连黑、按「日期+归一化对阵」匹配实际投注的盈亏归因、偏差明细与回测曲线。
- 年度投注报告长图：`src/utils/reportPoster.ts` Canvas 自绘 PNG（750×1320@2x，零外部依赖），`Calendar.vue` 弹窗预览/下载，含连红/连黑 streak 徽章。
- 一键结算工作台：`src/views/Settle.vue`（/settle、菜单「一键结算」）+ `GET /api/betting/records/pending`、`POST /api/betting/records/settle`；`betting_record` 增 `home_score/away_score`，`result` 1-中奖/2-未中奖/3-走水/NULL-待结算；中奖净赢利默认 `bet_amount×(odds−1)` 可手改，走水计 0；`RecordDialog.vue` 支持「待开奖」录入，`Dashboard.vue`/`Records.vue` 有待结算入口。
- 统计口径补充：`pendingCount` 仅统计 `result IS NULL`，新增 `pushCount`，胜率分母为已结算场次（win+lose）。

## 用户资料与注册
- 注册走真实 `POST /api/user/register`（`stores/auth.ts:register` 传 `confirmPassword`），不再模拟；`Profile.vue` 通过 `GET /api/user/info` 加载真实资料，头像存入 `user.avatar`（TEXT，支持 DataURL），更换走 `PUT /api/user/info` 并同步 `authStore.user`/localStorage 与 Layout 头像；`/user/info` 资料更新禁止改密码与状态。
- `GET /api/user/info` 对空 `last_login_time` 做兜底（`UserService.ensureLastLoginTime` 补写当前时间并清登录缓存），避免 `/profile`「最后登录」为空；`Profile.vue` 的 `formatDate` 空值显示 `-`。

## 其他
- 前端技术栈与规范见 `D:/project/sports_lottery_website_frontend/AGENTS.md`。
