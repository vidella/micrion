import { useRef, useState } from "react";
import DataLabel from "../components/DataLabel";
import { Icon } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import { useReferencePanel } from "../context/ReferencePanel";
import { ASSOCIATION_LABEL, ORGANISMS, organismByName } from "../data/organisms";
import { analyseSequenceText, type SequenceReport } from "../lib/bioinformatics";
import { buildEvidenceReport, evidenceReportToMarkdown, VERDICT_LABEL, type EvidenceReport } from "../lib/reporting";
import { addSession } from "../lib/sessions";
import { VERDICT_RULES, hitsToCsv, referencesFromFasta, screenRecords, simulateSample, type MixtureComponent, type ScreenResult, type Verdict } from "../lib/screening";
import type { Navigate } from "../navigation";

/** Illustrative mixture for the simulated benchmark. It is not a clinical scenario. */
const EXAMPLE_MIXTURE: MixtureComponent[] = [
  { organism: "Staphylococcus aureus", fraction: 0.45 },
  { organism: "Cutibacterium acnes", fraction: 0.3 },
  { organism: "Pseudomonas aeruginosa", fraction: 0.25 },
];
const EXAMPLE_NOISE = 0.1;

const verdictTone: Record<Verdict, string> = { strong: "high", possible: "medium", ambiguous: "medium", weak: "low" };

