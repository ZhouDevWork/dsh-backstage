# dsh-backstage

<p align="center"><img src="assets/icon-180.png" width="96" alt="dsh-backstage"></p>

<p align="center">DeepSeek Harness 的会话后台面板：进度、当前操作、生成文件、工具调用、Token 与上下文事件，一眼看全。</p>

把当前会话的「后台状态」做成一个可视化面板放进右侧栏：完成了多少、还剩多少、现在在跑什么、下一步是什么、写了哪些文件、花了多少 token。不需要打开调试面板，也不用翻对话记录。

## 面板内容

| 区域 | 显示什么 | 数据来源 |
| --- | --- | --- |
| 基本信息 | 会话标题、运行/空闲、模型（provider · model · 推理强度）、session、轮次/步骤、耗时 | `title` `modelSelection` `sessionStats` `useSession` |
| 进度 | 总览条（已完成实心 / 进行中闪烁 / 未开始暗色，最多 48 段）+ 每条任务自己的进度条与百分比；顶部是 `已完成 X / Y` 与剩余 N 项，长清单只开窗显示当前项前后 14 项，没有清单时按轮次自动生成并标注来源 | `todos`，回退 `turnOutline` |
| 执行中 & 下一步 | 此刻的实时操作（`正在调用 ops_bash：执行 npm test` / `模型正在生成（第 3 步）`）、第 k / n 项、整体百分比、本回合已执行步数、本步已执行时长（每 1s 刷新）；下一步是首个待办任务 | `backstageActivity` + `todos` + `sessionStats` |
| Token 统计 | 未命中输入 / 输出 / 缓存写 / 缓存读 / 合计、缓存命中率、上下文窗口占用条（≥70% 变黄、≥90% 变红） | `tokenUsage` `contextPressure` |
| 生成文件 | 一行一个文件：新建/修改标签 + 文件名 + 该步骤消耗的 token，右列用中文说明这个文件做什么；按写入倒序，同一文件合并为「修改」；默认最新 8 条，其余折叠成「▸ 还有 N 个文件」 | `backstageActivity.files` |
| 后台工具 | 每次工具调用一行：工具名 + 具体指令（shell 命令、文件路径、搜索词、插件操作……）+ 第几步 + 状态点（蓝=执行中、灰=完成、红=失败标「失败」）；默认最新 8 条，其余折叠成「▸ 还有 N 次调用」 | `backstageActivity.tools` |
| 上下文事件 | 最近 8 轮用户提问 + 助手回复摘要（倒序，2 行截断） | `turnOutline` |

空状态都有占位文案，不会出现空白卡片；样式全部使用 DSH 主题 token（`--dsw-alias-*`），深浅色自动跟随；中英文均已注册。

长会话下界面也不会变卡：任务清单按当前项开窗（前后共 14 项），分段条最多 48 段，生成文件与后台工具各只渲染最新 8 条、其余收进原生 `<details>` 折叠区；计时与完成数都来自宿主投影（事件时间 + `todo/write` 推进），不靠客户端猜测。

## 两个入口

1. **会话标题右侧的仪表盘按钮**：显示实时进度 `已完成/总数`，点击直接打开面板。
2. **右侧栏顶部的 `+` → 后台任务面板**。

## 没有任务清单也能看进度

智能体不一定每次都调用 todo 工具，这时面板不会空转：

- 有清单时以清单为准，来源标注「任务清单」；
- 没有清单时按对话轮次自动生成任务：每一轮请求算一项，已回复标 ✓，正在跑的那轮标 ◐；
- 智能体一旦建立清单，面板自动切回清单口径，两种口径不混用。

## 进度会自己往前走

- 宿主投影记录 `tool/call`、`assistant/message`（含 token 用量）与 `turn/end`，面板据此把已结束的轮次折算成清单进度，不会一直卡在第一步；
- 任务全部完成且会话空闲时显示「任务已全部完成，清单已自动清除」并收起旧清单，下一次任务重新开始。

## 生成文件的作用怎么来的

作用列一律用中文，纯本地启发式，不调用模型：

1. 文件自己的中文注释或 Markdown 标题优先（`/** 把事件折成投影 */`、`# 安装说明`）；
2. 文件名：`README.md` → 项目说明文档，`LICENSE` → 开源许可证，`*.test.js` → 测试脚本，`locale/*.json` → 本地化文案；
3. 扩展名 + 结构特征：带 `__ModuleLoader__` 的 `.js` → DSH 浏览器端插件模块，带 `sessionProjections` 的 → DSH 宿主端插件模块，`.html` 取 `<title>`，其余按扩展名给中文类型。

## 安装

需要 DSH 0.1.0-rc.5 或更高版本（面板依赖内置的 `ui-sidebar-right` 与 `token-meter`）。

### 方式一：从 GitHub 安装

```
plugin_manager action=install_bundle target="github:ZhouDevWork/dsh-backstage"
```

等价命令行：

```bash
pnpm add github:ZhouDevWork/dsh-backstage
```

### 方式二：克隆后从本地目录安装

```bash
git clone https://github.com/ZhouDevWork/dsh-backstage.git
```

```
plugin_manager action=install_bundle target="<克隆目录的绝对路径>"
```

本地目录是软链接安装，改代码刷新页面即生效，适合二次开发。

### 方式三：图形界面

**Plugins → Add plugin**，选择克隆下来的目录。

安装后刷新页面（Ctrl+R），在右侧栏 `+` 里选择「后台任务面板」。

## 卸载

```
plugin_manager action=remove_bundle target="@local/dsh-backstage"
```

## 工作原理

两半结构：宿主端 `src/index.js` 折叠会话事件注册 `backstageActivity` 投影，浏览器端 `src/client.js` 负责注册界面并读取投影。事件折叠规则、数据模型、样式与本地化约定见 [docs/architecture.md](docs/architecture.md)。

## 目录结构

```
dsh-backstage/
├── src/
│   ├── index.js            # 宿主端：折叠 turn/step/tool/todo 事件为 backstageActivity
│   └── client.js           # 浏览器端：标签页、面板、表头按钮、样式与文案
├── locale/
│   ├── en.json             # 市场展示用标题与描述（英）
│   └── zh.json             # 市场展示用标题与描述（中）
├── assets/
│   ├── icon.svg            # DSH 内使用的矢量图标
│   ├── icon-180.png        # 商店用位图（180×180）
│   └── icon-512.png        # 商店用位图（512×512）
├── docs/
│   └── architecture.md     # 工作原理与数据模型
├── cordis.patch.yml        # 把插件插入 DSH 宿主
├── package.json
├── CHANGELOG.md            # 版本记录
├── README.md
└── LICENSE
```

## 开发

零构建：`src/client.js` 直接通过 `window.__ModuleLoader__.load({ id, factory })` 注册，React 由 DSH 客户端提供，不需要打包器；`src/index.js` 是普通 ESM，由宿主加载。

- 加新的折叠数据：在 `EMPTY` 里加字段、在对应事件分支维护、把 `stateVersion` 加一；
- 加新的面板区块：加一个 `Card` + `locale` 键，数据优先复用已有投影；
- 改完刷新页面即可看到效果，运行时文案在 `src/client.js` 顶部的 `ZH` / `EN` 字典里。

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。

## License

MIT