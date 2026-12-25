/** The parts of the Workers runtime module this app uses. */
declare module 'cloudflare:workers' {
  export const env: unknown
  export function waitUntil(task: Promise<unknown>): void
}
