/** Instant courant (ms). Isolé pour que les composants serveur restent purs. */
export function nowMs() {
  return Date.now();
}
