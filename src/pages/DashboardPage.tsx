import DataLabel from "../components/DataLabel";
import { Icon } from "../components/Icon";
import Logo from "../components/Logo";
import { useReferencePanel } from "../context/ReferencePanel";
import { FEATURES } from "../data/features";
import { ARTICLES } from "../data/literature";
import { ORGANISMS } from "../data/organisms";
import { PROCEDURES } from "../data/procedures";
import { clearSessions, useSessions } from "../lib/sessions";
import type { Navigate } from "../navigation";

const MODULES: { view: Parameters<Navigate>[0]; name: string; module: string; text: string }[] = [
  { view: "database", name: "Pathogen Database", module: "Pathogen Database", text: "Searchable organism panel with taxonomy, RefSeq 16S provenance, tiered procedure associations and literature." },
  { view: "analysis", name: "Sequence Analysis", module: "Sequence Analysis", text: "FASTA/FASTQ QC and 16S k-mer screening with an evidence report for every result." },
  { view: "comparison", name: "Genomic Comparison", module: "Genomic Comparison", text: "Pairwise and multiple alignment, identity matrix, variants, diversity and a neighbour-joining tree." },
  { view: "public", name: "Public Sequencing Data", module: "Public Sequencing Data", text: "SRA, ENA and GEO metadata lookup and SRA search. Metadata only; no file downloads." },
  { view: "library", name: "Research Library", module: "Research Library", text: "Verified literature by procedure, organism, infection type, methodology and year." },
  { view: "methods", name: "Methods & Validation", module: "Methods & Validation", text: "How every method works, what simulated benchmarks do and do not show, and known limits." },
];

