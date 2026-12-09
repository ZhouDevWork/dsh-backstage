/**
 * Backstage — browser half.
 *
 * Contributes one right-sidebar tab type (`backstage`) with a session panel
 * that answers, at a glance: what this session is, how much of its plan is
 * done, what is running now, what runs next, how many tokens it has burned,
 * and which context events (turns) the window holds.
 *
 * Everything is read from shipped session projections, so this plugin holds
 * no transport state of its own:
 *   title · modelSelection · todos · sessionStats · tokenUsage ·
 *   contextPressure · turnOutline
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-backstage',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'backstage';
    const TAB_KIND = 'backstage';

    // ---------------------------------------------------------------- copy --

    const zh = {
      'tab.title': '后台任务',
      'tab.guide.title': '后台任务面板',
      'tab.guide.description': '进度、当前与下一步、Token 用量、上下文事件',
      'action.open': '打开后台任务面板',
      'section.info': '基本信息',
      'section.progress': '进度',
      'section.exec': '执行情况',
      'section.files': '生成文件',
      'files.count': '{n} 个 · 约 {tokens}',
      'files.create': '新建',
      'files.update': '修改',
      'files.empty': '本会话还没有写入文件。',
      'files.col.name': '生成文件',
      'files.col.purpose': '文件作用',
      'files.noPurpose': '（未提供说明）',
      'section.tools': '后台工具',
      'tools.count': '{n} 次调用',
      'tools.empty': '本会话还没有调用工具。',
      'tools.step': '第 {step} 步',
      'progress.cleared': '任务已全部完成，清单已自动清除',
      'progress.clearedHint': '本次 {total} 项全部完成；下一次任务开始时会重新生成清单。',
      'section.tokens': 'Token 统计',
      'section.events': '上下文事件',
      'status.running': '运行中',
      'status.idle': '空闲',
      'label.model': '模型',
      'label.session': '会话',
      'label.turns': '轮次',
      'label.steps': '步骤',
      'label.llm': '模型耗时',
      'label.tools': '工具耗时',
      'label.unknown': '—',
      'progress.summary': '已完成 {done} / {total}',
      'progress.remaining': '剩余 {n} 项',
      'progress.empty': '还没有任何轮次：发出第一条消息后，这里会按轮次自动记录进度。',
      'progress.plan': '任务清单',
      'progress.auto': '按轮次自动识别',
      'progress.autoHint': '未建立任务清单，进度按你的每一轮请求自动生成；智能体建立清单后自动切换。',
      'progress.turnItem': '第 {turn} 轮',
      'exec.now': '正在执行',
      'exec.next': '下一步',
      'exec.idle': '空闲，等待新指令',
      'exec.wait': '等待模型响应…',
      'exec.none': '没有待办步骤',
      'exec.afterTurn': '本轮结束后等待你的新指令',
      'exec.position': '第 {index} / {total} 项',
      'exec.positionTurns': '第 {index} / {total} 轮',
      'exec.turnSteps': '本回合已执行 {n} 步',
      'exec.elapsed': '本步已执行 {time}',
      'progress.more': '…还有 {n} 项未显示',
      'files.more': '还有 {n} 个文件',
      'tools.more': '还有 {n} 次调用',
      'tools.failed': '失败',
      'exec.planDone': '整体完成 {pct}%',
      'exec.opTool': '正在调用工具 {tool}（第 {step} 步）',
      'exec.opToolPlain': '正在调用工具 {tool}',
      'exec.opToolDetail': '正在调用 {tool}：{detail}',
      'exec.opThinking': '模型正在生成（第 {step} 步）',
      'exec.opThinkingPlain': '模型正在生成回复',
      'progress.running': '进行中',
      'token.uncached': '未缓存输入',
      'token.cacheRead': '缓存读取',
      'token.cacheWrite': '缓存写入',
      'token.output': '输出',
      'token.total': '合计',
      'token.hit': '缓存命中率 {pct}%',
      'token.context': '上下文占用',
      'token.contextValue': '{used} / {window}（{pct}%）',
      'token.empty': '本会话还没有产生用量。',
      'events.empty': '还没有对话轮次。',
      'events.turn': '第 {turn} 轮',
      'events.prompt': '用户',
      'events.response': '助手',
      'events.count': '最近 {shown} / 共 {total} 轮',
    };

    const en = {
      'tab.title': 'Backstage',
      'tab.guide.title': 'Backstage panel',
      'tab.guide.description': 'Progress, current and next step, tokens, context events',
      'action.open': 'Open the Backstage panel',
      'section.info': 'Overview',
      'section.progress': 'Progress',
      'section.exec': 'Execution',
      'section.files': 'Files',
      'files.count': '{n} files · ~{tokens}',
      'files.create': 'new',
      'files.update': 'edit',
      'files.empty': 'No files written in this session yet.',
      'files.col.name': 'File',
      'files.col.purpose': 'Purpose',
      'files.noPurpose': '(no description)',
      'section.tools': 'Tools',
      'tools.count': '{n} calls',
      'tools.empty': 'No tool calls in this session yet.',
      'tools.step': 'step {step}',
      'progress.cleared': 'Every task is done; the list was cleared',
      'progress.clearedHint': 'All {total} tasks finished; a new list appears with the next task.',
      'section.tokens': 'Tokens',
      'section.events': 'Context events',
      'status.running': 'Running',
      'status.idle': 'Idle',
      'label.model': 'Model',
      'label.session': 'Session',
      'label.turns': 'Turns',
      'label.steps': 'Steps',
      'label.llm': 'Model time',
      'label.tools': 'Tool time',
      'label.unknown': '—',
      'progress.summary': '{done} of {total} done',
      'progress.remaining': '{n} left',
      'progress.empty': 'No turns yet — once you send the first message, progress follows the turns.',
      'progress.plan': 'Plan',
      'progress.auto': 'Tracked by turn',
      'progress.autoHint': 'No plan is set, so progress follows each of your turns; it switches back as soon as the agent builds one.',
      'progress.turnItem': 'Turn {turn}',
      'exec.now': 'Running now',
      'exec.next': 'Up next',
      'exec.idle': 'Idle, waiting for instructions',
      'exec.wait': 'Waiting for the model…',
      'exec.none': 'Nothing queued',
      'exec.afterTurn': 'Waiting for your next instruction after this turn',
      'exec.position': 'Item {index} of {total}',
      'exec.positionTurns': 'Turn {index} of {total}',
      'exec.turnSteps': '{n} steps in this turn',
      'exec.elapsed': 'Step running for {time}',
      'progress.more': '…{n} more items not shown',
      'files.more': '{n} more files',
      'tools.more': '{n} more calls',
      'tools.failed': 'failed',
      'exec.planDone': '{pct}% of the plan done',
      'exec.opTool': 'Running tool {tool} (step {step})',
      'exec.opToolPlain': 'Running tool {tool}',
      'exec.opToolDetail': 'Running {tool}: {detail}',
      'exec.opThinking': 'Model is generating (step {step})',
      'exec.opThinkingPlain': 'Model is generating a reply',
      'progress.running': 'running',
      'token.uncached': 'Input (uncached)',
      'token.cacheRead': 'Cache read',
      'token.cacheWrite': 'Cache write',
      'token.output': 'Output',
      'token.total': 'Total',
      'token.hit': '{pct}% cache hit',
      'token.context': 'Context occupancy',
      'token.contextValue': '{used} / {window} ({pct}%)',
      'token.empty': 'No usage recorded in this session yet.',
      'events.empty': 'No turns yet.',
      'events.turn': 'Turn {turn}',
      'events.prompt': 'User',
      'events.response': 'Assistant',
      'events.count': 'Latest {shown} of {total} turns',
    };

    // --------------------------------------------------------------- style --

    const CSS = `
.bs-root{display:flex;flex-direction:column;gap:10px;padding:16px 16px 32px;box-sizing:border-box;height:100%;overflow:auto;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base)}
.bs-head{display:flex;flex-direction:column;gap:6px;padding-bottom:2px}
.bs-title{font-size:15px;font-weight:600;line-height:1.35;word-break:break-word}
.bs-sub{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.bs-chip{display:inline-flex;align-items:center;gap:4px;max-width:100%;padding:1px 6px;border-radius:var(--dsw-radius-xs,4px);background:var(--dsw-alias-card-tile-fill,rgba(128,128,128,.12));color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bs-chip.mono{font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:10.5px}
.bs-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-tertiary)}
.bs-dot.live{background:var(--dsw-alias-state-business-primary,#3b82f6);animation:bs-pulse 1.2s ease-in-out infinite}
@keyframes bs-pulse{0%,100%{opacity:1}50%{opacity:.3}}
.bs-card{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2));border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-card-fill,rgba(128,128,128,.06))}
.bs-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}
.bs-h small{font-weight:400;letter-spacing:0;text-transform:none;font-size:11px}
.bs-kv{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12px}
.bs-k{flex:none;color:var(--dsw-alias-label-secondary)}
.bs-v{min-width:0;text-align:right;font-family:var(--dsw-font-mono,ui-monospace,monospace);color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bs-bar{height:6px;border-radius:999px;background:var(--dsw-alias-border-l2,rgba(128,128,128,.25));overflow:hidden}
.bs-bar>i{display:block;height:100%;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3b82f6);transition:width .25s ease}
.bs-bar.warn>i{background:var(--dsw-alias-state-warn-primary,#f59e0b)}
.bs-bar.full>i{background:var(--dsw-alias-state-error-primary,#ef4444)}
.bs-todos{display:flex;flex-direction:column;gap:5px;margin:0;padding:0;list-style:none}
.bs-todo{display:flex;align-items:flex-start;gap:6px;font-size:12px;line-height:1.45;color:var(--dsw-alias-label-secondary)}
.bs-todo .mark{flex:none;width:12px;text-align:center;font-size:11px}
.bs-todo.done{color:var(--dsw-alias-label-tertiary);text-decoration:line-through;text-decoration-color:var(--dsw-alias-border-l3,rgba(128,128,128,.5))}
.bs-todo.done .mark{color:var(--dsw-alias-label-tertiary);text-decoration:none}
.bs-todo.now{color:var(--dsw-alias-label-primary);font-weight:500}
.bs-todo.now .mark{color:var(--dsw-alias-state-business-primary,#3b82f6);animation:bs-pulse 1.2s ease-in-out infinite}
.bs-step{display:flex;flex-direction:column;gap:2px}
.bs-step-k{font-size:10.5px;letter-spacing:.03em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}
.bs-step-v{font-size:12.5px;line-height:1.45;color:var(--dsw-alias-label-primary);word-break:break-word}
.bs-step-v.muted{color:var(--dsw-alias-label-tertiary)}
.bs-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.bs-tile{display:flex;flex-direction:column;gap:1px;padding:6px 8px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-card-tile-fill,rgba(128,128,128,.1))}
.bs-tile-k{font-size:10.5px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bs-tile-v{font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:13px;color:var(--dsw-alias-label-primary)}
.bs-tile.total{background:var(--dsw-alias-card-fill,rgba(128,128,128,.06));border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.25))}
.bs-ctx{display:flex;flex-direction:column;gap:4px}
.bs-ctx-row{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.bs-ctx-row b{font-family:var(--dsw-font-mono,ui-monospace,monospace);font-weight:500;color:var(--dsw-alias-label-primary)}
.bs-ev{display:flex;flex-direction:column;gap:3px;padding-top:8px;border-top:1px dashed var(--dsw-alias-border-l1,rgba(128,128,128,.2))}
.bs-ev:first-of-type{padding-top:0;border-top:0}
.bs-ev-h{display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.bs-line{display:flex;gap:6px;font-size:12px;line-height:1.45}
.bs-line-k{flex:none;width:26px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);padding-top:1px}
.bs-line-v{min-width:0;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.bs-line.p .bs-line-v{color:var(--dsw-alias-label-primary)}
.bs-empty{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.bs-cleared{display:flex;flex-direction:column;gap:2px;padding:6px 8px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-card-tile-fill,rgba(128,128,128,.1))}
.bs-cleared-h{font-size:12px;color:var(--dsw-alias-label-primary)}
.bs-cleared-s{font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.bs-ftable{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);column-gap:8px;width:100%}
.bs-fh{padding-bottom:4px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2));font-size:10.5px;letter-spacing:.02em;color:var(--dsw-alias-label-tertiary)}
.bs-fc{display:flex;align-items:flex-start;padding:5px 0;border-bottom:1px dashed var(--dsw-alias-border-l1,rgba(128,128,128,.16));font-size:11.5px;line-height:1.4;min-width:0}
.bs-fname{flex-direction:column;gap:1px;overflow:hidden}
.bs-fname .bs-file-path{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bs-file-meta{display:flex;align-items:center;gap:5px;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.bs-fwhy{color:var(--dsw-alias-label-tertiary);word-break:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bs-file-act{flex:none;padding:0 4px;border-radius:3px;background:var(--dsw-alias-card-tile-fill,rgba(128,128,128,.12));font-size:9.5px;color:var(--dsw-alias-label-secondary)}
.bs-file-act.new{color:var(--dsw-alias-state-business-primary,#3b82f6)}
.bs-file-path{flex:1 1 auto;min-width:0;font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:11.5px;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bs-file-tok{flex:none;font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.bs-tools{display:flex;flex-direction:column;gap:2px;width:100%}
.bs-tool{display:flex;align-items:baseline;gap:6px;padding:3px 0;border-bottom:1px solid var(--dsw-alias-border-l2);min-width:0}
.bs-tool:last-child{border-bottom:none}
.bs-tool-dot{flex:none;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-label-tertiary);align-self:center}
.bs-tool.running .bs-tool-dot{background:var(--dsw-alias-state-business-primary,#3b82f6);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary,#3b82f6) 20%,transparent)}
.bs-tool.error .bs-tool-dot{background:var(--dsw-alias-state-error-primary,#ef4444)}
.bs-tool-name{flex:none;font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:10.5px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-card-tile-fill);border-radius:3px;padding:0 4px;line-height:16px}
.bs-tool-detail{flex:1 1 auto;min-width:0;font-size:11.5px;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bs-tool-bad{flex:none;font-size:10px;color:var(--dsw-alias-state-error-primary)}
.bs-tool-step{flex:none;font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:10px;color:var(--dsw-alias-label-caption)}
.bs-file-why{font-size:11px;line-height:1.4;color:var(--dsw-alias-label-tertiary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.bs-hint{font-size:10.5px;line-height:1.45;color:var(--dsw-alias-label-caption,var(--dsw-alias-label-tertiary))}
.bs-now{display:flex;flex-direction:column;gap:4px;margin-top:3px}
.bs-now-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.bs-now-k{font-variant-numeric:tabular-nums}
.bs-now-v{font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.bs-now-foot{font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.bs-seg{display:flex;gap:2px;height:6px;margin-bottom:2px}
.bs-seg>i{flex:1 1 0;min-width:4px;border-radius:2px;background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.25))}
.bs-seg>i.done{background:var(--dsw-alias-state-business-primary,#3b82f6)}
.bs-seg>i.now{background:var(--dsw-alias-state-business-primary,#3b82f6);animation:bs-pulse 1.2s ease-in-out infinite}
.bs-todo-row{display:flex;align-items:flex-start;gap:6px;width:100%}
.bs-todo-text{flex:1 1 auto;min-width:0}
.bs-todo-pct{flex:none;font-family:var(--dsw-font-mono,ui-monospace,monospace);font-size:10.5px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}
.bs-todo.now .bs-todo-pct{color:var(--dsw-alias-state-business-primary,#3b82f6)}
.bs-todo-bar{height:4px;margin:3px 0 0 18px;border-radius:2px;overflow:hidden;background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.18))}
.bs-todo-bar>i{display:block;height:100%;border-radius:2px;background:var(--dsw-alias-state-business-primary,#3b82f6)}
.bs-todo-bar.done>i{opacity:.55}
.bs-todo-bar.now>i{width:35%;animation:bs-slide 1.4s ease-in-out infinite}
@keyframes bs-slide{0%{transform:translateX(-100%)}100%{transform:translateX(285%)}}
.bs-src{flex:none;padding:0 5px;border-radius:var(--dsw-radius-xs,4px);background:var(--dsw-alias-card-tile-fill,rgba(128,128,128,.12));font-size:10px;font-weight:400;letter-spacing:0;text-transform:none;color:var(--dsw-alias-label-tertiary)}
.bs-act{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer}
.bs-act:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14));color:var(--dsw-alias-label-primary)}
.bs-act:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,#3b82f6);outline-offset:1px}
.bs-act svg{display:block;flex:none}
.bs-act-count{font-family:var(--dsw-font-mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}
.bs-act.live .bs-act-count{color:var(--dsw-alias-state-business-primary,#3b82f6)}
.bs-more{margin-top:2px}
.bs-more>summary{display:list-item;cursor:pointer;font-size:10.5px;line-height:1.6;color:var(--dsw-alias-label-tertiary);list-style:none}
.bs-more>summary::-webkit-details-marker{display:none}
.bs-more>summary::before{content:'▸ '}
.bs-more[open]>summary::before{content:'▾ '}
.bs-more>summary:hover{color:var(--dsw-alias-label-secondary)}
.bs-ftable>.bs-more{grid-column:1 / -1}
.bs-ftable-inner,.bs-tools-inner{margin-top:2px}
`;

    function ensureStyle() {
      if (typeof document === 'undefined') return;
      const id = 'dsh-backstage-style';
      let el = document.getElementById(id);
      if (!el) {
        el = document.createElement('style');
        el.id = id;
        document.head.appendChild(el);
      }
      // Hot reloads keep the old <style> node: always resync its text so a
      // refreshed module never inherits the previous version's rules.
      if (el.textContent !== CSS) el.textContent = CSS;
    }

    // ------------------------------------------------------------- helpers --

    /** Compact token count: 942 · 12.3K · 1.4M. */
    function fmtTokens(n) {
      if (typeof n !== 'number' || !isFinite(n) || n <= 0) return '0';
      if (n < 1000) return String(Math.round(n));
      if (n < 1000000) {
        const k = n / 1000;
        return (k < 10 ? k.toFixed(1) : String(Math.round(k))) + 'K';
      }
      return (n / 1000000).toFixed(n < 10000000 ? 2 : 1) + 'M';
    }

    /** Short duration: 820ms · 3.2s · 1m 12s. */
    function fmtDuration(ms) {
      if (typeof ms !== 'number' || !isFinite(ms) || ms <= 0) return '—';
      if (ms < 1000) return Math.round(ms) + 'ms';
      const s = ms / 1000;
      if (s < 60) return s.toFixed(s < 10 ? 1 : 0) + 's';
      const m = Math.floor(s / 60);
      const rest = Math.round(s % 60);
      return rest ? m + 'm ' + rest + 's' : m + 'm';
    }

    function ratioPct(value, limit) {
      if (!limit || limit <= 0) return 0;
      return Math.min(100, Math.round((value / limit) * 100));
    }

    function clampList(value) {
      return Array.isArray(value) ? value : [];
    }

    /**
     * The plan the panel shows. An agent-authored `todos` list wins; without
     * one the panel tracks the conversation instead, so a session that never
     * called the todo tool still gets progress, a current step and a next
     * step: every turn is one task, finished turns are done, and the last
     * turn counts as running while the session is.
     */
    function derivePlan(todos, outline, running, t) {
      const authored = clampList(todos);
      if (authored.length) {
        return {
          source: 'todos',
          items: authored.map((item) => ({ content: item.content, status: item.status })),
        };
      }
      const turns = clampList(outline);
      const last = turns.length - 1;
      return {
        source: 'turns',
        items: turns.map((turn, index) => ({
          content: turn.prompt && turn.prompt.trim()
            ? turn.prompt
            : t('progress.turnItem', { turn: turn.turn }),
          status: turn.response
            ? 'completed'
            : (running && index === last ? 'in_progress' : 'pending'),
        })),
      };
    }

    /**
     * Advance a written todo list by the work the session actually finished:
     * every turn that ended after the list was written completes its head item.
     * Keeps one open item while the session still runs.
     */
    function advancePlan(items, live, running) {
      if (!items || !items.length) return items;
      if (!live || typeof live.todoTurn !== 'number' || typeof live.lastEndedTurn !== 'number') return items;
      const stale = live.lastEndedTurn - live.todoTurn;
      if (stale <= 0) return items;
      const open = items.filter((item) => item.status !== 'completed').length;
      const cap = running ? Math.max(open - 1, 0) : open;
      let left = Math.min(stale, cap);
      const next = items.map((item) => {
        if (left > 0 && item.status !== 'completed') {
          left -= 1;
          return { content: item.content, status: 'completed' };
        }
        return item;
      });
      if (running && !next.some((item) => item.status === 'in_progress') && next.some((item) => item.status === 'pending')) {
        const index = next.findIndex((item) => item.status === 'pending');
        next[index] = { content: next[index].content, status: 'in_progress' };
      }
      return next;
    }

    /** Shortest readable form of an absolute file path. */
    function shortPath(path) {
      const text = String(path);
      const parts = text.split(/[\\/]/).filter(Boolean);
      if (parts.length <= 2) return parts.join('/');
      return parts.slice(-2).join('/');
    }

    /**
     * Seconds the current step has been running, re-read once a second while
     * the session is live so the panel does not look frozen during a long
     * model call. Returns 0 when nothing is timed.
     */
    function useElapsed(startedAt, running) {
      const [now, setNow] = React.useState(() => Date.now());
      React.useEffect(() => {
        if (!running || !startedAt) return undefined;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
      }, [running, startedAt]);
      if (!running || !startedAt) return 0;
      return Math.max(0, now - startedAt);
    }

    /** Steps executed inside the turn being watched, by diffing the session counter. */
    const stepBaselines = new Map();
    function turnStepCount(sessionId, turn, steps) {
      const key = String(sessionId) + '#' + String(turn);
      if (stepBaselines.size > 400) stepBaselines.clear();
      const base = stepBaselines.get(key);
      if (base === undefined || steps < base) {
        stepBaselines.set(key, steps);
        return 0;
      }
      return steps - base;
    }

    function Card(props) {
      return h('section', { className: 'bs-card' },
        h('div', { className: 'bs-h' },
          h('span', null, props.title),
          props.meta ? h('small', null, props.meta) : null),
        props.children);
    }

    /** 16px gauge glyph used by the header action and the guide row. */
    function GaugeIcon(props) {
      const size = props && props.size ? props.size : 15;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
        focusable: 'false', className: props && props.className,
      },
        h('rect', { x: 1.4, y: 2.4, width: 13.2, height: 11.2, rx: 2.2, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('rect', { x: 3.4, y: 4.6, width: 9.2, height: 1.7, rx: 0.85, fill: 'currentColor', opacity: 0.3 }),
        h('rect', { x: 3.4, y: 4.6, width: 5.2, height: 1.7, rx: 0.85, fill: 'currentColor' }),
        h('circle', { cx: 4.4, cy: 9.1, r: 0.85, fill: 'currentColor' }),
        h('rect', { x: 6.2, y: 8.3, width: 6.4, height: 1.6, rx: 0.8, fill: 'currentColor', opacity: 0.45 }),
        h('circle', { cx: 4.4, cy: 11.8, r: 0.85, fill: 'currentColor', opacity: 0.5 }),
        h('rect', { x: 6.2, y: 11, width: 4.2, height: 1.6, rx: 0.8, fill: 'currentColor', opacity: 0.45 }));
    }

    // --------------------------------------------------------------- panel --

    function BackstageBody(props) {
      const t = props.t;
      const title = props.useProjection('title');
      const modelSelection = props.useProjection('modelSelection');
      const todos = props.useProjection('todos');
      const stats = props.useProjection('sessionStats');
      const usage = props.useProjection('tokenUsage');
      const pressure = props.useProjection('contextPressure');
      const outline = props.useProjection('turnOutline');
      const activity = props.useProjection('backstageActivity');
      const running = props.useSession((snapshot) => snapshot.running);

      const plan = derivePlan(todos, outline, running, t);
      const live = activity && typeof activity === 'object' ? activity : null;
      const list = advancePlan(plan.items, live, running);
      const total = list.length;
      const done = list.filter((item) => item.status === 'completed').length;
      const current = list.find((item) => item.status === 'in_progress');
      const currentIndex = list.findIndex((item) => item.status === 'in_progress');
      const next = list.find((item) => item.status === 'pending');
      const pct = total ? Math.round((done / total) * 100) : 0;
      const files = live && Array.isArray(live.files) ? live.files : [];
      const filesTokens = files.reduce((sum, file) => sum + (typeof file.tokens === 'number' ? file.tokens : 0), 0);
      const tools = live && Array.isArray(live.tools) ? live.tools : [];
      const runningTool = tools.filter((tool) => tool.status === 'running').slice(-1)[0] || null;
      const cleared = total > 0 && done === total && !running;

      const used = usage || {};
      const cacheable = (used.uncachedInputTokens || 0) + (used.cacheReadTokens || 0) + (used.cacheWriteTokens || 0);
      const allTokens = cacheable + (used.outputTokens || 0);
      const hitRate = cacheable ? Math.round(((used.cacheReadTokens || 0) / cacheable) * 100) : 0;

      const ctx = pressure || {};
      const ctxUsed = typeof ctx.projectedTokens === 'number' ? ctx.projectedTokens
        : (typeof ctx.pressureTokens === 'number' ? ctx.pressureTokens : 0);
      const ctxWindow = typeof ctx.contextWindow === 'number' ? ctx.contextWindow : 0;
      const ctxPct = ratioPct(ctxUsed, ctxWindow);

      const events = clampList(outline);
      const shown = events.slice(-8).reverse();

      const model = modelSelection && modelSelection.lastUsed
        ? [modelSelection.lastUsed.model, modelSelection.lastUsed.provider].filter(Boolean).join(' · ')
        : t('label.unknown');
      const sessionShort = typeof props.sessionId === 'string' ? props.sessionId.slice(0, 8) : t('label.unknown');
      const turns = stats && typeof stats.turns === 'number' ? stats.turns : 0;
      const steps = stats && typeof stats.steps === 'number' ? stats.steps : 0;
      const lastTurn = events.length ? events[events.length - 1] : null;
      const turnSteps = running && lastTurn
        ? turnStepCount(props.sessionId, lastTurn.turn, steps)
        : 0;
      const elapsed = useElapsed(live && running ? live.stepStartedAt : 0, running);

      // Long sessions must not render thousands of rows: the plan shows a
      // window around the item running now, the gauge keeps the tail.
      const PLAN_WINDOW = 14;
      const SEGMENT_CAP = 48;
      const anchorIndex = currentIndex >= 0 ? currentIndex : Math.max(0, total - 1);
      const windowStart = Math.max(0, Math.min(
        anchorIndex - Math.floor(PLAN_WINDOW / 2),
        Math.max(0, total - PLAN_WINDOW)));
      const visiblePlan = list.slice(windowStart, windowStart + PLAN_WINDOW);
      const hiddenBefore = windowStart;
      const hiddenAfter = Math.max(0, total - windowStart - visiblePlan.length);
      const segmentItems = total > SEGMENT_CAP ? list.slice(-SEGMENT_CAP) : list;

      const liveStep = live && typeof live.step === 'number' && live.step > 0 ? live.step : 0;
      const opText = !running
        ? (current ? current.content : t('exec.idle'))
        : live && live.phase === 'tool'
          ? (runningTool && runningTool.detail
            ? t('exec.opToolDetail', { tool: runningTool.name, detail: runningTool.detail })
            : liveStep
              ? t('exec.opTool', { tool: live.tool || t('label.unknown'), step: liveStep })
              : t('exec.opToolPlain', { tool: live.tool || t('label.unknown') }))
          : live && live.phase === 'thinking'
            ? (liveStep ? t('exec.opThinking', { step: liveStep }) : t('exec.opThinkingPlain'))
            : (current ? current.content : t('exec.wait'));

      const currentText = opText;
      const nextText = next ? next.content
        : (running ? t('exec.afterTurn') : t('exec.idle'));

      const barClass = 'bs-bar' + (ctxPct >= 90 ? ' full' : ctxPct >= 70 ? ' warn' : '');

      const segments = total
        ? h('div', { className: 'bs-seg', 'aria-hidden': true }, segmentItems.map((item, index) => h('i', {
          key: index,
          className: item.status === 'completed' ? 'done' : item.status === 'in_progress' ? 'now' : '',
        })))
        : null;

      const todoRow = (item, index) => {
        const state = item.status === 'completed' ? 'done'
          : item.status === 'in_progress' ? 'now' : 'next';
        const mark = state === 'done' ? '✓' : state === 'now' ? '◐' : '○';
        const pctText = state === 'done' ? '100%' : state === 'now' ? t('progress.running') : '0%';
        return h('li', { key: index, className: 'bs-todo ' + state },
          h('div', { className: 'bs-todo-row', title: item.content },
            h('span', { className: 'mark', 'aria-hidden': true }, mark),
            h('span', { className: 'bs-todo-text' }, item.content),
            h('span', { className: 'bs-todo-pct' }, pctText)),
          h('div', { className: 'bs-todo-bar ' + state },
            h('i', { style: state === 'done' ? { width: '100%' } : state === 'pending' ? { width: '0%' } : undefined })));
      };

      const todosSection = total
        ? (cleared
          ? h('div', { className: 'bs-cleared' },
            h('div', { className: 'bs-cleared-h' }, t('progress.cleared')),
            h('div', { className: 'bs-cleared-s' }, t('progress.clearedHint', { done, total })))
          : h(React.Fragment, null,
            segments,
            h('div', { className: 'bs-kv' },
              h('span', { className: 'bs-k' }, t('progress.summary', { done, total })),
              h('span', { className: 'bs-v' }, t('progress.remaining', { n: total - done }))),
            h('ul', { className: 'bs-todos' },
              hiddenBefore
                ? h('li', { className: 'bs-hint' }, t('progress.more', { n: hiddenBefore }))
                : null,
              visiblePlan.map((item, offset) => todoRow(item, windowStart + offset)),
              hiddenAfter
                ? h('li', { className: 'bs-hint' }, t('progress.more', { n: hiddenAfter }))
                : null),
            plan.source === 'turns' ? h('div', { className: 'bs-hint' }, t('progress.autoHint')) : null))
        : h('div', { className: 'bs-empty' }, t('progress.empty'));

      const FILE_PREVIEW = 8;
      const TOOL_PREVIEW = 8;

      const fileCells = (file, key) => h(React.Fragment, { key },
        h('div', { className: 'bs-fc bs-fname', title: file.path },
          h('span', { className: 'bs-file-path' }, shortPath(file.path)),
          h('span', { className: 'bs-file-meta' },
            h('span', { className: 'bs-file-act ' + (file.action === 'create' ? 'new' : 'edit') },
              file.action === 'create' ? t('files.create') : t('files.update')),
            h('span', { className: 'bs-file-tok' }, fmtTokens(file.tokens)))),
        h('div', { className: 'bs-fc bs-fwhy', title: file.path }, file.purpose || t('files.noPurpose')));

      const fileTable = () => {
        const rows = files.slice().reverse();
        const head = rows.slice(0, FILE_PREVIEW);
        const rest = rows.slice(FILE_PREVIEW);
        return h('div', { className: 'bs-ftable' },
          h('div', { className: 'bs-fh' }, t('files.col.name')),
          h('div', { className: 'bs-fh' }, t('files.col.purpose')),
          head.map(fileCells),
          rest.length
            ? h('details', { key: 'more', className: 'bs-more' },
              h('summary', null, t('files.more', { n: rest.length })),
              h('div', { className: 'bs-ftable bs-ftable-inner' }, rest.map(fileCells)))
            : null);
      };

      const toolRow = (tool, key) => h('div', {
        key,
        className: 'bs-tool ' + (tool.status === 'running' ? 'running' : tool.status === 'error' ? 'error' : 'done'),
        title: tool.error ? (tool.detail ? tool.detail + '\n' : '') + tool.error : tool.detail,
      },
        h('span', { className: 'bs-tool-dot', 'aria-hidden': true }),
        h('span', { className: 'bs-tool-name' }, tool.name),
        h('span', { className: 'bs-tool-detail' }, tool.detail || ''),
        tool.status === 'error' ? h('span', { className: 'bs-tool-bad' }, t('tools.failed')) : null,
        tool.step ? h('span', { className: 'bs-tool-step' }, t('tools.step', { step: tool.step })) : null);

      const toolList = () => {
        const rows = tools.slice().reverse();
        const head = rows.slice(0, TOOL_PREVIEW);
        const rest = rows.slice(TOOL_PREVIEW);
        return h('div', { className: 'bs-tools' },
          head.map(toolRow),
          rest.length
            ? h('details', { key: 'more', className: 'bs-more' },
              h('summary', null, t('tools.more', { n: rest.length })),
              h('div', { className: 'bs-tools bs-tools-inner' }, rest.map(toolRow)))
            : null);
      };

      return h('div', { className: 'bs-root' },
        h('header', { className: 'bs-head' },
          h('div', { className: 'bs-title' }, (typeof title === 'string' && title.trim()) || t('tab.title')),
          h('div', { className: 'bs-sub' },
            h('span', { className: 'bs-dot' + (running ? ' live' : '') }),
            h('span', null, running ? t('status.running') : t('status.idle')),
            h('span', { className: 'bs-chip' }, model),
            h('span', { className: 'bs-chip mono', title: props.sessionId }, sessionShort),
            h('span', { className: 'bs-chip' }, t('label.turns') + ' ' + turns + ' · ' + t('label.steps') + ' ' + steps))),

        h(Card, {
          title: t('section.progress'),
          meta: total ? (plan.source === 'turns' ? t('progress.auto') : t('progress.plan')) : null,
        }, todosSection),

        h(Card, { title: t('section.exec') },
          h('div', { className: 'bs-step' },
            h('span', { className: 'bs-step-k' }, t('exec.now')),
            h('span', { className: 'bs-step-v' + (running || current ? '' : ' muted') }, currentText),
            current
              ? h('div', { className: 'bs-now' },
                h('div', { className: 'bs-now-row' },
                  h('span', { className: 'bs-now-k' }, plan.source === 'turns'
                    ? t('exec.positionTurns', { index: currentIndex + 1, total })
                    : t('exec.position', { index: currentIndex + 1, total })),
                  h('span', { className: 'bs-now-v' }, t('exec.planDone', { pct }))),
                turnSteps ? h('div', { className: 'bs-now-foot' }, t('exec.turnSteps', { n: turnSteps })) : null)
              : null,
            elapsed ? h('div', { className: 'bs-now-foot' }, t('exec.elapsed', { time: fmtDuration(elapsed) })) : null),
          h('div', { className: 'bs-step' },
            h('span', { className: 'bs-step-k' }, t('exec.next')),
            h('span', { className: 'bs-step-v' + (next ? '' : ' muted') }, nextText))),

        h(Card, {
          title: t('section.files'),
          meta: files.length ? t('files.count', { n: files.length, tokens: fmtTokens(filesTokens) }) : null,
        },
          files.length
            ? fileTable()
            : h('div', { className: 'bs-empty' }, t('files.empty'))),

        h(Card, {
          title: t('section.tools'),
          meta: tools.length ? t('tools.count', { n: tools.length }) : null,
        },
          tools.length
            ? toolList()
            : h('div', { className: 'bs-empty' }, t('tools.empty'))),

        h(Card, {
          title: t('section.tokens'),
          meta: allTokens ? t('token.hit', { pct: hitRate }) : null,
        },
          allTokens
            ? h(React.Fragment, null,
              h('div', { className: 'bs-grid' },
                h('div', { className: 'bs-tile' },
                  h('span', { className: 'bs-tile-k' }, t('token.uncached')),
                  h('span', { className: 'bs-tile-v' }, fmtTokens(used.uncachedInputTokens))),
                h('div', { className: 'bs-tile' },
                  h('span', { className: 'bs-tile-k' }, t('token.cacheRead')),
                  h('span', { className: 'bs-tile-v' }, fmtTokens(used.cacheReadTokens))),
                h('div', { className: 'bs-tile' },
                  h('span', { className: 'bs-tile-k' }, t('token.cacheWrite')),
                  h('span', { className: 'bs-tile-v' }, fmtTokens(used.cacheWriteTokens))),
                h('div', { className: 'bs-tile' },
                  h('span', { className: 'bs-tile-k' }, t('token.output')),
                  h('span', { className: 'bs-tile-v' }, fmtTokens(used.outputTokens))),
                h('div', { className: 'bs-tile total', style: { gridColumn: '1 / -1' } },
                  h('span', { className: 'bs-tile-k' }, t('token.total')),
                  h('span', { className: 'bs-tile-v' }, fmtTokens(allTokens)))))
            : h('div', { className: 'bs-empty' }, t('token.empty')),

          ctxUsed
            ? h('div', { className: 'bs-ctx' },
              h('div', { className: 'bs-ctx-row' },
                h('span', null, t('token.context')),
                h('b', null, ctxWindow
                  ? t('token.contextValue', { used: fmtTokens(ctxUsed), window: fmtTokens(ctxWindow), pct: ctxPct })
                  : fmtTokens(ctxUsed))),
              h('div', { className: barClass }, h('i', { style: { width: (ctxWindow ? ctxPct : 0) + '%' } })))
            : null),

        h(Card, {
          title: t('section.events'),
          meta: events.length ? t('events.count', { shown: shown.length, total: events.length }) : null,
        },
          shown.length
            ? shown.map((event, index) => h('div', { key: index, className: 'bs-ev' },
              h('div', { className: 'bs-ev-h' }, t('events.turn', { turn: event.turn })),
              h('div', { className: 'bs-line p' },
                h('span', { className: 'bs-line-k' }, t('events.prompt')),
                h('span', { className: 'bs-line-v', title: event.prompt }, event.prompt)),
              h('div', { className: 'bs-line' },
                h('span', { className: 'bs-line-k' }, t('events.response')),
                h('span', { className: 'bs-line-v', title: event.response }, event.response))))
            : h('div', { className: 'bs-empty' }, t('events.empty'))));
    }

    // -------------------------------------------------------- header action --

    function BackstageAction(props) {
      const t = props.t;
      const todos = props.useProjection('todos');
      const outline = props.useProjection('turnOutline');
      const activity = props.useProjection('backstageActivity');
      const running = props.useSession((snapshot) => snapshot.running);
      const plan = derivePlan(todos, outline, running, t);
      const list = advancePlan(plan.items, activity, running);
      const done = list.filter((item) => item.status === 'completed').length;
      return h('button', {
        type: 'button',
        className: 'bs-act' + (running ? ' live' : ''),
        title: t('action.open'),
        'aria-label': t('action.open'),
        onClick: () => props.openBackstage(),
      },
        h(GaugeIcon, { size: 15 }),
        list.length ? h('span', { className: 'bs-act-count' }, done + '/' + list.length) : null);
    }

    // ------------------------------------------------------------------ api --

    return {
      inject: ['slots', 'locale', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        ensureStyle();
        const t = ctx.locale.bind(NS);

        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-backstage: dictionaries');

        // The tab type; `guide` puts a launcher row beside the shipped ones.
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: 'backstage-panel',
          kind: TAB_KIND,
          title: () => t('tab.title'),
          guide: [{
            id: 'backstage-guide',
            order: 60,
            title: () => t('tab.guide.title'),
            description: () => t('tab.guide.description'),
            icon: GaugeIcon,
          }],
        }), 'dsh-backstage: tab type');

        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: 'backstage-panel',
          locale: NS,
        }, BackstageBody)), 'dsh-backstage: pane body');

        ctx.effect(() => ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
          name: 'conversation.session.header.actions',
          id: 'backstage-action',
          order: 25,
          locale: NS,
          inject: () => ({ openBackstage: () => ctx.sidebarRight.openTab(TAB_KIND) }),
        }, BackstageAction)), 'dsh-backstage: header action');
      },
    };
  },
});