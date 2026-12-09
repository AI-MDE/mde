/**
 * Resolves a component's own addresses to the file behind them: `entity:Order` to the Order
 * entity's spec. The core asks each resolver in turn; one that doesn't know the address returns null.
 */
export interface PathResolver {
  /** The absolute path of the file `address` names, or null when this resolver doesn't know it. */
  resolve(address: string): string | null;
}
