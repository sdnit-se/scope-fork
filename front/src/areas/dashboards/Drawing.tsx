import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { area, curveMonotoneX, line, pie, arc } from 'd3-shape';
import { type MouseEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { MAIN_COLOR_NAMES, themeCssVariables } from 'twenty-ui/theme';

import { type Figures, type Point } from '~/areas/dashboards/figures';
import { type Chart } from '~/areas/dashboards/layout';
import { shortened, ticksOf, widthOf } from '~/areas/dashboards/scale';

const StyledChart = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  width: 100%;
`;

const StyledPicture = styled.div`
  flex: 1;
  min-height: 0;
  position: relative;

  svg {
    display: block;
    inset: 0;
    overflow: visible;
    position: absolute;
  }

  text {
    fill: ${themeCssVariables.font.color.secondary};
    font-size: 11px;
  }

  [data-axis] {
    fill: ${themeCssVariables.font.color.primary};
    font-size: ${themeCssVariables.font.size.sm};
    font-weight: ${themeCssVariables.font.weight.medium};
  }

  [data-figure] {
    fill: ${themeCssVariables.font.color.light};
    font-weight: ${themeCssVariables.font.weight.medium};
    pointer-events: none;
  }

  [role='button'] {
    cursor: pointer;
    outline-offset: -2px;
  }
`;

const StyledLegend = styled.div`
  display: flex;
  flex-shrink: 0;
  gap: ${themeCssVariables.spacing[4]};
  overflow-x: auto;
  padding: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[1]} 0;
  scrollbar-width: none;

  button {
    align-items: center;
    background: none;
    border: none;
    color: ${themeCssVariables.font.color.light};
    cursor: pointer;
    display: flex;
    flex-shrink: 0;
    font-family: inherit;
    font-size: ${themeCssVariables.font.size.sm};
    font-weight: ${themeCssVariables.font.weight.medium};
    gap: ${themeCssVariables.spacing[2]};
    padding: 0;
  }

  button[aria-pressed='false'] {
    opacity: 0.4;
    text-decoration: line-through;
  }
`;

const StyledDot = styled.span`
  border-radius: ${themeCssVariables.border.radius.xs};
  flex-shrink: 0;
  height: 8px;
  width: 8px;
`;

const StyledTip = styled.div`
  background: ${themeCssVariables.background.primary};
  border: 1px solid ${themeCssVariables.border.color.light};
  border-radius: ${themeCssVariables.border.radius.md};
  box-shadow: ${themeCssVariables.boxShadow.strong};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  font-size: ${themeCssVariables.font.size.xs};
  gap: ${themeCssVariables.spacing[2]};
  max-width: 280px;
  min-width: 160px;
  padding: ${themeCssVariables.spacing[3]};
  pointer-events: none;
  position: absolute;
  z-index: 10;

  b {
    font-weight: ${themeCssVariables.font.weight.medium};
  }

  div {
    align-items: center;
    color: ${themeCssVariables.font.color.tertiary};
    display: flex;
    gap: ${themeCssVariables.spacing[2]};
  }

  div > :last-child {
    font-weight: ${themeCssVariables.font.weight.medium};
    margin-left: auto;
    padding-left: ${themeCssVariables.spacing[2]};
    white-space: nowrap;
  }
`;

const StyledEmpty = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.light};
  display: flex;
  height: 100%;
  justify-content: center;
`;

/** The colours in their turn. */
export const COLORS = [
  'blue',
  'purple',
  'turquoise',
  'orange',
  'pink',
  'yellow',
  'red',
  'green',
  'sky',
  'gray',
  ...MAIN_COLOR_NAMES,
].filter((name, at, all) => all.indexOf(name) === at);

/** A colour by its name. Of one that was picked for a whole chart, the others of its kind are lighter and darker. */
const paint = (name: string, shade = 8) => `var(--t-color-${name}${shade})`;

const colored = (
  names: { label: string; color?: string }[],
  picked: string | undefined,
) => {
  const ranked = names.map(({ label }) => label).sort();

  return names.map(({ label, color }) => {
    const rank = ranked.indexOf(label);
    if (picked) return paint(picked, names.length === 1 ? 8 : 11 - (rank % 8));

    return paint(color ?? COLORS[rank % COLORS.length]);
  });
};

