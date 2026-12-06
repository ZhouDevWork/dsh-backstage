/**
 * Backstage host half: folds the live turn / step / tool events of every
 * session into one client-visible projection, `backstageActivity`, so the
 * panel can say what the agent is doing at this instant.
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
const STATE_VERSION = 1

const EMPTY = Object.freeze({ turn: null, step: 0, phase: 'idle', tool: null })

/**
 * The registry only calls `.parse()` on both schemas; identity is enough for a
 * value this unit produces itself.
 */
const identity = { parse: (value) => value }

/**
 * Pure transition: previous state + one committed session event -> next state.
 * Unrelated events return the same reference so the drive does no work.
 */
function fold(state, event) {
  const data = (event && event.data) || {}
  switch (event && event.type) {
    case 'turn/start':
      return { turn: data.turn ?? null, step: data.step ?? 0, phase: 'thinking', tool: null }
    case 'step/start':
      return {
        turn: data.turn ?? state.turn,
        step: data.step ?? state.step,
        phase: 'thinking',
        tool: null,
      }
    case 'tool/call':
      return {
        turn: data.turn ?? state.turn,
        step: data.step ?? state.step,
        phase: 'tool',
        tool: typeof data.name === 'string' && data.name ? data.name : null,
      }
    case 'tool/result':
      return state.phase === 'idle' ? state : { ...state, phase: 'thinking', tool: null }
    case 'step/end':
      return { ...state, phase: 'thinking', tool: null }
    case 'turn/end':
      return { turn: data.turn ?? state.turn, step: state.step, phase: 'idle', tool: null }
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