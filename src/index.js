/**
 * Backstage host half: folds the live turn / step / tool / todo events of every
 * session into one client-visible projection, `backstageActivity`, so the panel
 * can say what the agent is doing now, which files it wrote, which tools it ran,
 * and how far the task list has actually moved.
 *
 * The fold is deliberately tiny and purely additive: it never rewrites the
 * session log and it degrades to `idle` when a build emits no step events.
 */

/** Host plugin name used by the loader's diagnostics. */
export const name = 'dsh-backstage'

/** The session projection registry owns the fold drive. */
export const inject = ['sessionProjections']

/** The projection key read by the browser half via `useProjection`. */
export const PROJECTION_KEY = 'backstageActivity'

/** Bumped whenever the folded state's shape or meaning changes. */
const STATE_VERSION = 3

/** Newest-last cap for the file ledger; older entries fall off. */
const MAX_FILES = 60

/** Newest-last cap for the tool ledger; older entries fall off. */
const MAX_TOOLS = 50

/** Longest purpose line kept for one file, in characters. */
const PURPOSE_LIMIT = 120

const EMPTY = Object.freeze({
  turn: null,
  step: 0,
  phase: 'idle',
  tool: null,
  stepTokens: Object.freeze({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }),
  stepStartedAt: null,
  toolStartedAt: null,
  files: Object.freeze([]),
  tools: Object.freeze([]),
  todoTurn: null,
  lastEndedTurn: null,
})

/**
 * The registry only calls `.parse()` on both schemas; identity is enough for a
 * value this unit produces itself.
 */
const identity = { parse: (value) => value }

/** Clamp one long line to the purpose budget. */
function clip(text) {
  const line = String(text).replace(/\s+/g, ' ').trim()
  if (line.length <= PURPOSE_LIMIT) return line
  return line.slice(0, PURPOSE_LIMIT - 1) + '…'
}

/** Chinese type label per extension, used when the file cannot describe itself. */
const TYPE_PURPOSE = {
  '.js': 'JavaScript 脚本',
  '.mjs': 'JavaScript 模块',
  '.cjs': 'CommonJS 模块',
  '.ts': 'TypeScript 源码',
  '.tsx': 'React 组件',
  '.jsx': 'React 组件',
  '.py': 'Python 脚本',
  '.ps1': 'PowerShell 脚本',
  '.sh': 'Shell 脚本',
  '.json': 'JSON 配置',
  '.yml': 'YAML 配置',
  '.yaml': 'YAML 配置',
  '.toml': 'TOML 配置',
  '.md': 'Markdown 文档',
  '.html': 'HTML 页面',
  '.css': '样式表',
  '.svg': '矢量图标',
  '.txt': '文本文件',
}

/** Characters inspected when a file explains itself; writes can be megabytes. */
const SCAN_LIMIT = 4000

/** First comment or heading of a file, as written by its author. */
function firstRemark(content) {
  if (typeof content !== 'string' || !content) return ''
  const head = content.length > SCAN_LIMIT ? content.slice(0, SCAN_LIMIT) : content
  for (const raw of head.split(/\r?\n/).slice(0, 24)) {
    const line = raw.trim()
    if (!line) continue
    if (/^<!doctype/i.test(line)) continue
    if (/^<\/?(?:html|head|body|meta|link|div|span|section|main|script|style|p|ul|li|table|tr|td)\b/i.test(line)) continue
    if (/^[<>{}()[\];,.|&]+$/.test(line)) continue
    const comment = /^(?:\/\/+|\/\*+|\*+|#+|--+|<!--)\s*(.*?)\s*(?:\*+\/|-->)?$/.exec(line)
    if (comment && comment[1]) return clip(comment[1])
    const heading = /^#{1,6}\s+(.+)$/.exec(line)
    if (heading) return clip(heading[1])
    return ''
  }
  return ''
}

/**
 * One-line Chinese purpose for a generated file: its own Chinese comment or
 * heading when it has one, else a type label derived from the extension and a
 * few structural tells (DSH module halves, readme, locale copy, tests).
 */
function purposeOf(content, path) {
  const name = String(path || '').toLowerCase().split(/[\\/]/).pop() || ''
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot) : ''
  const body = typeof content === 'string' ? content : ''
  const base = TYPE_PURPOSE[ext] || '源代码文件'

  const remark = firstRemark(body)
  if (remark && /[\u4e00-\u9fff]/.test(remark)) return clip(remark)

  if (name === 'readme.md') return '项目说明文档'
  if (/(^|[\\/])locale[\\/]/.test(String(path || '').toLowerCase())) return '本地化文案：界面标题与描述'
  if (/\.(test|spec)\.|^test[-.]/.test(name)) return '测试脚本'
  if (/licen[cs]e|copying/.test(name)) return '开源许可证'
  if (ext === '.html') {
    const title = /<title>([^<]{1,200})<\/title>/i.exec(body.length > SCAN_LIMIT ? body.slice(0, SCAN_LIMIT) : body)
    return title && title[1].trim() ? clip('HTML 页面：' + title[1].trim()) : 'HTML 页面'
  }
  const probe = body.length > SCAN_LIMIT ? body.slice(0, SCAN_LIMIT) : body
  if (ext === '.js' && /__ModuleLoader__/.test(probe)) return 'DSH 浏览器端插件模块'
  if (ext === '.js' && /sessionProjections|export\s+const\s+inject/.test(probe)) return 'DSH 宿主端插件模块'
  return base
}


