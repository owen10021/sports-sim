/**
 * Whether motion should be reduced. The player's in-app choice wins; with no choice (null)
 * the system Reduce Motion setting decides. Pure so it can be tested without a device.
 */
export function resolveReduceMotion(
  system: boolean,
  override: boolean | null,
): boolean {
  return override ?? system;
}
