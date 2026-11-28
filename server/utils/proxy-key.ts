export function matchesApiProxyKey(received: string | null, expected: string): boolean {
  return received !== null && received === expected
}
