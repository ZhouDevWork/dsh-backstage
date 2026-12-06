/**
 * Backstage host half: folds the live turn / step / tool / todo events of every
 * session into one client-visible projection, `backstageActivity`, so the panel
 * can say what the agent is doing now, which files it wrote, and how far the
 * task list has actually moved.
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
const STATE_VERSION = 2

/** Newest-last cap for the file ledger; older entries fall off. */
const MAX_FILES = 60

/** Longest purpose line kept for one file, in characters. */
const PURPOSE_LIMIT = 120

const EMPTY = Object.freeze({
  turn: null,
  step: 0,
  phase: 'idle',
  tool: null,
  stepTokens: Object.freeze({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }),
  files: Object.freeze([]),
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

/** First comment or heading of a file, as written by its author. */
function firstRemark(content) {
  if (typeof content !== 'string' || !content) return ''
  for (const raw of content.split(/\r?\n/).slice(0, 24)) {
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
    const title = /<title>([^<]{1,200})<\/title>/i.exec(body)
    return title && title[1].trim() ? clip('HTML 页面：' + title[1].trim()) : 'HTML 页面'
  }
  if (ext === '.js' && /__ModuleLoader__/.test(body)) return 'DSH 浏览器端插件模块'
  if (ext === '.js' && /sessionProjections|export\s+const\s+inject/.test(body)) return 'DSH 宿主端插件模块'
  return base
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
      }
    case 'step/start':
      return {
        ...state,
        turn: data.turn ?? state.turn,
        step: data.step ?? state.step,
        phase: 'thinking',
        tool: null,
        stepTokens: EMPTY.stepTokens,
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
      const named = {
        ...state,
        turn: data.turn ?? state.turn,
        step: data.step ?? state.step,
        phase: 'tool',
        tool: typeof data.name === 'string' && data.name ? data.name : null,
      }
      const content = writtenContent(parseArguments(data.arguments))
      return content === null ? named : recordFile(named, parseArguments(data.arguments), content)
    }
    case 'tool/result':
      return state.phase === 'idle' ? state : { ...state, phase: 'thinking', tool: null }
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