/** Longest detail line kept for one tool call, in characters. */
const TOOL_LIMIT = 160

/**
 * Wall-clock milliseconds of one session event, used to time the step that is
 * running now. Session events carry either epoch milliseconds or an ISO time.
 */
function eventTime(event) {
  const raw = event && event.time
  if (typeof raw === 'number' && isFinite(raw)) return raw
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw)
    if (!isNaN(parsed)) return parsed
  }
  return Date.now()
}

/** Readable text out of a failed tool result. */
function errorText(error) {
  if (!error) return ''
  if (typeof error === 'string') return error
  if (typeof error === 'object') {
    if (typeof error.message === 'string' && error.message) return error.message
    if (typeof error.code === 'string' && error.code) return error.code
    try {
      return JSON.stringify(error)
    } catch {
      return ''
    }
  }
  return String(error)
}

/** Clamp one tool detail line. */
function clipTool(text) {
  const line = String(text).replace(/\s+/g, ' ').trim()
  if (line.length <= TOOL_LIMIT) return line
  return line.slice(0, TOOL_LIMIT - 1) + '…'
}

/** First string value among the given argument keys. */
function argText(args, keys) {
  if (!args) return ''
  for (const key of keys) {
    const value = args[key]
    if (typeof value === 'string' && value) return value
  }
  return ''
}

/** Path-ish argument of a tool call. */
function argPath(args) {
  return argText(args, ['file_path', 'path', 'target', 'url'])
}

/**
 * One-line Chinese description of what a tool call is about to do: the shell
 * command for a terminal tool, the file for a file tool, the action and target
 * for a registry tool, and the first real argument for anything else.
 */
function toolDetail(name, args) {
  const tool = String(name || '').toLowerCase()
  if (!args) return ''
  if (tool.includes('bash') || tool === 'shell' || tool.includes('terminal')) {
    const command = argText(args, ['command', 'cmd', 'script'])
    return command ? '执行 ' + clipTool(command) : ''
  }
  if (tool.includes('write')) return '写入 ' + (argPath(args) || '文件')
  if (tool.includes('edit')) return '修改 ' + (argPath(args) || '文件')
  if (tool.includes('read') || tool.includes('inspect')) return '读取 ' + (argPath(args) || '文件')
  if (tool.includes('grep')) {
    const pattern = argText(args, ['pattern', 'query'])
    return pattern ? '搜索 ' + clipTool(pattern) : ''
  }
  if (tool.includes('glob')) {
    const pattern = argText(args, ['pattern'])
    return pattern ? '查找 ' + clipTool(Array.isArray(pattern) ? pattern.join(' ') : pattern) : ''
  }
  if (tool === 'plugin_manager') {
    const action = argText(args, ['action'])
    const target = argText(args, ['target'])
    return (action ? '插件：' + action : '插件操作') + (target ? ' ' + target : '')
  }
  if (tool.includes('subagent') || tool.includes('workflow')) return argText(args, ['description', 'prompt'])
  if (tool.includes('job_')) return '任务 ' + (argText(args, ['job_id']) || '')
  if (tool.includes('todo')) {
    const items = Array.isArray(args.todos) ? args.todos : []
    return items.length ? items.length + ' 项待办' : '更新任务清单'
  }
  const first = argText(args, ['command', 'query', 'pattern', 'description', 'path', 'file_path', 'prompt'])
  if (first) return clipTool(first)
  for (const value of Object.values(args)) {
    if (typeof value === 'string' && value) return clipTool(value)
    if (typeof value === 'number' || typeof value === 'boolean') return clipTool(String(value))
  }
  return ''
}

/** Push one tool call into the ledger; re-running the same call replaces it. */
function recordTool(state, data, args) {
  const id = typeof data.callId === 'string' && data.callId ? data.callId : null
  const name = typeof data.name === 'string' && data.name ? data.name : 'tool'
  const detail = toolDetail(name, args)
  const entry = {
    id,
    name,
    detail,
    turn: state.turn,
    step: state.step,
    status: 'running',
  }
  const kept = id ? state.tools.filter((tool) => tool.id !== id) : state.tools.slice()
  kept.push(entry)
  return kept.slice(-MAX_TOOLS)
}

