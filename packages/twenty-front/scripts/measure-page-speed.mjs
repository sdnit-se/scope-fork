const [cdp, origin, runs, ...paths] = process.argv.slice(2);
const search = paths.includes('--search') ? paths.splice(paths.indexOf('--search'), 2)[1] : undefined;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const median = (values) => { const sorted = values.toSorted((a, b) => a - b), middle = sorted.length >> 1; return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2; };

const PROBE = `if (window === top && location.protocol !== 'about:') {
  const page = (window.__pageSpeed = { longTasks: [], firstAt: null, wasHidden: document.hidden });
  document.addEventListener('visibilitychange', () => (page.wasHidden ||= document.hidden));
  new PerformanceObserver((list) => page.longTasks.push(...list.getEntries().map((task) => [task.startTime + task.duration, task.duration])))
    .observe({ type: 'longtask', buffered: true });
  const shows = () => {
    if (!location.pathname.startsWith('/objects/')) return document.querySelector('[data-testid="record-fields-widget"]')?.innerText.trim();
    const rows = [...document.querySelectorAll('[id^="scroll-wrapper-record-table-scroll-"] [data-selectable-id]')];
    return rows.length > 0 && rows.every((row) => /^[0-9a-f-]{36}$/.test(row.dataset.selectableId)) && rows[0].querySelector('[data-testid="editable-cell-display-mode"]');
  };
  const check = () => (shows() ? (page.firstAt = performance.now()) : setTimeout(check, 10));
  check();
}`;

const target = await (await fetch(`${cdp}/json/new?about:blank`, { method: 'PUT' })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
const pending = new Map();
let nextId = 0;
let log;
const resetLog = () => (log = { requests: 0, bytes: 0, inFlight: new Set(), movedAt: Date.now(), operations: {} });
socket.addEventListener('message', ({ data }) => {
  const { id, result, error, method, params } = JSON.parse(data);
  if (id) return error ? pending.get(id).reject(new Error(error.message)) : pending.get(id).resolve(result);
  if (method === 'Network.requestWillBeSent') {
    log.requests += 1;
    log.inFlight.add(params.requestId);
    log.movedAt = Date.now();
    log.start ??= params.timestamp;
    const name = params.request.postData?.match(/"operationName":"(\w+)"/)?.[1];
    if (name) log.operations[name] = (log.operations[name] ?? 0) + 1;
  } else if (method === 'Network.responseReceived' && params.response.mimeType === 'text/event-stream') {
    log.inFlight.delete(params.requestId);
  } else if (['Network.loadingFinished', 'Network.loadingFailed'].includes(method) && log.inFlight.delete(params.requestId)) {
    log.bytes += params.encodedDataLength ?? 0;
    log.movedAt = Date.now();
    log.end = params.timestamp;
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    pending.set(++nextId, { resolve, reject });
    socket.send(JSON.stringify({ id: nextId, method, params }));
  });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

const waitForQuiet = async (needsFirst) => {
  for (const startedAt = Date.now(); Date.now() - startedAt < 30000; ) {
    await sleep(100);
    const page = await evaluate(`(({ __pageSpeed: page }) => ({ firstAt: page?.firstAt, idle: page ? performance.now() - Math.max(0, ...page.longTasks.map(([end]) => end)) : 0 }))(window)`);
    if ((!needsFirst || page.firstAt) && log.inFlight.size === 0 && Date.now() - log.movedAt >= 1000 && page.idle >= 1000) return true;
  }
  return false;
};

// A background tab skips rendering and throttles timers, so a load that was hidden at any point is redone.
const load = async (url, retries = 3) => {
  await send('Page.navigate', { url: 'about:blank' });
  await sleep(300);
  resetLog();
  await send('Page.navigate', { url });
  const settled = await waitForQuiet(true);
  const page = await evaluate('window.__pageSpeed');
  if (page.wasHidden) {
    if (!retries) throw new Error('the measuring tab stayed in the background; bring it to the front and run again');
    console.log('  (the tab was in the background; loading again)');
    return load(url, retries - 1);
  }
  return {
    firstMs: page.firstAt,
    quietMs: settled ? Math.max(page.firstAt, (log.end - log.start) * 1000 || 0, ...page.longTasks.map(([end]) => end)) : NaN,
    requests: log.requests,
    kilobytes: log.bytes / 1024,
    longTaskMs: page.longTasks.reduce((total, [, duration]) => total + duration, 0),
    operations: log.operations,
  };
};

const line = (label, run) =>
  `  ${label.padEnd(7)} first ${run.firstMs.toFixed(0).padStart(5)} ms  quiet ${run.quietMs.toFixed(0).padStart(5)} ms  ${run.requests} requests  ` +
  `${run.kilobytes.toFixed(0)} KB  long tasks ${run.longTaskMs.toFixed(0)} ms  ` +
  Object.entries(run.operations ?? {}).filter(([, count]) => count > 1).map(([name, count]) => `${name}×${count}`).join(' ');

try {
  for (const domain of ['Page', 'Network', 'Runtime']) await send(`${domain}.enable`);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
  for (const path of paths) {
    const url = new URL(path, origin).href;
    console.log(url);
    await load(url);
    const results = [];
    for (let run = 1; run <= Number(runs); run += 1) {
      results.push(await load(url));
      console.log(line(`run ${run}`, results.at(-1)));
    }
    console.log(line('median', Object.fromEntries(['firstMs', 'quietMs', 'requests', 'kilobytes', 'longTaskMs'].map((key) => [key, median(results.map((result) => result[key]))]))));
    if (search && path.startsWith('/objects/')) {
      await evaluate(`document.querySelector('input[placeholder="Search"], input[placeholder="Sök"]').focus()`);
      resetLog();
      for (const character of search) await send('Input.insertText', { text: character }).then(() => sleep(120));
      await waitForQuiet(false);
      console.log(`  search "${search}": ${JSON.stringify(log.operations)}`);
    }
  }
} finally {
  socket.close();
  await fetch(`${cdp}/json/close/${target.id}`);
}