export default function DashboardPage({ navigate }: { navigate: Navigate }) {
  const panel = useReferencePanel();
  const sessions = useSessions();
  const documented = ORGANISMS.filter((o) => o.association.tier === "documented").length;
  const planned = FEATURES.filter((f) => f.status === "planned").length;
  const implemented = FEATURES.length - planned;
  const missingCuration = ORGANISMS.filter((o) => o.priority && o.association.tier === "coverage").map((o) => o.name);

  return (
    <>
      <section className="mb-7 rounded-xl border border-[#d5e0e6] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center"><Logo size={56} /><div><h1 className="text-[26px] font-semibold tracking-[0.1em] text-[#0b2239]">MICRION</h1><p className="text-sm font-medium text-[#0f5d66]">Microbial Genomics for Aesthetic-Procedure Research</p></div></div>
        <p className="mt-5 max-w-3xl text-sm leading-6 text-[#3d505e]">MICRION is a biomedical bioinformatics research prototype for investigating microorganisms associated with complications after cosmetic and aesthetic procedures, using public sequencing data and documented scientific evidence. It supports research and education. It cannot diagnose infection, establish causation or recommend treatment.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg bg-[#f4f7f9] p-4 text-xs leading-5 text-[#3d505e]"><strong className="block text-[#0b2239]">Current research focus</strong>Dermal filler complications and injectable aesthetic procedures; nontuberculous mycobacterial (NTM) infections; bacterial skin and soft-tissue infections.</div>
          <div className="rounded-lg bg-[#f4f7f9] p-4 text-xs leading-5 text-[#3d505e]"><strong className="block text-[#0b2239]">Research questions it supports</strong>Which organisms are reported with which procedures; what a read set resembles in 16S reference sequences; how marker sequences differ; and what public sequencing data exist.</div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="panel">
            <div className="panel-heading"><div><h2>Analysis modules</h2><p>Availability is read from the feature registry; planned items are marked and produce no results</p></div></div>
            <div className="grid gap-px bg-[#e4e9ea] md:grid-cols-2">
              {MODULES.map((m) => {
                const features = FEATURES.filter((f) => f.module === m.module);
                const done = features.filter((f) => f.status !== "planned").length;
                const todo = features.filter((f) => f.status === "planned").length;
                return (
                  <button key={m.view} onClick={() => navigate(m.view)} className="bg-white p-4 text-left transition hover:bg-[#f7fafb]">
                    <div className="flex items-center justify-between"><strong className="text-sm text-[#0b2239]">{m.name}</strong><Icon name="chevron" size={14} /></div>
                    <p className="mt-1 text-xs leading-5 text-[#5b6b7a]">{m.text}</p>
                    <p className="mt-2 text-[11px] text-[#6a7a86]">{done} implemented{todo ? ` · ${todo} planned` : ""}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading"><div><h2>Recent analysis sessions</h2><p>Summaries of analyses run in this browser. Stored only on this device.</p></div>{sessions.length > 0 && <button className="secondary-button" onClick={clearSessions}>Clear</button>}</div>
            {sessions.length ? (
              <div className="overflow-x-auto"><table className="dtable"><thead><tr><th>When</th><th>Input</th><th>Type</th><th>Sequence windows</th><th>Matched</th><th>Top findings</th></tr></thead><tbody>
                {sessions.map((s) => <tr key={s.id}><td className="whitespace-nowrap">{new Date(s.at).toLocaleString()}</td><td>{s.fileName}<div className="text-[10px] text-[#8b959a]">{s.format} · {s.records.toLocaleString()} records</div></td><td><DataLabel kind={s.kind} /></td><td className="font-mono">{s.screened.toLocaleString()}</td><td className="font-mono">{s.matchedPercent.toFixed(1)}%</td><td>{s.hits.length ? s.hits.slice(0, 3).map((h) => <div key={h.organism}><em>{h.organism}</em> <span className="text-[#8b959a]">({h.evidence})</span></div>) : <span className="text-[#8b959a]">no reference matches</span>}</td></tr>)}
              </tbody></table></div>
            ) : <div className="empty-state m-5"><Icon name="history" size={20} /><p>No sessions yet. Run Sequence Analysis on a file or a simulated benchmark and a summary will appear here.</p></div>}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="panel">
            <div className="panel-heading compact"><div><h2>Research status</h2><p>Counted from the data in this build</p></div></div>
            <dl className="divide-y divide-[#e5eaeb] text-xs">
              {[
                ["Organisms in panel", `${ORGANISMS.length} (${ORGANISMS.filter((o) => o.priority).length} priority)`],
                ["With a documented procedure association", `${documented} of ${ORGANISMS.length}`],
                ["Procedure categories", String(PROCEDURES.length)],
                ["Verified publications", String(ARTICLES.length)],
                ["RefSeq references downloaded", `${panel.panelRefs.length} of ${ORGANISMS.length}${panel.panelRefs.length ? "" : " (not yet in this session)"}`],
                ["Features implemented / planned", `${implemented} / ${planned}`],
                ["Analyses this browser has run", String(sessions.length)],
              ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 px-4 py-2.5"><dt className="text-[#5b6b7a]">{k}</dt><dd className="text-right font-mono font-semibold">{v}</dd></div>)}
            </dl>
            <div className="border-t border-[#e4e9ea] p-4 text-[11px] leading-5 text-[#5b6b7a]"><strong>Open curation gaps:</strong> {missingCuration.length ? `no procedure-specific citation yet for ${missingCuration.join(", ")}.` : "none among priority organisms."} Validation on independent real sequencing datasets has not been done.</div>
          </section>
          <section className="panel">
            <div className="panel-heading compact"><div><h2>Methods and references</h2></div></div>
            <div className="space-y-2 p-4 text-xs">
              <button className="flex w-full items-center justify-between rounded border border-[#dbe3e8] px-3 py-2 text-left hover:bg-[#f7fafb]" onClick={() => navigate("methods")}>Methods, validation and limits <Icon name="chevron" size={14} /></button>
              <button className="flex w-full items-center justify-between rounded border border-[#dbe3e8] px-3 py-2 text-left hover:bg-[#f7fafb]" onClick={() => navigate("library", { procedure: "dermal-fillers" })}>Dermal filler literature <Icon name="chevron" size={14} /></button>
              <button className="flex w-full items-center justify-between rounded border border-[#dbe3e8] px-3 py-2 text-left hover:bg-[#f7fafb]" onClick={() => navigate("library")}>Full research library <Icon name="chevron" size={14} /></button>
            </div>
          </section>
          <div className="callout caution"><Icon name="warning" size={17} /><p><strong>Research and education only.</strong> Detection of bacterial DNA is not an infection, a sequence match is not causation, and read share is not severity. MICRION has not been clinically validated.</p></div>
        </aside>
      </div>
    </>
  );
}
