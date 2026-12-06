# dsh-backstage

<p align="center"><img src="assets/icon-180.png" width="96" alt="dsh-backstage"></p>


DeepSeek Harness（DSH）插件：把当前会话的「后台状态」做成一个可视化面板，放进右侧栏随时看。

> A DSH plugin that puts the session's backstage state — plan progress, current/next step, token usage, context events — into the right sidebar.

## 面板内容

| 区域 | 显示什么 | 数据来源 |
| --- | --- | --- |
| 基本信息 | 会话标题、运行/空闲、模型（provider · model · 推理强度）、session、轮次/步骤、耗时 | `title` `modelSelection` `sessionStats` `useSession` |
| 进度（分布） | 分布进度：一个任务一段的总览条（已完成实心 / 进行中闪烁 / 未开始暗色），下面每条任务自带进度条与百分比（`100%` / `进行中` / `0%`）；顶部仍是 `已完成 X / Y` 与剩余 N 项。没有任务清单时按轮次自动生成（右上角标注来源） | `todos`，回退 `turnOutline` |
| 执行中 & 下一步 | 正在执行：**此刻的实时操作**——`正在调用工具 bash（第 2 步）` / `模型正在生成（第 3 步）`，来自插件自带的宿主投影；并附 `第 k / n 项`、整体完成百分比、`本回合已执行 N 步`，没有进行中任务时为「等待模型响应」/「空闲」。下一步：首个 pending 任务，没有则「本轮结束后等待你的新指令」/「空闲」 | `backstageActivity`（宿主折叠 step/tool 事件）+ `todos` / `turnOutline` + `sessionStats` + running |
| Token 统计 | 未命中输入 / 输出 / 缓存写 / 缓存读 / 合计、缓存命中率、上下文窗口占用条（≥70% 变黄、≥90% 变红） | `tokenUsage` `contextPressure` |
| 生成文件 | 两列表格：`生成文件` 列是新建/修改标签 + 文件名 + 消耗的 token（含该步骤的缓存读写），`文件作用` 列用中文说明这个文件是什么、做什么。按写入倒序，同一文件合并为「修改」 | `backstageActivity.files`（宿主折叠写入类工具调用） |
| 后台工具 | 每次工具调用一行：工具名 + 具体指令（shell 命令、写入/读取的文件路径、搜索词、插件操作与目标……）+ 第几步 + 状态点（蓝=执行中、灰=完成、红=失败），按调用倒序 | `backstageActivity.tools`（宿主折叠工具调用与结果） |
| 上下文事件 | 最近 8 轮用户提问 + 助手回复摘要（倒序，2 行截断） | `turnOutline` |

### 没有任务清单也能看进度

智能体不一定每次都调用 todo 工具，这时面板不会空转：

- 有 `todos` 清单时以清单为准，来源标注「任务清单」。
- 没有清单时按对话轮次自动生成任务：每一轮你的请求算一项，已回复标 ✓，正在跑的那轮标 ◐，进度、剩余、当前、下一步、表头的 `已完成/总数` 全部随之变化，来源标注「按轮次自动识别」。
- 智能体一旦建立清单，面板自动切回清单口径，两种口径不会混用。

### 进度会自己往前走，完成后退场

- 智能体写文件、跑工具时，宿主投影 `backstageActivity` 会记下 `tool/call`、`assistant/message`（含 token 用量）与 `turn/end`。面板据此把「已经结束的轮次」折算成清单进度：清单里排在前面、还没勾选的任务会按已结束轮次依次推进，不再一直卡在第一步；正在跑的那一项保持 `进行中`。
- 任务全部完成且会话空闲时，面板显示「任务已全部完成，清单已自动清除」并收起旧清单；下一次任务（新的 `todo/write` 或新一轮对话）会重新生成清单。
- 「后台工具」卡把这次会话跑过的工具按调用倒序排成一行一条，左边是工具名小标签，中间是它能干什么（`ops_bash` 显示实际命令、`write/edit` 显示文件路径、`ops_grep` 显示搜索词、`plugin_manager` 显示动作与目标），右边标注发生在第几步，最左边的圆点表示状态：蓝色脉动=正在跑、灰色=成功、红色=报错。列表最多保留最近 50 次调用；空态显示「本会话还没有调用工具」。执行情况里的「正在执行」也会带上具体指令，例如「正在调用 ops_bash：执行 npm test」。

