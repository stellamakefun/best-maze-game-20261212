# Starlantern Labyrinth · 星灯迷宫

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/stellamakefun/best-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/stellamakefun/best-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

一座星夜里的迷宫：提着小灯笼的守夜人，要在三章夜色里找到星之钥匙、
躲开巡逻的余烬精灵、收集坠落的星星，最后推开青色光芒的出口之门。
走过的走廊会一点点墨染到右边的守夜人星图上——地图边走边填充。
每一局都计时、计步，结算按时间、步数与收集评 S / A / B / C。
原创主题、原创画面、原创音效。

## 三章

- **Chapter I · Moonlit Garden**（17×11，递归回溯）— 一把钥匙，学会提灯。
- **Chapter II · Braided Nebula**（21×13，编织环路）— 两只余烬精灵巡逻，荆棘丛减速扎人。
- **Chapter III · Eclipse Deep**（25×15，Prim 生成）— 两把钥匙、三只精灵，星辰之间的黑暗。

钥匙藏在离起点和出口都远的死胡同里，路线必须绕弯；走错路要花真实的时间，
被精灵抓住 +8 秒并掉一颗心，回到最近点亮的检查点灯笼旁。

## 玩法

- **WASD / 方向键** — 平滑走动（贴墙滑动，不跳格）；**Shift** — 冲刺
- **鼠标点击走廊** — 自动寻路走过去
- **Space** — 点亮检查点灯笼（被抓后回到这里）
- **H** — 星光提示：沿真实路线亮起一条星河（每章 3 次）
- **P / Esc** — 暂停 · **R** — 重开本章 · **M** — 静音 · **T** — 标题屏
- 标题屏点击章节卡片或按 **1 / 2 / 3** 选章

头顶的罗盘星芒指向下一把钥匙（拿到后指向出口门），出口的光柱穿雾可见；
右边星图只画走过的走廊，百分比实时增长。音效全部 WebAudio 合成：
脚步、拾星、钥匙、开门、被抓、胜利小竖琴。

## 本地运行

```sh
node serve.ts
# 打开 http://localhost:8080
```

纯静态文件，无构建步骤，无网络请求，无外部库：`game/index.html` 在桌面
Chrome 里离线打开就能玩。

## 结构

- `game/src/config.js` — 章节、调参与夜色调色板
- `game/src/rng.js` — 确定性随机与星尘哈希
- `game/src/maze.js` — 三种迷宫生成（回溯/编织/Prim）与 BFS 寻路
- `game/src/world.js` — 一局的模拟：移动碰撞、钥匙、精灵、荆棘、提示、评级
- `game/src/render.js` — Canvas 渲染：灯笼光晕、雾、星图面板、各画面
- `game/src/input.js` — 键盘与鼠标
- `game/src/audio.js` — WebAudio 合成音效
- `game/src/shots.js` — `?shot=title|play|late|win` 截图摆拍
- `game/src/main.js` — 启动、画面切换与主循环

截图：`screenshots/`（`shots.json` 记录每张图的 query）。
