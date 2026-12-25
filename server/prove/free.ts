/** A port that nobody else on this machine is using, below those that the system hands out by itself: one of those can be somebody's line
 * before the server has started. Trials that run side by side take theirs from a stretch each, or one could take it between another's look
 * and its server's start, and be asked in the place of that server. */
export function free(from = 20_000, among = 12_000) {
  for (;;) {
    const port = from + Math.floor(Math.random() * among)
    try { Bun.listen({ hostname: "127.0.0.1", port, socket: { data() {} } }).stop(true); return port } catch {}
  }
}
