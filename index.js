/**
 * Backstage host half: the bundle needs a row in the host tree, and this panel
 * reads only client-side session projections, so `apply` registers nothing.
 *
 * Everything visible is contributed by `./client` (right sidebar tab type,
 * its pane body, and a session header action).
 */

/** Host plugin body: intentionally empty. */
export function apply() {}