import { addDays, format } from "date-fns";
import { fr } from "date-fns/locale";
import { toZonedTime } from "date-fns-tz";
import { withGaps } from "./dashboard";
import { eachParisDateKey } from "./export-report";
import {
  TZ,
  formatParisDateShort,
  formatParisTime,
  parisDateKey,
  parisDateKeyToNoon,
} from "./time";
import type { Tirage } from "./types";

export type AnalysisMetric = "volume" | "count" | "both";
export type AnalysisRangePreset = "all" | "30" | "14" | "custom";

export type DailyPoint = {
  dateKey: string;
  label: string;
  volumeMl: number;
  count: number;
};

export type GapVolumePoint = {
  id: string;
  dateKey: string;
  dayLabel: string;
  timeLabel: string;
  gapMinutes: number;
  quantityMl: number;
};

export type GapVolumeDay = {
  dateKey: string;
  label: string;
  points: GapVolumePoint[];
};

export type ResolvedRange = {
  fromKey: string;
  toKey: string;
  preset: AnalysisRangePreset;
};

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: string): boolean {
  return DATE_KEY.test(value);
}

/** Décale une clé jour Paris de `amount` jours calendaires. */
export function addParisDateKey(dateKey: string, amount: number): string {
  const zoned = toZonedTime(parisDateKeyToNoon(dateKey), TZ);
  return format(addDays(zoned, amount), "yyyy-MM-dd");
}

export function firstTirageDateKey(tirages: Tirage[]): string | null {
  if (tirages.length === 0) return null;
  let min = parisDateKey(tirages[0].datetime);
  for (const tirage of tirages) {
    const key = parisDateKey(tirage.datetime);
    if (key < min) min = key;
  }
  return min;
}

/** Jours calendaires couverts, du premier tirage jusqu’à aujourd’hui inclus. */
export function historySpanDays(
  tirages: Tirage[],
  todayKey: string,
): number {
  const first = firstTirageDateKey(tirages);
  if (!first || first > todayKey) return 0;
  return eachParisDateKey(first, todayKey).length;
}

export function defaultRangePreset(
  tirages: Tirage[],
  todayKey: string,
): AnalysisRangePreset {
  const span = historySpanDays(tirages, todayKey);
  if (span === 0 || span < 30) return "all";
  return "30";
}

function clampKey(key: string, min: string, max: string): string {
  if (key < min) return min;
  if (key > max) return max;
  return key;
}

export function resolveAnalysisRange(options: {
  tirages: Tirage[];
  todayKey: string;
  preset: AnalysisRangePreset;
  customFrom?: string;
  customTo?: string;
}): ResolvedRange {
  const { tirages, todayKey, preset } = options;
  const first = firstTirageDateKey(tirages) ?? todayKey;
  const earliest = first < todayKey ? first : todayKey;

  if (preset === "14" || preset === "30") {
    const days = preset === "14" ? 14 : 30;
    const fromKey = addParisDateKey(todayKey, -(days - 1));
    return {
      fromKey,
      toKey: todayKey,
      preset,
    };
  }

  if (preset === "custom") {
    const rawFrom = isDateKey(options.customFrom ?? "")
      ? options.customFrom!
      : earliest;
    const rawTo = isDateKey(options.customTo ?? "")
      ? options.customTo!
      : todayKey;
    let fromKey = clampKey(rawFrom, earliest, todayKey);
    let toKey = clampKey(rawTo, earliest, todayKey);
    if (fromKey > toKey) {
      const swap = fromKey;
      fromKey = toKey;
      toKey = swap;
    }
    return { fromKey, toKey, preset };
  }

  return { fromKey: earliest, toKey: todayKey, preset: "all" };
}

function shortLabel(dateKey: string): string {
  return format(toZonedTime(parisDateKeyToNoon(dateKey), TZ), "d/M", {
    locale: fr,
  });
}

export function dailySeries(
  tirages: Tirage[],
  fromKey: string,
  toKey: string,
): DailyPoint[] {
  const volumes = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const tirage of tirages) {
    const key = parisDateKey(tirage.datetime);
    if (key < fromKey || key > toKey) continue;
    volumes.set(key, (volumes.get(key) ?? 0) + tirage.quantityMl);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return eachParisDateKey(fromKey, toKey).map((dateKey) => ({
    dateKey,
    label: shortLabel(dateKey),
    volumeMl: volumes.get(dateKey) ?? 0,
    count: counts.get(dateKey) ?? 0,
  }));
}

/**
 * Tirages de la période qui ont un tirage précédent.
 * L’écart est calculé sur tout l’historique, y compris un tirage hors période.
 */
export function gapVolumeDays(
  tirages: Tirage[],
  fromKey: string,
  toKey: string,
): GapVolumeDay[] {
  const byDay = new Map<string, GapVolumePoint[]>();

  for (const tirage of withGaps(tirages)) {
    if (tirage.gapMinutes == null) continue;
    const dateKey = parisDateKey(tirage.datetime);
    if (dateKey < fromKey || dateKey > toKey) continue;
    const point: GapVolumePoint = {
      id: tirage.id,
      dateKey,
      dayLabel: formatParisDateShort(tirage.datetime),
      timeLabel: formatParisTime(tirage.datetime),
      gapMinutes: tirage.gapMinutes,
      quantityMl: tirage.quantityMl,
    };
    const list = byDay.get(dateKey) ?? [];
    list.push(point);
    byDay.set(dateKey, list);
  }

  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([dateKey, points]) => ({
      dateKey,
      label: format(
        toZonedTime(parisDateKeyToNoon(dateKey), TZ),
        "EEE d",
        { locale: fr },
      ),
      points: points.sort((a, b) => a.gapMinutes - b.gapMinutes),
    }));
}

/** Plafond d’axe « joli » pour un histogramme. */
export function niceAxisMax(value: number, integer = false): number {
  if (value <= 0) return integer ? 4 : 100;
  const padded = value * 1.08;
  const magnitude = 10 ** Math.floor(Math.log10(padded));
  const normalized = padded / magnitude;
  const step =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const max = step * magnitude;
  return integer ? Math.max(1, Math.ceil(max)) : max;
}