「生成文件」卡是两列表格（生成文件 / 文件作用）：按写入先后倒序，同一文件再次被写入会合并成一条并标记为「修改」，token 数刷新为本次步骤的用量；空态显示「本会话还没有写入文件」。

作用列一律用中文，判断顺序是：

1. 文件自己的中文注释或 Markdown 标题（如 `/** 把事件折成投影 */`、`# 安装说明`）优先，直接采用。
2. 文件名：`README.md` → 项目说明文档，`LICENSE` → 开源许可证，`*.test.js` → 测试脚本，`locale/*.json` → 本地化文案。
3. 扩展名 + 结构特征：带 `__ModuleLoader__` 的 `.js` → DSH 浏览器端插件模块，带 `sessionProjections` 的 → DSH 宿主端插件模块；`.html` 取 `<title>`；其余按扩展名给出中文类型（PowerShell 脚本、JSON 配置、Markdown 文档、样式表……）。

空状态有占位文案，不会出现空白卡片。样式全部使用 DSH 主题 token（`--dsw-alias-*`），跟随深色/浅色主题切换；中英文均已注册。

## 两个入口

1. **会话标题右侧的仪表盘按钮**：显示实时进度 `已完成/总数`，点击直接打开面板。
2. **右侧栏顶部的 `+` → 后台任务面板**。

## 安装

需要 DSH 0.1.0-rc.5 或更高版本（面板依赖 `ui-sidebar-right` 与 `token-meter`，二者随 DSH 内置）。

### 方式一：从 GitHub 安装（推荐）

在 DSH 里让助手执行：

```
plugin_manager action=install_bundle target="github:ZhouDevWork/dsh-backstage"
```

或者用命令行（等价于 `pnpm add`）：

```bash
pnpm add github:ZhouDevWork/dsh-backstage
```

### 方式二：克隆后从本地目录安装

```bash
git clone https://github.com/ZhouDevWork/dsh-backstage.git
```

然后：

```
plugin_manager action=install_bundle target="<克隆下来的目录绝对路径>"
```

本地目录是软链接安装，改代码后刷新页面即生效，适合二次开发。

### 方式三：图形界面

**Plugins → Add plugin**，选择克隆下来的目录。

安装完成后刷新页面（Ctrl+R），在右侧栏 `+` 里选择「后台任务面板」。

## 卸载

```
plugin_manager action=remove_bundle target="@local/dsh-backstage"
```

## 开发

插件是**零构建**的纯 JS 浏览器模块：`client.js` 直接通过 `window.__ModuleLoader__.load({ id, factory })` 注册，React 由 DSH 客户端提供，不需要打包器。

- `index.js` — 宿主半：把每个会话的 `turn/start`、`step/start`、`assistant/message`（token 用量）、`tool/call`（写入类调用进文件账本）、`tool/result`、`step/end`、`turn/end`、`todo/write` 折成一个 `backstageActivity` 投影（`{ turn, step, phase: 'thinking'|'tool'|'idle', tool, stepTokens, files, todoTurn, lastEndedTurn }`），浏览器侧用它显示「此刻在做什么」「写了哪些文件」并推进清单；注册失败时面板自动退回仅进度模式。
- `client.js` — 全部逻辑：注册 tab 类型 `backstage`、面板 body、表头按钮。
- `locale/en.json`、`locale/zh.json` — 插件市场展示用的标题与描述。
- `cordis.patch.yml` — bundle 插入行。

修改后刷新页面即可看到效果；面板内的运行时文案在 `client.js` 顶部的 `ZH` / `EN` 字典里。

## 文件结构

```
dsh-backstage/
├── package.json
├── cordis.patch.yml
├── index.js          # host half: folds turn/step/tool/todo events into backstageActivity
├── client.js         # browser module: tab type + panel + header action
├── icon.svg
├── locale/
│   ├── en.json
│   └── zh.json
└── README.md
```

## License

MIT