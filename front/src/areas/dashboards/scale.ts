/** Round steps that take in everything from the least to the most, and nothing where a chart is kept between bounds of its own. */
export const ticksOf = (
  values: number[],
  about: number,
  least?: number,
  most?: number,
) => {
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const from = least ?? low;
  // Some air above the highest, so that its figure has room.
  const to = Math.max(most ?? high + Math.max(high * 0.1, 1), from + 1e-9);
  const rough = (to - from) / Math.max(about, 1);
  const size = 10 ** Math.floor(Math.log10(rough));
  const step =
    size *
    (rough / size >= 5
      ? 10
      : rough / size >= 2
        ? 5
        : rough / size >= 1
          ? 2
          : 1);
  const [first, last] = [
    least ?? Math.floor(from / step) * step,
    most ?? Math.ceil(to / step) * step,
  ];
  const ticks = [first];
  for (
    let tick = (Math.floor(first / step) + 1) * step;
    tick < last - step / 1e6;
    tick += step
  )
    ticks.push(Number(tick.toFixed(12)));

  return { ticks: [...ticks, last], first, last };
};

/** How wide a text stands in a chart, near enough to leave room for it. */
export const widthOf = (text: string) => text.length * 6.2;

export const shortened = (text: string, width: number) => {
  const room = Math.max(3, Math.floor(width / 6.2));

  return text.length > room ? `${text.slice(0, room - 1)}…` : text;
};