/** Mark one finished tool call; unknown ids leave the ledger untouched. */
function settleTool(state, data) {
  const id = typeof data.callId === 'string' ? data.callId : null
  const failed = data.isError === true || (data.error !== undefined && data.error !== null)
  const status = failed ? 'error' : 'ok'
  const error = failed ? clipTool(errorText(data.error)) : ''
  let changed = false
  const tools = state.tools.map((tool) => {
    if (changed) return tool
    if (id ? tool.id === id : tool.status === 'running') {
      changed = true
      return error ? { ...tool, status, error } : { ...tool, status }
    }
    return tool
  })
  if (!changed) return state.tools
  return tools
}

/** Parse one tool call's raw JSON arguments without throwing on partial input. */
function parseArguments(raw) {
  if (typeof raw !== 'string' || !raw) return null
  try {
    const value = JSON.parse(raw)
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

/** Content a write-like call carries, or null when the call is not a file write. */
function writtenContent(args) {
  if (!args) return null
  for (const key of ['content', 'new_string', 'file_text', 'text']) {
    if (typeof args[key] === 'string' && args[key]) return args[key]
  }
  return null
}

/** Accumulate one file write into the ledger (same path replaces its entry). */
function recordFile(state, args, content) {
  const path = typeof args.file_path === 'string' ? args.file_path
    : typeof args.path === 'string' ? args.path : null
  if (!path) return state
  const previous = state.files.find((file) => file.path === path)
  const tokens = state.stepTokens.input + state.stepTokens.output
    + state.stepTokens.cacheRead + state.stepTokens.cacheWrite
  const entry = {
    path,
    action: previous ? 'update' : 'create',
    purpose: (previous ? previous.purpose : '') || purposeOf(content, path),
    tokens,
    turn: state.turn,
    step: state.step,
  }
  const kept = state.files.filter((file) => file.path !== path)
  kept.push(entry)
  return { ...state, files: kept.slice(-MAX_FILES) }
}

/**
 * Pure transition: previous state + one committed session event -> next state.
 * Unrelated events return the same reference so the drive does no work.
 */
function fold(state, event) {
  const data = (event && event.data) || {}
  switch (event && event.type) {
    case 'turn/start':
      return {
        ...state,
        turn: data.turn ?? null,
        step: 0,
        phase: 'thinking',
        tool: null,
        stepTokens: EMPTY.stepTokens,
        stepStartedAt: eventTime(event),
        toolStartedAt: null,
      }
    case 'step/start':
      return {
        ...state,
        turn: data.turn ?? state.turn,
        step: data.step ?? state.step,
        phase: 'thinking',
        tool: null,
        stepTokens: EMPTY.stepTokens,
        stepStartedAt: eventTime(event),
        toolStartedAt: null,
      }
    case 'assistant/message': {
      const usage = data.usage
      if (!usage || typeof usage !== 'object') return state
      return {
        ...state,
        stepTokens: {
          input: typeof usage.inputTokens === 'number' ? usage.inputTokens : 0,
          output: typeof usage.outputTokens === 'number' ? usage.outputTokens : 0,
          cacheRead: typeof usage.cacheReadTokens === 'number' ? usage.cacheReadTokens : 0,
          cacheWrite: typeof usage.cacheWriteTokens === 'number' ? usage.cacheWriteTokens : 0,
        },
      }
    }
    case 'tool/call': {
      // Parse the arguments once: a write can carry megabytes of content.
      const args = parseArguments(data.arguments)
      const named = {
        ...state,
        turn: data.turn ?? state.turn,
        step: data.step ?? state.step,
        phase: 'tool',
        tool: typeof data.name === 'string' && data.name ? data.name : null,
        toolStartedAt: eventTime(event),
      }
      const withTool = { ...named, tools: recordTool(named, data, args) }
      const content = writtenContent(args)
      return content === null ? withTool : recordFile(withTool, args, content)
    }
    case 'tool/result': {
      const tools = settleTool(state, data)
      const base = state.phase === 'idle' ? state : { ...state, phase: 'thinking', tool: null, toolStartedAt: null }
      return tools === state.tools ? base : { ...base, tools }
    }
    case 'step/end':
      return { ...state, phase: 'thinking', tool: null }
    case 'turn/end':
      return {
        ...state,
        turn: data.turn ?? state.turn,
        phase: 'idle',
        tool: null,
        lastEndedTurn: data.turn ?? state.lastEndedTurn,
      }
    case 'todo/write':
      return { ...state, todoTurn: state.turn }
    default:
      return state
  }
}

/** Host plugin body. */
export function apply(ctx) {
  try {
    ctx.effect(() => {
      let handle
      void ctx.sessionProjections
        .register({
          key: PROJECTION_KEY,
          stateVersion: STATE_VERSION,
          stateSchema: identity,
          init: () => EMPTY,
          apply: fold,
          wire: { viewSchema: identity, view: (state) => state, summary: false },
        })
        .then((registered) => {
          handle = registered
        }, () => {})
      return () => {
        if (handle && typeof handle.dispose === 'function') void handle.dispose()
      }
    }, 'backstage.activity')
  } catch {
    // A host that refuses the projection keeps the panel in plan-only mode.
  }
}