/** The size of what stands around the chart, whenever it changes. */
const useSize = () => {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return undefined;
    const watcher = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight }),
    );
    watcher.observe(element);

    return () => watcher.disconnect();
  }, []);

  return { box, ...size };
};

type DrawingProps = {
  chart: Chart;
  figures: Figures;
  /** What the axes are about. */
  names: { key: string; figure: string };
  /** A figure as it stands in the chart, and in full. */
  short: (value: number) => string;
  full: (value: number) => string;
  onPress?: (point: Point) => void;
  /** What is said below it. */
  children?: ReactNode;
};

type Shown = Omit<DrawingProps, 'figures' | 'children'> &
  Figures & {
    colors: string[];
    width: number;
    height: number;
    lit?: number;
    hover: (point: number, event: MouseEvent) => void;
  };

/** What stands under the pointer or is pressed, for each point the whole of its strip. */
const Strips = ({
  points,
  onPress,
  hover,
  at,
}: Pick<Shown, 'points' | 'onPress' | 'hover'> & {
  at: (point: number) => {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}) =>
  points.map((point, nr) => (
    <rect
      // Two members may have the same name.
      key={nr}
      {...at(nr)}
      fill="transparent"
      aria-label={point.label}
      {...(onPress && {
        role: 'button',
        tabIndex: 0,
        onClick: () => onPress(point),
        onKeyDown: ({ key }) => key === 'Enter' && onPress(point),
      })}
      onMouseMove={(event) => hover(nr, event)}
    />
  ));

/** Bars and lines, with their axes. */
const Axes = (shown: Shown) => {
  const { chart, points, series, colors, names, short, width, height, lit } =
    shown;
  const { lying = false, stacked = false, values = false } = chart;
  const isLine = chart.looks === 'lines';
  const isLying = lying && !isLine;
  const sums = points.map(({ values: all }) => [
    all.filter((one) => one > 0).reduce((sum, one) => sum + one, 0),
    all.filter((one) => one < 0).reduce((sum, one) => sum + one, 0),
  ]);
  const reached = stacked ? sums.flat() : points.flatMap((one) => one.values);
  const [named, valued] = [
    chart.axes === 'both' || chart.axes === (isLying ? 'y' : 'x'),
    chart.axes === 'both' || chart.axes === (isLying ? 'x' : 'y'),
  ];

  const { ticks, first, last } = ticksOf(
    reached,
    Math.min(6, Math.max(2, Math.floor((isLying ? width : height) / 60))),
    chart.least,
    chart.most,
  );
  const labels = points.map(({ label }) => label);
  const longest = Math.max(0, ...labels.map(widthOf));
  const wide = Math.max(...ticks.map((tick) => widthOf(short(tick))));
  const left =
    (isLying ? Math.min(longest, width * 0.35) : wide) +
    10 +
    ((isLying ? named : valued) ? 20 : 0);
  const right = isLying && values ? wide + 12 : 12;
  const inner = Math.max(1, width - left - right);
  const step = (isLying ? 1 : inner) / Math.max(points.length, 1);
  const turned = !isLying && longest + 8 > step;
  const under =
    (turned ? Math.min(longest, 90) * 0.72 + 16 : 20) +
    ((isLying ? valued : named) ? 20 : 0);
  const top = values && !isLying ? 18 : 8;
  const tall = Math.max(1, height - top - under);
  const across = isLying ? tall : inner;
  const along = isLying ? inner : tall;
  // The strip of a point, and where a figure stands.
  const strip = across / Math.max(points.length, 1);
  const reach = (value: number) =>
    ((Math.min(last, Math.max(first, value)) - first) / (last - first)) * along;
  const middle = (nr: number) =>
    isLine && points.length > 1
      ? (nr * across) / (points.length - 1)
      : (nr + 0.5) * strip;
  const zero = reach(0);
  // Every label that there is room for.
  const every = Math.max(1, Math.ceil(20 / strip));

  const place = (from: number, to: number, start: number, thick: number) => {
    const [low, high] = [Math.min(from, to), Math.max(from, to)];

    return isLying
      ? { x: low, y: start, width: high - low, height: thick }
      : { x: start, y: tall - high, width: thick, height: high - low };
  };

  const thick = Math.min(
    32,
    Math.max(2, (strip * 0.9) / (stacked ? 1 : series.length) - 4),
  );
  const bars = isLine
    ? []
    : points.flatMap((point, nr) => {
        const offset = [0, 0];
        const all = thick * series.length + 4 * (series.length - 1);
        const last = [1, -1].map((sign) =>
          point.values.findLastIndex((value) => value * sign > 0),
        );

        // The first of what is stacked stands on top.
        return (
          stacked && !isLying
            ? [...series.keys()].reverse()
            : [...series.keys()]
        ).map((of) => {
          const value = point.values[of];
          const side = value < 0 ? 1 : 0;
          const from = stacked ? offset[side] : 0;
          offset[side] += value;
          const ends = stacked
            ? of ===
              (isLying
                ? last[side]
                : point.values.findIndex((one) => (side ? one < 0 : one > 0)))
            : true;
          const start = stacked
            ? middle(nr) - thick / 2
            : middle(nr) - all / 2 + of * (thick + 4);
          const box = place(reach(from), reach(from + value), start, thick);
          const radius = ends ? Math.min(4, box.width / 2, box.height / 2) : 0;

          return { of, nr, value, box, radius, side };
        });
      });
  /** A bar whose free end is round. */
  const path = ({ box, radius: r, side }: (typeof bars)[number]) => {
    const { x, y, width: w, height: h } = box;
    if (isLying)
      return side
        ? `M${x + w},${y}h${r - w}q${-r},0 ${-r},${r}v${h - 2 * r}q0,${r} ${r},${r}h${w - r}z`
        : `M${x},${y}h${w - r}q${r},0 ${r},${r}v${h - 2 * r}q0,${r} ${-r},${r}h${r - w}z`;

    return side
      ? `M${x},${y}v${h - r}q0,${r} ${r},${r}h${w - 2 * r}q${r},0 ${r},${-r}v${r - h}z`
      : `M${x},${y + h}v${r - h}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`;
  };

  const heights = series.map((_, of) =>
    points.map(({ values: all }) => {
      const base = stacked
        ? all.slice(of + 1).reduce((sum, one) => sum + one, 0)
        : 0;

      return [reach(base), reach(base + all[of])];
    }),
  );
  const figure = (nr: number, value: number, to: number, start: number) => (
    <text
      key={`${nr}-${start}`}
      data-figure
      {...(isLying
        ? { x: reach(to) + 6, y: start, dominantBaseline: 'central' }
        : {
            x: start,
            y: tall - reach(to) + (value < 0 ? 14 : -6),
            textAnchor: 'middle',
          })}
    >
      {short(value)}
    </text>
  );

  return (
    <svg width={width} height={height} role="img" aria-label={names.figure}>
      <g transform={`translate(${left}, ${top})`}>
        {ticks.map((tick) => {
          const at = reach(tick);

          return (
            <g key={tick}>
              <line
                {...(isLying
                  ? { x1: at, x2: at, y1: 0, y2: tall }
                  : { x1: 0, x2: inner, y1: tall - at, y2: tall - at })}
                stroke={themeCssVariables.border.color.light}
                strokeDasharray={tick === 0 ? undefined : '4 4'}
              />
              <text
                {...(isLying
                  ? { x: at, y: tall + 16, textAnchor: 'middle' }
                  : {
                      x: -6,
                      y: tall - at,
                      textAnchor: 'end',
                      dominantBaseline: 'central',
                    })}
              >
                {short(tick)}
              </text>
            </g>
          );
        })}
        {lit !== undefined &&
          (isLine ? (
            <line
              x1={middle(lit)}
              x2={middle(lit)}
              y1={0}
              y2={tall}
              stroke={themeCssVariables.font.color.light}
              strokeDasharray="4 4"
              opacity={0.5}
            />
          ) : (
            <rect
              {...(isLying
                ? { x: 0, y: lit * strip, width: inner, height: strip }
                : { x: lit * strip, y: 0, width: strip, height: tall })}
              fill={themeCssVariables.background.transparent.light}
            />
          ))}
        {labels.map(
          (label, nr) =>
            nr % every === 0 && (
              <text
                key={nr}
                {...(isLying
                  ? {
                      x: -6,
                      y: middle(nr),
                      textAnchor: 'end',
                      dominantBaseline: 'central',
                    }
                  : turned
                    ? {
                        transform: `translate(${middle(nr)}, ${tall + 12}) rotate(-45)`,
                        textAnchor: 'end',
                      }
                    : { x: middle(nr), y: tall + 16, textAnchor: 'middle' })}
              >
                {shortened(label, isLying ? width * 0.35 : 90)}
              </text>
            ),
        )}
        {bars.map(
          (bar) =>
            bar.value !== 0 && (
              <path
                key={`${bar.nr}-${bar.of}`}
                d={path(bar)}
                fill={colors[bar.of]}
              />
            ),
        )}
        {isLine &&
          series.map(({ id }, of) => {
            const at = (_: number[], nr: number) => middle(nr);
            const through = heights[of] as [number, number][];

            return (
              <g key={id}>
                <path
                  d={
                    area<[number, number]>()
                      .x(at)
                      .y0(([base]) => tall - base)
                      .y1(([, to]) => tall - to)
                      .curve(curveMonotoneX)(through) ?? ''
                  }
                  fill={colors[of]}
                  opacity={0.12}
                />
                <path
                  d={
                    line<[number, number]>()
                      .x(at)
                      .y(([, to]) => tall - to)
                      .curve(curveMonotoneX)(through) ?? ''
                  }
                  fill="none"
                  stroke={colors[of]}
                />
                {(points.length === 1
                  ? [0]
                  : lit === undefined
                    ? []
                    : [lit]
                ).map((nr) => (
                  <circle
                    key={nr}
                    cx={middle(nr)}
                    cy={tall - through[nr][1]}
                    r={3}
                    fill={colors[of]}
                  />
                ))}
              </g>
            );
          })}
        {values &&
          (stacked
            ? points.map(({ values: all }, nr) =>
                figure(
                  nr,
                  all.reduce((sum, one) => sum + one, 0),
                  sums[nr][0],
                  middle(nr),
                ),
              )
            : isLine
              ? points.flatMap(({ values: all }, nr) =>
                  all.map((value) => figure(nr, value, value, middle(nr))),
                )
              : bars.map(
                  ({ nr, value, box }) =>
                    (value !== 0 || !chart.skip_empty) &&
                    figure(
                      nr,
                      value,
                      Math.max(value, 0),
                      isLying ? box.y + thick / 2 : box.x + thick / 2,
                    ),
                ))}
        {!isLine && first < 0 && (
          <line
            {...(isLying
              ? { x1: zero, x2: zero, y1: 0, y2: tall }
              : { x1: 0, x2: inner, y1: tall - zero, y2: tall - zero })}
            stroke={themeCssVariables.border.color.medium}
          />
        )}
        {(isLying ? valued : named) && (
          <text
            data-axis
            x={inner / 2}
            y={tall + under - 4}
            textAnchor="middle"
          >
            {isLying ? names.figure : names.key}
          </text>
        )}
        {(isLying ? named : valued) && (
          <text
            data-axis
            transform={`translate(${10 - left}, ${tall / 2}) rotate(-90)`}
            textAnchor="middle"
          >
            {isLying ? names.key : names.figure}
          </text>
        )}
        <Strips
          {...shown}
          at={(nr) => {
            const start = isLine ? middle(nr) - strip / 2 : nr * strip;

            return isLying
              ? { x: -left, y: start, width: width, height: strip }
              : { x: start, y: 0, width: strip, height: tall + under };
          }}
        />
      </g>
    </svg>
  );
};

/** A pie with a hole, a slice for each point. */
const Pie = (shown: Shown) => {
  const { chart, points, colors, short, width, height, names, onPress, hover } =
    shown;
  const outer = Math.max(
    1,
    Math.min(
      width - (chart.values ? 160 : 0),
      height - (chart.values ? 60 : 0),
    ) / 2,
  );
  const slices = pie<Point>()
    .value(({ values: [value = 0] }) => Math.max(value, 0))
    .sort(null)
    .padAngle(points.length > 1 ? 0.007 : 0)(points);
  const slice = arc<(typeof slices)[number]>()
    .innerRadius(outer * 0.8)
    .outerRadius(outer);
  const beside = arc<(typeof slices)[number]>()
    .innerRadius(outer + 12)
    .outerRadius(outer + 12);

  return (
    <svg width={width} height={height} role="img" aria-label={names.figure}>
      <g transform={`translate(${width / 2}, ${height / 2})`}>
        {slices.map((one, nr) => {
          const [x, y] = beside.centroid(one);

          return (
            <g key={nr}>
              <path
                d={slice(one) ?? ''}
                fill={colors[nr]}
                aria-label={one.data.label}
                {...(onPress && {
                  role: 'button',
                  tabIndex: 0,
                  onClick: () => onPress(one.data),
                  onKeyDown: ({ key }) => key === 'Enter' && onPress(one.data),
                })}
                onMouseMove={(event) => hover(nr, event)}
              />
              {chart.values && one.value > 0 && (
                <text
                  data-figure
                  x={x}
                  y={y}
                  textAnchor={x < 0 ? 'end' : 'start'}
                  dominantBaseline="central"
                >
                  {short(one.value)}
                </text>
              )}
            </g>
          );
        })}
        {chart.whole && (
          <text
            data-axis
            textAnchor="middle"
            dominantBaseline="central"
            style={{ fontSize: Math.max(12, outer / 4), fontWeight: 600 }}
          >
            {short(points.reduce((sum, one) => sum + (one.values[0] ?? 0), 0))}
          </text>
        )}
      </g>
    </svg>
  );
};

/** Bars, lines or a pie, with what each is called and what stands under the pointer. */
export const Drawing = ({ children, ...props }: DrawingProps) => {
  const { chart, figures, full, onPress } = props;
  const { box, width, height } = useSize();
  const [hidden, setHidden] = useState<string[]>([]);
  const [under, setUnder] = useState<{ nr: number; x: number; y: number }>();
  const isPie = chart.looks === 'pie';

  // In a pie each slice has a colour of its own, and elsewhere each series.
  const parts = isPie
    ? figures.points.map(({ label }, nr) => ({ id: String(nr), label }))
    : figures.series;
  const colors = colored(parts, chart.color);
  const seen = parts
    .map(({ id }, nr) => ({ id, nr }))
    .filter(({ id }) => !hidden.includes(id));

  const isEmpty = figures.points.every(({ values }) =>
    values.every((value) => value === 0),
  );

  const shown: Shown = {
    ...props,
    width,
    height,
    lit: under?.nr,
    leftOut: figures.leftOut,
    colors: seen.map(({ nr }) => colors[nr]),
    points: isPie
      ? seen.map(({ nr }) => figures.points[nr])
      : figures.points.map((point) => ({
          ...point,
          values: seen.map(({ nr }) => point.values[nr]),
        })),
    series: isPie ? figures.series : seen.map(({ nr }) => figures.series[nr]),
    hover: (nr, { clientX, clientY }) => {
      const at = box.current?.getBoundingClientRect();
      if (at) setUnder({ nr, x: clientX - at.left, y: clientY - at.top });
    },
  };
  const tip = under && shown.points[under.nr];
  const several = !isPie && shown.series.length > 1;

  return (
    <StyledChart>
      <StyledPicture ref={box} onMouseLeave={() => setUnder(undefined)}>
        {isEmpty && <StyledEmpty>{t`No data`}</StyledEmpty>}
        {!isEmpty &&
          width > 0 &&
          height > 0 &&
          (isPie ? <Pie {...shown} /> : <Axes {...shown} />)}
        {tip && !isEmpty && (
          <StyledTip
            style={{
              ...(under.x > width / 2
                ? { right: width - under.x + 12 }
                : { left: under.x + 12 }),
              ...(under.y > height / 2
                ? { bottom: height - under.y + 12 }
                : { top: under.y + 12 }),
            }}
          >
            <b>{tip.label}</b>
            {tip.values.map(
              (value, nr) =>
                (value !== 0 || !several) && (
                  <div key={nr}>
                    <StyledDot
                      style={{
                        background: shown.colors[isPie ? under.nr : nr],
                      }}
                    />
                    <span>{shown.series[nr]?.label || props.names.figure}</span>
                    <span>{full(value)}</span>
                  </div>
                ),
            )}
            {onPress && <span>{t`Click to see data`}</span>}
          </StyledTip>
        )}
      </StyledPicture>
      {!isEmpty && !chart.no_legend && parts.length > 1 && (
        <StyledLegend>
          {parts.map(({ id, label }, nr) => (
            <button
              key={id}
              type="button"
              aria-pressed={!hidden.includes(id)}
              onClick={() =>
                setHidden((was) =>
                  was.includes(id)
                    ? was.filter((one) => one !== id)
                    : was.length + 1 < parts.length
                      ? [...was, id]
                      : was,
                )
              }
            >
              <StyledDot style={{ background: colors[nr] }} />
              {label}
            </button>
          ))}
        </StyledLegend>
      )}
      {children}
    </StyledChart>
  );
};