function save(fileName: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function QualityChart({ values }: { values: number[] }) {
  const left = 35;
  const right = 425;
  const x = (index: number) => left + (values.length <= 1 ? 0 : (index / (values.length - 1)) * (right - left));
  const y = (q: number) => 145 - (Math.min(40, Math.max(0, q)) / 40) * 130;
  const path = values.map((q, index) => `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(q).toFixed(1)}`).join(" ");
  return (
    <svg className="quality-chart" viewBox="0 0 440 175" role="img" aria-label="Mean Phred quality score at each read position">
      <g className="chart-grid"><path d="M35 15H425M35 47.5H425M35 80H425M35 112.5H425M35 145H425" /></g>
      <path d={path} fill="none" stroke="#136a73" strokeWidth="2.5" />
      <path d={`M${left} ${y(30)}H${right}`} fill="none" stroke="#c38a34" strokeDasharray="5 4" />
      <g className="chart-labels">
        <text x="8" y="19">Q40</text><text x="8" y="51">Q30</text><text x="8" y="84">Q20</text><text x="8" y="116">Q10</text><text x="14" y="149">Q0</text>
        <text x="32" y="165">1</text><text x="400" y="165">{values.length}</text><text x="190" y="165">position in read (bp)</text>
      </g>
    </svg>
  );
}

export default function AnalysisPage({ navigate }: { navigate: Navigate }) {
  const panel = useReferencePanel();
  const [report, setReport] = useState<SequenceReport | null>(null);
  const [result, setResult] = useState<ScreenResult | null>(null);
  const [evidence, setEvidence] = useState<EvidenceReport | null>(null);
  const [truth, setTruth] = useState<MixtureComponent[] | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<{ type: "error" | "info"; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const refInput = useRef<HTMLInputElement>(null);
  const busy = stage !== null || panel.loading !== null;
  const references = [...panel.panelRefs, ...panel.userRefs];
  const shownStage = panel.loading?.stage ?? stage;
  const shownProgress = panel.loading ? panel.loading.progress : progress;

  async function runScreening(text: string, name: string, expected: MixtureComponent[] | null) {
    setResult(null);
    setEvidence(null);
    setTruth(null);
    setStage("Parsing sequences");
    setProgress(5);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const parsed = analyseSequenceText(name, text);
    setReport(parsed);
    const downloaded = await panel.ensurePanel();
    const all = [...downloaded, ...panel.userRefs];
    if (!all.length) throw new Error("No reference sequences could be loaded from NCBI. Check your connection or add your own reference FASTA below.");
    setStage("Screening reads against the reference k-mer index");
    setProgress(0);
    const screened = await screenRecords(parsed.records, all, { onProgress: (fraction) => setProgress(Math.round(fraction * 100)) });
    const built = buildEvidenceReport(parsed, screened, { simulated: Boolean(expected) });
    setResult(screened);
    setEvidence(built);
    setTruth(expected);
    addSession({
      fileName: name,
      kind: built.dataKind,
      format: parsed.format,
      records: parsed.records.length,
      totalBases: parsed.totalLength,
      screened: screened.windowsScreened,
      matchedPercent: built.summary.matchedPercent,
      referencesUsed: all.length,
      hits: built.findings.slice(0, 5).map((finding) => ({ organism: finding.organism, evidence: finding.evidenceLabel, uniqueReads: finding.uniqueReads, ambiguousReads: finding.ambiguousReads })),
    });
    setMessage({ type: "info", text: `Screened ${screened.windowsScreened.toLocaleString()} sequence windows against ${all.length} reference sequences. Everything ran in this browser; no sequence data was uploaded.` });
  }

  async function guarded(task: () => Promise<void>) {
    setMessage(null);
    try {
      await task();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Something went wrong." });
    } finally {
      setStage(null);
      setProgress(0);
    }
  }

  function handleFile(file?: File) {
    if (!file) return;
    void guarded(async () => {
      if (!/\.(fastq|fq|fasta|fa|fna|fastq\.gz|fq\.gz|fasta\.gz|fa\.gz)$/i.test(file.name)) throw new Error(`Unsupported file "${file.name}". Use FASTA or FASTQ (optionally .gz).`);
      if (file.size > 50 * 1024 * 1024) throw new Error("Browser analysis is limited to 50 MB. Subsample the file first (for example the first 100,000 reads).");
      const text = /\.gz$/i.test(file.name) ? await new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).text() : await file.text();
      if (text.length > 120 * 1024 * 1024) throw new Error("The decompressed file is over 120 MB. Subsample it first.");
      await runScreening(text, file.name, null);
    });
  }

  function runExample() {
    void guarded(async () => {
      setStage("Preparing simulated benchmark");
      const downloaded = await panel.ensurePanel();
      const available = EXAMPLE_MIXTURE.filter((component) => downloaded.some((reference) => reference.organism === component.organism));
      const fastq = simulateSample(downloaded, available, { reads: 3000, noiseFraction: EXAMPLE_NOISE, seed: 2026 });
      await runScreening(fastq, "simulated-benchmark.fastq", available);
    });
  }

  function handleReferenceFile(file?: File) {
    if (!file) return;
    void guarded(async () => {
      const refs = referencesFromFasta(await file.text());
      if (!refs.some((reference) => reference.sequence.length >= 200)) throw new Error("The reference FASTA needs at least one sequence of 200 bp or more.");
      panel.setUserRefs(refs);
      setMessage({ type: "info", text: `Added ${refs.length} custom reference sequence(s). They are used the next time you screen a sample. MICRION does not check custom references; their provenance is yours to document.` });
    });
  }

  const baseName = report ? report.fileName.replace(/\.[^.]+$/, "") : "micrion";
  const classified = result ? result.windowsAssigned + result.windowsAmbiguous : 0;
  const truthTotal = truth ? truth.reduce((sum, component) => sum + component.fraction, 0) : 0;
  const maxShare = result ? Math.max(1, ...result.hits.map((hit) => hit.readSharePercent)) : 1;
  const isSimulated = Boolean(truth);

  function downloadJson() {
    if (!report || !evidence) return;
    save(`${baseName}-micrion-report.json`, "application/json", JSON.stringify({ ...evidence, qc: report.qc, sequenceSummary: { n50: report.n50, minLength: report.minLength, maxLength: report.maxLength, composition: report.composition } }, null, 2));
  }

  return (
    <>
      <PageHeader eyebrow="Module · Sequence Analysis" title="Analyse sequencing reads" aside={<DataLabel kind={isSimulated ? "simulated" : "observed"} />}>
        Upload FASTA or FASTQ reads. MICRION computes sequencing quality metrics, then screens the reads against 16S rRNA reference sequences using canonical 15-mer matching. This is an educational screening method, not a validated species-identification system.{" "}
        <button onClick={() => navigate("methods")} className="font-semibold text-[#0f5d66] underline">Methods and limits</button>
      </PageHeader>

      <div className="space-y-6">
        <section className="panel">
          <div className="panel-heading"><div><h2>1. Provide reads</h2><p>Processed in your browser. Nothing is uploaded to a server.</p></div><span className="label-badge">FASTA · FASTQ · .gz</span></div>
          <div className="grid gap-4 p-5 md:grid-cols-2">
            <div
              className="cursor-pointer rounded-xl border border-dashed border-[#b4c4cb] bg-[#fafcfc] px-5 py-8 text-center transition hover:border-[#2a7f85] hover:bg-[#f6fbfb]"
              onClick={() => !busy && fileInput.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => { event.preventDefault(); if (!busy) handleFile(event.dataTransfer.files[0]); }}
              role="button"
              tabIndex={0}
              aria-label="Choose a FASTA or FASTQ file"
              onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && !busy && fileInput.current?.click()}
            >
              <input ref={fileInput} className="hidden" type="file" accept=".fastq,.fq,.fasta,.fa,.fna,.gz" onChange={(event) => { handleFile(event.target.files?.[0]); event.target.value = ""; }} />
              <span className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-lg bg-[#e4eef0] text-[#0f5d66]"><Icon name="upload" /></span>
              <p className="text-sm font-semibold">Drop your reads here, or browse</p>
              <p className="mt-1 text-xs text-[#6d7d86]">Up to 50 MB. Best suited to 16S amplicon data.</p>
            </div>
            <div className="rounded-xl border border-[#dce3e6] bg-white px-5 py-6">
              <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">No data? Run a simulated benchmark</p><DataLabel kind="simulated" /></div>
              <p className="mt-1 text-xs leading-5 text-[#6d7d86]">Generates 3,000 Illumina-style reads from the downloaded reference sequences with a known mixture (S. aureus 45%, C. acnes 30%, P. aeruginosa 25%) plus {EXAMPLE_NOISE * 100}% random noise reads. The truth is known, so it tests whether the code recovers it. It says nothing about accuracy on real samples. Requires the references to be downloadable from NCBI.</p>
              <button disabled={busy} onClick={runExample} className="primary-button mt-4 disabled:cursor-wait disabled:opacity-60"><Icon name="activity" size={16} /> Run simulated benchmark</button>
            </div>
          </div>
          {busy && (
            <div className="mx-5 mb-5 rounded-lg border border-[#dfe6e8] p-4" role="status" aria-live="polite">
              <div className="mb-2 flex justify-between text-xs"><span className="font-semibold">{shownStage}</span><span className="font-mono text-[#527077]">{shownProgress}%</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#e9eeef]"><div className="h-full rounded-full bg-[#136a73] transition-all" style={{ width: `${shownProgress}%` }} /></div>
            </div>
          )}
          {message && (
            <div className={`mx-5 mb-5 flex gap-3 rounded-lg border px-3.5 py-3 text-xs leading-5 ${message.type === "error" ? "border-[#efd2cc] bg-[#fff7f5] text-[#9a3f33]" : "border-[#cce2df] bg-[#f3faf8] text-[#376b65]"}`} role={message.type === "error" ? "alert" : "status"}>
              <Icon name={message.type === "error" ? "warning" : "check"} size={16} /><span>{message.text}</span>
            </div>
          )}
        </section>

        {report && (
          <section className="panel">
            <div className="panel-heading"><div><h2>2. Sequencing quality control</h2><p>{report.fileName} · computed from the reads in this file</p></div><div className="flex items-center gap-2"><DataLabel kind={isSimulated ? "simulated" : "observed"} /><span className="label-badge">{report.format}</span></div></div>
            <div className="grid grid-cols-2 border-b border-[#e4e9ea] lg:grid-cols-5">
              {[
                ["Read count", report.records.length.toLocaleString(), `${report.totalLength.toLocaleString()} bases total`],
                ["Read length", `${report.meanLength.toFixed(0)} bp mean`, `${report.minLength.toLocaleString()}–${report.maxLength.toLocaleString()} bp · N50 ${report.n50.toLocaleString()}`],
                ["GC content", `${report.gcPercent.toFixed(1)}%`, Object.keys(report.invalidCharacters).length ? `${Object.values(report.invalidCharacters).reduce((a, b) => a + b, 0)} non-ACGTN symbols` : `${report.composition.N.toLocaleString()} N bases`],
                report.qc ? ["Mean Phred quality", `Q${report.qc.meanQuality.toFixed(1)}`, "average per-base score"] : ["Phred quality", "n/a", "FASTA has no quality line"],
                report.qc ? ["Q30 bases", `${report.qc.q30Percent.toFixed(1)}%`, "of bases at ≥ Q30"] : ["Q30 bases", "n/a", "FASTA has no quality line"],
              ].map(([label, value, note]) => <div className="metric-block" key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>)}
            </div>
            <div className="grid gap-7 p-5 lg:grid-cols-2">
              {report.qc && (
                <div>
                  <div className="chart-title"><span>Per-base sequence quality</span><small>Mean Phred score; dashed line = Q30</small></div>
                  <QualityChart values={report.qc.perBaseMeanQuality} />
                </div>
              )}
              <div>
                <div className="chart-title"><span>Read length distribution</span><small>{report.qc?.lengthHistogram[0]?.from ?? 0} – {report.maxLength} bp</small></div>
                <div className="histogram" aria-label="Read length histogram">
                  {report.qc?.lengthHistogram.map((bin, index, bins) => <span key={index} title={`${bin.from}–${bin.to} bp: ${bin.count}`} style={{ height: `${Math.max(2, (bin.count / Math.max(...bins.map((b) => b.count))) * 100)}%` }} />)}
                </div>
              </div>
            </div>
            <details className="border-t border-[#e4e9ea] px-5 py-4 text-xs leading-5 text-[#4d5f6b]">
              <summary className="cursor-pointer font-semibold text-[#26373e]">What these quality metrics mean</summary>
              <ul className="mt-3 space-y-1.5">
                <li><strong>Phred quality (Q):</strong> the sequencer's confidence in each base. Q30 means an estimated 1-in-1,000 chance the base is wrong. It describes measurement quality, not biology.</li>
                <li><strong>Q30 bases:</strong> the share of bases at or above Q30. Low values mean more sequencing error, which lowers k-mer matching sensitivity.</li>
                <li><strong>GC content:</strong> the proportion of G and C bases. Unusual values can flag contamination or a different marker, but GC alone does not identify an organism.</li>
                <li><strong>Read length and N50:</strong> short reads give less evidence per read; N50 is the length such that reads at least that long contain half of all bases.</li>
              </ul>
            </details>
          </section>
        )}

        {result && report && evidence && (
          <section className="panel">
            <div className="panel-heading">
              <div><h2>3. Reference screening result</h2><p>{result.referencesUsed} reference sequences · {result.k}-mer matching · {result.windowsScreened.toLocaleString()} sequence windows screened</p></div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <DataLabel kind={isSimulated ? "simulated" : "observed"} />
                <button className="secondary-button" onClick={() => save(`${baseName}-screening.csv`, "text/csv", hitsToCsv(result))}><Icon name="download" size={15} /> CSV</button>
                <button className="secondary-button" onClick={downloadJson}><Icon name="download" size={15} /> JSON</button>
                <button className="secondary-button" onClick={() => save(`${baseName}-micrion-report.md`, "text/markdown", evidenceReportToMarkdown(evidence))}><Icon name="download" size={15} /> Report (.md)</button>
              </div>
            </div>
            {isSimulated && <div className="callout caution m-5 mb-0"><Icon name="warning" size={17} /><p><strong>Simulated benchmark.</strong> These reads were generated in software from a known mixture. This result tests the code and is not an observation.</p></div>}
            <div className="grid grid-cols-2 border-b border-[#e4e9ea] lg:grid-cols-4">
              {[
                ["Matched a reference", `${evidence.summary.matchedPercent.toFixed(1)}%`, `${classified.toLocaleString()} sequence windows`],
                ["No reference match", `${result.windowsScreened ? ((result.windowsUnassigned / result.windowsScreened) * 100).toFixed(1) : "0.0"}%`, "Host, other taxa, noise or errors"],
                ["Ambiguous matches", result.windowsAmbiguous.toLocaleString(), "Fit 2+ references about equally"],
                ["References with evidence", String(result.hits.length), `${result.hits.filter((hit) => hit.verdict === "strong").length} strong`],
              ].map(([label, value, note]) => <div className="metric-block" key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>)}
            </div>
            {result.hits.length ? (
              <div className="overflow-x-auto">
                <table className="dtable">
                  <thead><tr><th>Reference organism</th><th>Evidence</th><th>Unique</th><th>Ambiguous</th><th>Share of matched</th><th>Ref. coverage</th><th>K-mer similarity</th>{truth && <th>Expected share</th>}<th>Accession</th></tr></thead>
                  <tbody>
                    {result.hits.map((hit) => {
                      const expected = truth?.find((component) => component.organism === hit.reference.organism);
                      return (
                        <tr key={hit.reference.accession + hit.reference.organism}>
                          <td><strong className="italic">{hit.reference.organism}</strong>{hit.sharedWith.length > 0 && <span className="taxon-path">Also fits: {hit.sharedWith.join(", ")}</span>}</td>
                          <td><span className={`confidence-pill ${verdictTone[hit.verdict]}`}>{VERDICT_LABEL[hit.verdict]}</span></td>
                          <td className="font-mono">{hit.uniqueReads.toLocaleString()}</td>
                          <td className="font-mono">{hit.sharedReads.toLocaleString()}</td>
                          <td><div className="mb-1 font-mono text-[11px]">{hit.readSharePercent.toFixed(1)}%</div><div className="abundance-bar"><span style={{ width: `${(hit.readSharePercent / maxShare) * 100}%`, background: "#136a73" }} /></div></td>
                          <td className="font-mono">{hit.breadthPercent.toFixed(1)}%</td>
                          <td className="font-mono">{hit.uniqueReads ? `${hit.identityPercent.toFixed(1)}%` : "n/a"}</td>
                          {truth && <td className="font-mono">{expected ? `${((expected.fraction / truthTotal) * 100).toFixed(1)}%` : "0% (absent)"}</td>}
                          <td>{hit.reference.origin === "NCBI RefSeq" ? <a className="font-mono text-[11px] text-[#0f5d66] underline" href={`https://www.ncbi.nlm.nih.gov/nuccore/${hit.reference.accession}`} target="_blank" rel="noreferrer">{hit.reference.accession}</a> : <span className="text-[11px]">user FASTA: {hit.reference.accession}</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state m-5"><Icon name="search" size={20} /><p>No reads matched any reference. This does not show that the sample is free of bacteria: it may contain organisms outside the reference set, or it may not be 16S data.</p></div>
            )}

            <div className="border-t border-[#e4e9ea] px-5 py-4">
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#5b6b7a]">Evidence per reference</h3>
              <p className="mb-3 text-xs text-[#6d7d86]">Open a finding to see what it means, the supporting reads, and what the method cannot establish.</p>
              <div className="space-y-2">
                {evidence.findings.map((finding) => {
                  const organism = organismByName(finding.organism);
                  return (
                    <details key={finding.organism + finding.accession} className="rounded-lg border border-[#dfe6e9] bg-[#fbfcfd] px-4 py-3 text-xs leading-5 text-[#3d505e]">
                      <summary className="cursor-pointer font-semibold text-[#1d2f3a]"><span className="italic">{finding.organism}</span> · {finding.evidenceLabel}{organism && <span className={`tier ml-2 ${organism.association.tier}`}>{ASSOCIATION_LABEL[organism.association.tier]}</span>}</summary>
                      <div className="mt-3 space-y-3">
                        <p><strong>What the data show.</strong> {finding.interpretation}</p>
                        <p><strong>Evidence amount.</strong> {finding.uniqueReads.toLocaleString()} unique and {finding.ambiguousReads.toLocaleString()} ambiguous sequence windows; {finding.readSharePercentOfMatched.toFixed(1)}% of matched reads; {finding.referenceCoveragePercent.toFixed(1)}% of the reference's distinct 15-mers were observed; k-mer similarity estimate {finding.estimatedIdentityPercent === null ? "not available (no uniquely assigned reads)" : `${finding.estimatedIdentityPercent.toFixed(1)}%`}.</p>
                        <p><strong>Reference.</strong> {finding.accession} ({finding.referenceOrigin}, {finding.referenceLength.toLocaleString()} bp). Ambiguity: {finding.ambiguousWith.length ? `also fits ${finding.ambiguousWith.join(", ")}.` : "no near-tied reference in this set."}</p>
                        {finding.associationEvidence && <p><strong>Literature context (not derived from your data).</strong> {finding.associationEvidence}</p>}
                        <div><strong>What this method cannot establish.</strong><ul className="mt-1 list-disc space-y-1 pl-5">{finding.cannotEstablish.map((item) => <li key={item}>{item}</li>)}</ul></div>
                        {finding.supportingReads.length > 0 && (
                          <div>
                            <strong>Supporting sequence evidence</strong>
                            <table className="dtable mt-1"><thead><tr><th>Read / contig</th><th>Window start</th><th>Shared 15-mers</th><th>Fraction</th><th>Type</th></tr></thead>
                              <tbody>{finding.supportingReads.map((read, index) => <tr key={read.readId + index}><td className="font-mono">{read.readId}</td><td className="font-mono">{read.windowStart}</td><td className="font-mono">{read.sharedKmers} / {read.totalKmers}</td><td className="font-mono">{(read.fractionShared * 100).toFixed(0)}%</td><td>{read.ambiguous ? `Ambiguous (also ${read.alsoMatches.join(", ")})` : "Unique"}</td></tr>)}</tbody></table>
                          </div>
                        )}
                      </div>
                    </details>
                  );
                })}
              </div>
            </div>

            {truth && <div className="warning-note neutral"><Icon name="check" size={17} /><p><strong>Benchmark check:</strong> compare "Share of matched" with "Expected share". Small differences are normal random sampling; 16S gene copy number is not modelled.</p></div>}
            {result.truncated && <div className="warning-note"><Icon name="warning" size={17} /><p><strong>Large input:</strong> only the first {result.parameters.maxWindows.toLocaleString()} sequence windows were screened.</p></div>}
            <div className="warning-note"><Icon name="warning" size={17} /><p><strong>Research and education use only.</strong> A match means the 16S sequence resembles a reference. It does not show infection, viability or causation, and read share is not clinical severity. Absence from the reference set proves nothing. No treatment recommendations are given.</p></div>
            <details className="border-t border-[#e4e9ea] px-5 py-4 text-xs leading-5 text-[#4d5f6b]">
              <summary className="cursor-pointer font-semibold text-[#26373e]">How the evidence labels are decided</summary>
              <ul className="mt-3 space-y-1.5">{(Object.keys(VERDICT_RULES) as Verdict[]).map((key) => <li key={key}><strong>{VERDICT_LABEL[key]}:</strong> {VERDICT_RULES[key]}</li>)}</ul>
              <p className="mt-2">Reference coverage is the percentage of the reference's distinct 15-mers observed in assigned sequence windows. The k-mer similarity estimate is a heuristic score, not alignment-derived percent identity.</p>
            </details>
          </section>
        )}

        <section className="panel">
          <div className="panel-heading">
            <div><h2>Reference sequences</h2><p>{references.length ? `${references.length} reference sequence${references.length === 1 ? "" : "s"} loaded` : "Not loaded yet. They download automatically the first time you screen a sample."}</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <DataLabel kind="reference" />
              <button disabled={busy} className="secondary-button disabled:opacity-50" onClick={() => void guarded(async () => { await panel.ensurePanel(true); })}>{panel.panelRefs.length ? "Re-download" : "Download now"}</button>
              <button disabled={busy} className="secondary-button disabled:opacity-50" onClick={() => refInput.current?.click()}><Icon name="upload" size={14} /> Add reference FASTA</button>
              <input ref={refInput} className="hidden" type="file" accept=".fasta,.fa,.fna" onChange={(event) => { handleReferenceFile(event.target.files?.[0]); event.target.value = ""; }} />
            </div>
          </div>
          <div className="grid gap-px bg-[#e4e9ea] sm:grid-cols-2 xl:grid-cols-3">
            {ORGANISMS.map((entry) => {
              const loaded = references.find((reference) => reference.organism === entry.name);
              return (
                <div key={entry.id} className="bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <strong className="text-xs italic">{entry.name}</strong>
                    {loaded ? <a className="font-mono text-[10px] text-[#0f5d66] underline" href={`https://www.ncbi.nlm.nih.gov/nuccore/${loaded.accession}`} target="_blank" rel="noreferrer">{loaded.accession}</a> : <span className="text-[10px] text-[#8b959a]">{panel.failed.includes(entry.name) ? "unavailable" : "not loaded"}</span>}
                  </div>
                  <p className="mt-1 text-[11px] leading-4 text-[#6a7a86]">{entry.priority ? "Priority panel" : "Secondary panel"} · {ASSOCIATION_LABEL[entry.association.tier]}</p>
                </div>
              );
            })}
          </div>
          {panel.userRefs.length > 0 && <div className="border-t border-[#e4e9ea] px-5 py-3 text-xs text-[#4d5f6b]">Custom references (unverified by MICRION): {panel.userRefs.map((reference) => reference.organism).join(", ")}. <button className="font-semibold text-[#0f5d66] underline" onClick={() => panel.setUserRefs([])}>Remove</button></div>}
          {panel.failed.length > 0 && <div className="warning-note"><Icon name="warning" size={17} /><p><strong>{panel.failed.length} reference(s) could not be downloaded:</strong> {panel.failed.join(", ")}. Screening continues without them, so those organisms cannot be detected.</p></div>}
          <div className="callout m-5"><Icon name="help" size={16} /><p>Other markers (for example <em>hsp65</em>, <em>rpoB</em>, <em>erm(41)</em>) can be screened today by adding your own reference FASTA, but MICRION ships no curated marker database and does not yet report marker-specific results. See Methods.</p></div>
        </section>
      </div>
    </>
  );
}
