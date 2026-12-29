import { AddTirageFab } from "@/components/add-tirage-fab";
import { AnalysisPanel } from "@/components/analysis-panel";
import { DayList } from "@/components/day-list";
import { DeveloperCredit } from "@/components/developer-credit";
import { ExportPdfButton } from "@/components/export-pdf-button";
import { groupByDay } from "@/lib/dashboard";
import { buildTiragesExportReport } from "@/lib/export-report";
import { getProfile } from "@/lib/profile";
import { listTirages } from "@/lib/storage";
import { parisDateKey } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AnalysePage() {
  const [tirages, profile] = await Promise.all([listTirages(), getProfile()]);
  const days = groupByDay(tirages);
  const report = buildTiragesExportReport(tirages, profile?.displayName);
  const todayKey = parisDateKey(new Date());

  return (
    <div className="space-y-6">
      <header className="animate-rise space-y-4 px-1">
        <div className="space-y-2">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-[var(--ink-muted)]">
            Historique
          </p>
          <h1 className="font-display text-4xl tracking-tight text-[var(--rose-deep)] sm:text-5xl">
            Analyse
          </h1>
        </div>
        <ExportPdfButton report={report} tirageCount={tirages.length} />
      </header>

      <AnalysisPanel tirages={tirages} todayKey={todayKey} />

      <section className="space-y-3">
        <h2 className="px-1 font-display text-2xl tracking-tight text-[var(--ink)]">
          Tous les tirages
        </h2>
        <DayList
          days={days}
          showEdit
          emptyMessage="Aucun tirage pour le moment."
        />
      </section>

      <DeveloperCredit />

      <AddTirageFab />
    </div>
  );
}
