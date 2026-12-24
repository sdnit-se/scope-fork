// Edge and Opera say Chrome too, and Chrome says Safari, so the order counts.
const BROWSERS: [string, RegExp][] = [
  ['Edge', /Edg(e|A|iOS)?\//],
  ['Opera', /(OPR|Opera)\//],
  ['Samsung Internet', /SamsungBrowser\//],
  ['Firefox', /(Firefox|FxiOS)\//],
  ['Chrome', /(Chrome|CriOS)\//],
  ['Safari', /Safari\//],
];

const SYSTEMS: [string, RegExp][] = [
  ['Android', /Android/],
  ['iOS', /(iPhone|iPad|iPod)/],
  ['Windows', /Windows/],
  ['macOS', /Mac OS X|Macintosh/],
  ['Chrome OS', /CrOS/],
  ['Linux', /Linux/],
];

/** A browser and its system, as people know them, such as `Safari · iOS`. */
export const device = (browser?: string | null) =>
  [BROWSERS, SYSTEMS]
    .map((all) => all.find(([, says]) => says.test(browser ?? ''))?.[0])
    .filter((one) => one !== undefined)
    .join(' · ');
