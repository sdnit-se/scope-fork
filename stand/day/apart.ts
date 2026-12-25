// Has a program that drives a browser begin again where nobody else's network disturbs it. Only Chromium is disturbed, and the others stand in a
// container.

/** Chromium drops what it is loading whenever a network comes or goes, as with each container that somebody starts. So where there is `pasta`
 * the program gets a network of its own, with only the ports in it that `among` names. It gives the code that the program ended with. */
export async function apart(among: string, env: Record<string, string>) {
  // An address of the sixth version is confirmed a second and a half after the network has begun, which Chromium takes for a new network.
  const QUIETLY = 'sysctl -qw net.ipv6.conf.all.disable_ipv6=1; exec "$@"'
  const ports = [...new Set([...`${among} ${process.env.SCOPE_ADDRESS} ${process.env.CONTROL} ${process.env.OUTSIDE}`.matchAll(/(?:localhost|127\.0\.0\.1):(\d+)/g)].map((one) => one[1]))]
  const child = Bun.spawn([...(Bun.which("pasta") && !process.argv.some((one) => /^--browser=(firefox|webkit)/.test(one)) ? ["pasta", "--config-net", "--quiet", "-4", "-T", ports.join(","), "--", "bash", "-c", QUIETLY, "_"] : []), process.execPath, ...process.argv.slice(1)], { env: { ...process.env, ...env }, stdio: ["ignore", "inherit", "inherit"] })
  await child.exited
  return child.exitCode ?? 1
}
