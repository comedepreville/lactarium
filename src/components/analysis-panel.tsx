"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  dailySeries,
  defaultRangePreset,
  gapVolumeDays,
  niceAxisMax,
  resolveAnalysisRange,
  type AnalysisMetric,
  type AnalysisRangePreset,
  type DailyPoint,
  type GapVolumeDay,
  type GapVolumePoint,
} from "@/lib/analysis";
import { formatGap } from "@/lib/time";
import type { Tirage } from "@/lib/types";

const METRIC_LABELS: Record<AnalysisMetric, string> = {
  volume: "Volume tiré par jour",
  count: "Nombre de tirages par jour",
  both: "Les deux",
};

const RANGE_LABELS: Record<AnalysisRangePreset, string> = {
  all: "Depuis le départ",
  "30": "30 derniers jours",
  "14": "14 derniers jours",
  custom: "Personnalisée",
};

const selectTriggerClass =
  "h-12 w-full rounded-full border-[var(--line)] bg-[var(--surface)] px-4 text-[var(--ink)]";

export function AnalysisPanel({
  tirages,
  todayKey,
}: {
  tirages: Tirage[];
  todayKey: string;
}) {
  const initialPreset = defaultRangePreset(tirages, todayKey);
  const initialRange = resolveAnalysisRange({
    tirages,
    todayKey,
    preset: initialPreset,
  });

  const [metric, setMetric] = useState<AnalysisMetric>("volume");
  const [preset, setPreset] = useState<AnalysisRangePreset>(initialPreset);
  const [customFrom, setCustomFrom] = useState(initialRange.fromKey);
  const [customTo, setCustomTo] = useState(initialRange.toKey);

  const range = useMemo(
    () =>
      resolveAnalysisRange({
        tirages,
        todayKey,
        preset,
        customFrom,
        customTo,
      }),
    [tirages, todayKey, preset, customFrom, customTo],
  );

  const series = useMemo(
    () => dailySeries(tirages, range.fromKey, range.toKey),
    [tirages, range.fromKey, range.toKey],
  );
  const gapDays = useMemo(
    () => gapVolumeDays(tirages, range.fromKey, range.toKey),
    [tirages, range.fromKey, range.toKey],
  );

  const firstKey = tirages.length
    ? resolveAnalysisRange({ tirages, todayKey, preset: "all" }).fromKey
    : todayKey;

  if (tirages.length === 0) {
    return (
      <p className="surface-card rounded-[1.75rem] px-5 py-8 text-center text-sm text-[var(--ink-muted)]">
        Les graphiques apparaîtront dès le premier tirage enregistré.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <section className="surface-card animate-rise space-y-4 rounded-[1.75rem] px-4 py-5 sm:px-5">
        <div className="space-y-1 px-1">
          <h2 className="font-display text-2xl tracking-tight text-[var(--rose-deep)]">
            Par jour
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
            Volume et rythme des tirages sur la période choisie.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="px-1 text-xs font-medium text-[var(--ink-muted)]">
              Donnée affichée
            </span>
            <Select
              value={metric}
              items={METRIC_LABELS}
              onValueChange={(value) => {
                if (value) setMetric(value);
              }}
            >
              <SelectTrigger className={selectTriggerClass} aria-label="Donnée affichée">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                {(Object.keys(METRIC_LABELS) as AnalysisMetric[]).map((key) => (
                  <SelectItem key={key} value={key} className="min-h-11 py-2.5 text-base">
                    {METRIC_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <label className="space-y-1.5">
            <span className="px-1 text-xs font-medium text-[var(--ink-muted)]">
              Période
            </span>
            <Select
              value={preset}
              items={RANGE_LABELS}
              onValueChange={(value) => {
                if (!value) return;
                setPreset(value);
                if (value === "custom") {
                  setCustomFrom(range.fromKey);
                  setCustomTo(range.toKey);
                }
              }}
            >
              <SelectTrigger className={selectTriggerClass} aria-label="Période">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                {(Object.keys(RANGE_LABELS) as AnalysisRangePreset[]).map(
                  (key) => (
                    <SelectItem key={key} value={key} className="min-h-11 py-2.5 text-base">
                      {RANGE_LABELS[key]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </label>
        </div>

        {preset === "custom" ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="px-1 text-xs font-medium text-[var(--ink-muted)]">
                Du
              </span>
              <input
                type="date"
                value={customFrom}
                min={firstKey}
                max={todayKey}
                onChange={(event) => setCustomFrom(event.target.value)}
                className="pill-field"
              />
            </label>
            <label className="space-y-1.5">
              <span className="px-1 text-xs font-medium text-[var(--ink-muted)]">
                Au
              </span>
              <input
                type="date"
                value={customTo}
                min={firstKey}
                max={todayKey}
                onChange={(event) => setCustomTo(event.target.value)}
                className="pill-field"
              />
            </label>
          </div>
        ) : null}

        <DailyHistogram
          series={series}
          metric={metric}
          rangeKey={`${preset}:${range.fromKey}:${range.toKey}`}
        />
      </section>

      <GapVolumeChart days={gapDays} />
    </div>
  );
}

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setWidth(Math.max(240, node.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

function DailyHistogram({
  series,
  metric,
  rangeKey,
}: {
  series: DailyPoint[];
  metric: AnalysisMetric;
  rangeKey: string;
}) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const showVolume = metric === "volume" || metric === "both";
  const showCount = metric === "count" || metric === "both";
  const dual = metric === "both";

  const volumeMax = niceAxisMax(
    Math.max(0, ...series.map((point) => point.volumeMl)),
  );
  const rawCountMax = niceAxisMax(
    Math.max(0, ...series.map((point) => point.count)),
    true,
  );
  const countMax = rawCountMax % 2 === 0 ? rawCountMax : rawCountMax + 1;

  const padLeft = 36;
  const padRight = dual ? 28 : 8;
  const padTop = 12;
  const padBottom = 28;
  const height = 220;
  const innerMin = Math.max(width, series.length * 16 + padLeft + padRight);
  const chartWidth = innerMin;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const slot = series.length > 0 ? plotWidth / series.length : plotWidth;
  const barWidth = Math.max(3, Math.min(18, slot * 0.62));

  const seriesStamp = `${metric}:${rangeKey}`;
  const [seenStamp, setSeenStamp] = useState(seriesStamp);
  if (seenStamp !== seriesStamp) {
    setSeenStamp(seriesStamp);
    setActiveKey(null);
  }

  const active = series.find((point) => point.dateKey === activeKey) ?? null;

  const countPoints = series
    .map((point, index) => {
      const x = padLeft + slot * index + slot / 2;
      const y =
        padTop + plotHeight - (point.count / Math.max(countMax, 1)) * plotHeight;
      return `${x},${y}`;
    })
    .join(" ");

  const volumeTicks = [0, 0.5, 1].map((ratio) => Math.round(volumeMax * ratio));
  const countTicks = [0, 0.5, 1].map((ratio) =>
    Math.round(countMax * ratio),
  );
  const labelIndexes = visibleLabelIndexes(series.length, slot);

  return (
    <div className="space-y-2">
      <div ref={ref} className="overflow-x-auto">
        <svg
          width={chartWidth}
          height={height}
          role="img"
          aria-label={
            metric === "both"
              ? "Histogramme du volume par jour, avec le nombre de tirages en courbe"
              : metric === "count"
                ? "Histogramme du nombre de tirages par jour"
                : "Histogramme du volume tiré par jour"
          }
          className="block max-w-none"
        >
          {(showVolume ? volumeTicks : countTicks).map((tick) => {
            const max = showVolume ? volumeMax : countMax;
            const y = padTop + plotHeight - (tick / Math.max(max, 1)) * plotHeight;
            return (
              <g key={`tick-${tick}`}>
                <line
                  x1={padLeft}
                  x2={chartWidth - padRight}
                  y1={y}
                  y2={y}
                  stroke="var(--line)"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[var(--ink-muted)]"
                  fontSize={10}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {dual
            ? countTicks.map((tick) => {
                const y =
                  padTop +
                  plotHeight -
                  (tick / Math.max(countMax, 1)) * plotHeight;
                return (
                  <text
                    key={`count-tick-${tick}`}
                    x={chartWidth - padRight + 6}
                    y={y + 3}
                    textAnchor="start"
                    className="fill-[var(--rose-deep)]"
                    fontSize={10}
                  >
                    {tick}
                  </text>
                );
              })
            : null}

          {series.map((point, index) => {
            const x = padLeft + slot * index + (slot - barWidth) / 2;
            const value = showVolume ? point.volumeMl : point.count;
            const max = showVolume ? volumeMax : countMax;
            const barHeight = max > 0 ? (value / max) * plotHeight : 0;
            const y = padTop + plotHeight - barHeight;
            const selected = point.dateKey === activeKey;
            return (
              <g key={point.dateKey}>
                <rect
                  x={padLeft + slot * index}
                  y={padTop}
                  width={slot}
                  height={plotHeight}
                  fill="transparent"
                  className="cursor-pointer"
                  onClick={() =>
                    setActiveKey((current) =>
                      current === point.dateKey ? null : point.dateKey,
                    )
                  }
                >
                  <title>{`${point.label} · ${point.volumeMl} ml · ${point.count} tirage${point.count > 1 ? "s" : ""}`}</title>
                </rect>
                {value > 0 ? (
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(barHeight, 2)}
                    rx={Math.min(6, barWidth / 2)}
                    fill={
                      selected
                        ? "var(--rose-deep)"
                        : showVolume
                          ? "var(--rose-dust)"
                          : "var(--rose-soft)"
                    }
                    pointerEvents="none"
                  />
                ) : null}
                {labelIndexes.has(index) ? (
                  <text
                    x={padLeft + slot * index + slot / 2}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-[var(--ink-muted)]"
                    fontSize={10}
                  >
                    {point.label}
                  </text>
                ) : null}
              </g>
            );
          })}

          {showCount && dual ? (
            <>
              <polyline
                points={countPoints}
                fill="none"
                stroke="var(--rose-deep)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                pointerEvents="none"
              />
              {series.map((point, index) => {
                const x = padLeft + slot * index + slot / 2;
                const y =
                  padTop +
                  plotHeight -
                  (point.count / Math.max(countMax, 1)) * plotHeight;
                return (
                  <circle
                    key={`dot-${point.dateKey}`}
                    cx={x}
                    cy={y}
                    r={3}
                    fill="var(--surface)"
                    stroke="var(--rose-deep)"
                    strokeWidth={1.5}
                    pointerEvents="none"
                  />
                );
              })}
            </>
          ) : null}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-[var(--ink-muted)]">
        {showVolume ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[var(--rose-dust)]" />
            Volume (ml)
          </span>
        ) : null}
        {showCount ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              className={
                dual
                  ? "h-0.5 w-3 rounded-full bg-[var(--rose-deep)]"
                  : "size-2.5 rounded-sm bg-[var(--rose-soft)]"
              }
            />
            Tirages{dual ? " (axe de droite)" : ""}
          </span>
        ) : null}
      </div>

      <p className="min-h-5 px-1 text-sm text-[var(--ink)]" aria-live="polite">
        {active
          ? `${active.label} · ${active.volumeMl} ml · ${active.count} tirage${active.count > 1 ? "s" : ""}`
          : "Touchez un jour pour lire le détail."}
      </p>
    </div>
  );
}

function visibleLabelIndexes(count: number, slot: number): Set<number> {
  const indexes = new Set<number>();
  if (count === 0) return indexes;
  const minGap = 34;
  const step = Math.max(1, Math.ceil(minGap / Math.max(slot, 1)));
  for (let index = 0; index < count; index += step) indexes.add(index);
  const last = count - 1;
  const previous = [...indexes].filter((index) => index !== last).at(-1);
  if (previous != null && (last - previous) * slot < minGap) {
    indexes.delete(previous);
  }
  indexes.add(last);
  return indexes;
}

function dropRadius(volume: number, min: number, max: number): number {
  if (max <= min) return 8;
  const t = (volume - min) / (max - min);
  return 5 + t * 8;
}

type PlacedDrop = {
  point: GapVolumePoint;
  x: number;
  y: number;
  r: number;
};

function placeDrops(
  points: GapVolumePoint[],
  laneCenter: number,
  xForGap: (minutes: number) => number,
  radiusFor: (volume: number) => number,
): PlacedDrop[] {
  const placed: PlacedDrop[] = [];
  for (const point of points) {
    const r = radiusFor(point.quantityMl);
    const x = xForGap(point.gapMinutes);
    let y = laneCenter;
    for (let step = 0; step < 16; step += 1) {
      const offset =
        step === 0 ? 0 : (step % 2 === 1 ? -1 : 1) * Math.ceil(step / 2) * (r + 3);
      const candidate = laneCenter + offset;
      const overlaps = placed.some((other) => {
        const dx = other.x - x;
        const dy = other.y - candidate;
        return Math.hypot(dx, dy) < other.r + r + 2;
      });
      if (!overlaps) {
        y = candidate;
        break;
      }
    }
    placed.push({ point, x, y, r });
  }
  return placed;
}

function GapVolumeChart({ days }: { days: GapVolumeDay[] }) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<GapVolumePoint | null>(null);

  const points = days.flatMap((day) => day.points);
  const volumes = points.map((point) => point.quantityMl);
  const minVolume = volumes.length ? Math.min(...volumes) : 0;
  const maxVolume = volumes.length ? Math.max(...volumes) : 0;
  const maxGapHours = Math.max(
    6,
    ...points.map((point) => point.gapMinutes / 60),
  );
  // Un oubli de plusieurs jours ne doit pas écraser les attentes habituelles.
  const axisMax = Math.min(12, Math.ceil(maxGapHours));

  const labelWidth = 52;
  const padTop = 8;
  const axisHeight = 22;
  const edge = 16;
  const plotWidth = Math.max(width - labelWidth, axisMax * 36 + edge * 2);
  const scrollable = plotWidth > width - labelWidth + 1;

  function xForGap(minutes: number) {
    const hours = Math.min(minutes / 60, axisMax);
    return edge + (hours / axisMax) * (plotWidth - edge * 2);
  }

  const daysStamp = days.map((day) => day.dateKey).join(",");
  const [seenDays, setSeenDays] = useState(daysStamp);
  if (seenDays !== daysStamp) {
    setSeenDays(daysStamp);
    setActive(null);
  }

  const lanes = days.map((day) => {
    const drops = placeDrops(
      day.points,
      0,
      xForGap,
      (volume) => dropRadius(volume, minVolume, maxVolume),
    );
    const extent = Math.max(
      15,
      ...drops.map((drop) => Math.abs(drop.y) + drop.r),
    );
    const laneHeight = Math.max(46, extent * 2 + 16);
    return { day, drops, laneHeight, shift: laneHeight / 2 };
  });

  const laidOut: Array<
    (typeof lanes)[number] & { placed: PlacedDrop[]; labelY: number }
  > = [];
  let cursor = padTop;
  for (const lane of lanes) {
    const labelY = cursor + lane.shift;
    const placed = lane.drops.map((drop) => ({
      ...drop,
      y: drop.y + cursor + lane.shift,
    }));
    laidOut.push({ ...lane, placed, labelY });
    cursor += lane.laneHeight;
  }
  const height = cursor + axisHeight;

  const hourTicks = Array.from({ length: axisMax + 1 }, (_, hour) => hour).filter(
    (hour) => hour === 0 || hour === axisMax || hour % (axisMax > 8 ? 2 : 1) === 0,
  );

  function selectNearest(clientX: number, clientY: number, svg: SVGSVGElement) {
    const rect = svg.getBoundingClientRect();
    const scaleX = plotWidth / Math.max(rect.width, 1);
    const scaleY = height / Math.max(rect.height, 1);
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    let best: PlacedDrop | null = null;
    let bestDist = 18;
    for (const lane of laidOut) {
      for (const drop of lane.placed) {
        const dist = Math.hypot(drop.x - x, drop.y - y);
        if (dist < bestDist) {
          bestDist = dist;
          best = drop;
        }
      }
    }
    setActive((current) =>
      best && current?.id === best.point.id ? null : (best?.point ?? null),
    );
  }

  return (
    <section className="surface-card animate-rise space-y-3 rounded-[1.75rem] px-4 py-5 sm:px-5">
      <div className="space-y-1 px-1">
        <h2 className="font-display text-2xl tracking-tight text-[var(--rose-deep)]">
          Attente et volume
        </h2>
        <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
          Chaque ligne est un jour. Une goutte est un tirage : plus elle est à
          droite, plus l’attente depuis le tirage précédent a été longue ; plus
          elle est grosse, plus le volume est élevé. Le trait marque 5 h. Une
          attente de plus de 12 h reste au bord droit.
        </p>
      </div>

      {days.length === 0 ? (
        <p className="px-1 py-6 text-center text-sm text-[var(--ink-muted)]">
          Il faut au moins deux tirages pour relier l’attente au volume.
        </p>
      ) : (
        <>
          <div ref={ref} className="flex w-full">
            <div className="shrink-0" style={{ width: labelWidth, paddingTop: padTop }}>
              {laidOut.map((lane) => (
                <div
                  key={lane.day.dateKey}
                  className="flex items-center text-[11px] text-[var(--ink-muted)]"
                  style={{ height: lane.laneHeight }}
                >
                  {lane.day.label}
                </div>
              ))}
              <div style={{ height: axisHeight }} />
            </div>
            <div className="min-w-0 flex-1 overflow-x-auto">
            <svg
              width={plotWidth}
              height={height}
              role="img"
              aria-label="Gouttes de tirage par jour, placées selon l’attente et dimensionnées selon le volume"
              className="block cursor-pointer"
              onClick={(event) =>
                selectNearest(event.clientX, event.clientY, event.currentTarget)
              }
            >
              {hourTicks.map((hour) => {
                const x = xForGap(hour * 60);
                return (
                  <g key={`hour-${hour}`}>
                    <line
                      x1={x}
                      x2={x}
                      y1={padTop}
                      y2={height - axisHeight}
                      stroke="var(--line)"
                      strokeWidth={1}
                    />
                    <text
                      x={x}
                      y={height - 6}
                      textAnchor="middle"
                      className="fill-[var(--ink-muted)]"
                      fontSize={10}
                    >
                      {hour === 0 ? "0" : `${hour} h`}
                    </text>
                  </g>
                );
              })}

              {axisMax >= 5 ? (
                <line
                  x1={xForGap(5 * 60)}
                  x2={xForGap(5 * 60)}
                  y1={padTop}
                  y2={height - axisHeight}
                  stroke="var(--rose-deep)"
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />
              ) : null}

              {laidOut.map((lane, laneIndex) => (
                <g key={lane.day.dateKey}>
                  <rect
                    x={2}
                    y={lane.labelY - lane.laneHeight / 2}
                    width={plotWidth - 4}
                    height={lane.laneHeight}
                    rx={12}
                    fill="var(--blush)"
                    fillOpacity={laneIndex % 2 === 0 ? 0.7 : 0.32}
                  />
                  <line
                    x1={edge}
                    x2={plotWidth - edge}
                    y1={lane.labelY}
                    y2={lane.labelY}
                    stroke="var(--blush)"
                    strokeWidth={6}
                    strokeLinecap="round"
                  />
                  {lane.placed.map((drop) => {
                    const selected = active?.id === drop.point.id;
                    return (
                      <circle
                        key={drop.point.id}
                        cx={drop.x}
                        cy={drop.y}
                        r={drop.r}
                        fill={
                          selected ? "var(--rose-deep)" : "var(--rose-dust)"
                        }
                        fillOpacity={selected ? 0.95 : 0.82}
                        stroke="var(--surface)"
                        strokeWidth={1.5}
                      >
                        <title>{`${drop.point.dayLabel} ${drop.point.timeLabel} · ${formatGap(drop.point.gapMinutes)} · ${drop.point.quantityMl} ml`}</title>
                      </circle>
                    );
                  })}
                </g>
              ))}
            </svg>
            </div>
          </div>

          {scrollable ? (
            <p className="px-1 text-xs text-[var(--ink-muted)]">
              Faites défiler le graphique pour voir les attentes plus longues.
            </p>
          ) : null}

          <div className="flex items-center gap-3 px-1 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--rose-dust)]" />
              moins de lait
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3.5 rounded-full bg-[var(--rose-dust)]" />
              plus de lait
            </span>
          </div>

          <p className="min-h-5 px-1 text-sm text-[var(--ink)]" aria-live="polite">
            {active
              ? `${active.dayLabel} · ${active.timeLabel} · attente ${formatGap(active.gapMinutes)} · ${active.quantityMl} ml`
              : "Touchez une goutte pour lire l’heure, l’attente et le volume."}
          </p>
        </>
      )}
    </section>
  );
}
