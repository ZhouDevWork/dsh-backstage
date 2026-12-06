# 工作原理

这个插件由两半组成，各自跑在不同的进程里：

| 半边 | 文件 | 运行位置 | 职责 |
| --- | --- | --- | --- |
| 宿主端 | `src/index.js` | DSH 宿主（Node） | 折叠会话事件，注册 `backstageActivity` 会话投影，通过 wire 发给浏览器 |
| 浏览器端 | `src/client.js` | Web 客户端 | 注册右侧栏标签页与会话表头按钮，读取各类投影并渲染面板 |

宿主端本身不画东西，浏览器端本身不碰事件流；两边只通过「投影（projection）」交换数据。

## 事件折叠

DSH 的会话以事件流存储，宿主端注册的投影会在新事件到达时被调用：

```js
await ctx.sessionProjections.register({
  key: 'backstageActivity',
  stateVersion: 3,
  init,
  apply(state, event, sessionContext) { /* ... */ },
  wire: { viewSchema, view: (state) => state, summary: false },
})
```

`apply` 里关心的事件与用途：

| 事件 | 折叠结果 |
| --- | --- |
| `turn/start` | 当前轮次 `turn` |
| `step/start` | 当前步骤 `step`，写入 `op = { kind: 'step' }` |
| `assistant/message` | `op = { kind: 'llm' }`，并记录 `stepTokens`（input/output/cacheRead/cacheWrite） |
| `tool/call` | `op = { kind: 'tool', tool: <name> }`；写入类工具进「生成文件」账本；每次调用进「后台工具」账本 |
| `tool/result` | 按 `callId` 结算对应工具条目的成功/失败 |
| `todo/write` | 记录 `todoTurn`，用于判断清单是否过期 |
| `turn/end` | 记录 `lastEndedTurn`，用于把已结束的轮次折算成清单进度 |

两个账本都有上限：文件 60 条、工具 50 条，超出时丢弃最旧的，避免长时间会话把投影撑大。`tool/call` 与 `tool/result` 通过 `callId` 配对，未配对的条目保持 `running`。

写入类工具（`write` / `edit` / `create_file` 等）从参数里取路径与内容：路径字段兼容 `file_path`、`path`、`filePath`，内容兼容 `content`、`new_string`、`file_text`、`text`。同一路径重复写入合并为一条，`action` 记为 `update`。

## 文件作用推断

「生成文件」卡的作用列一律输出中文，判断顺序写死在 `purposeOf(content, path)` 里：

1. 文件自己的中文注释或 Markdown 标题（`firstRemark()` 会跳过 doctype、HTML 结构标签、纯符号行）；
2. 知名文件名：`README.md`、`LICENSE`、`*.test.js` / `*.spec.js`、`locale/*.json`；
3. 扩展名 + 结构特征：含 `__ModuleLoader__` 的 `.js` 判为「DSH 浏览器端插件模块」，含 `sessionProjections` 或 `export const inject` 的判为「DSH 宿主端插件模块」，`.html` 取 `<title>`，其余按扩展名映射（`.ps1` → PowerShell 脚本，`.json` → JSON 配置……）。

这样不依赖任何模型调用，纯本地启发式，离线也能工作。

## 浏览器端读取

面板是挂在 `sidebar.right.pane.tab` 上的会话作用域组件，能拿到 `useProjection`、`useSession`、`t` 等标准 props：

```js
const title = props.useProjection('title')
const tokens = props.useProjection('tokenUsage')
const activity = props.useProjection('backstageActivity')
const running = props.useSession((session) => session.running)
```

用到的投影全部由 DSH 内置插件提供（`title`、`modelSelection`、`todos`、`sessionStats`、`tokenUsage`、`contextPressure`、`turnOutline`），只有 `backstageActivity` 是本插件新增的。

## 运行时结构

```text
宿主进程                         浏览器
─────────                        ───────
session events ──▶ apply()       ctx.slots.register(body)
                     │                   │
              backstageActivity ───wire──▶ useProjection()
                     │                   │
               stepTokens / files        React 渲染
               tools / op / turn         <style> + 主题 token
```

注册与渲染都在 `ctx.effect` 内完成，插件卸载时自动清理。

## 界面约定

- 样式只用 DSH 主题 token（`--dsw-alias-*`、`--dsw-radius-*`、`--dsw-font-mono`），深浅色主题自动跟随；
- 所有文案走 `ctx.locale.register`，中英文各一份，组件里用 `t('key')`；
- 卡片结构固定为「标题 + 右上角小字统计 + 内容/空态」，空态有占位文案，不会出现空白卡片。

## 扩展点

- 想加新的折叠数据：在 `src/index.js` 的 `EMPTY` 里加字段、在对应事件分支里维护、把 `stateVersion` 加一；
- 想加新的面板区块：在 `src/client.js` 里加一个 `Card`，配 `locale` 键，数据优先复用已有投影；
- 想换图标：`assets/icon.svg`（DSH 内使用）与 `assets/icon-180.png` / `icon-512.png`（商店用位图）是两套，商店只收位图。