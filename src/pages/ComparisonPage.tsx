import { useMemo, useRef, useState } from "react";
import AlignmentView from "../components/AlignmentView";
import DataLabel from "../components/DataLabel";
import { Icon } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import TreeView from "../components/TreeView";
import { useReferencePanel } from "../context/ReferencePanel";
import { FEATURES } from "../data/features";
import { ALIGN_LIMITS, alignPair, centerStarMsa, distanceMatrices, diversitySummary, listVariants, neighborJoining, prepareSequences, type AlignMode, type DiversitySummary, type Msa, type NjResult, type PairwiseAlignment, type Variant } from "../lib/alignment";
import { parseFasta } from "../lib/bioinformatics";

type Analysis = {
  names: string[];
  msa: Msa;
  identity: number[][];
  compared: number[][];
  diversity: DiversitySummary;
  tree: NjResult;
  notes: string[];
  lengths: number[];
  sequences: string[];
};

function save(fileName: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

const shade = (value: number) => {
  if (Number.isNaN(value)) return "#fff";
  const t = Math.max(0, Math.min(1, (value - 70) / 30));
  return `rgba(15,93,102,${(0.06 + t * 0.34).toFixed(2)})`;
};

export default function ComparisonPage() {
  const panel = useReferencePanel();
  const [text, setText] = useState("");
  const [autoOrient, setAutoOrient] = useState(true);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [pairA, setPairA] = useState(0);
  const [pairB, setPairB] = useState(1);
  const [mode, setMode] = useState<AlignMode>("global");
  const fileInput = useRef<HTMLInputElement>(null);

  const pair = useMemo<{ aln: PairwiseAlignment; variants: Variant[] } | null>(() => {
    if (!analysis || pairA === pairB || !analysis.sequences[pairA] || !analysis.sequences[pairB]) return null;
    const aln = alignPair(analysis.sequences[pairA], analysis.sequences[pairB], { mode });
    return { aln, variants: listVariants(aln) };
  }, [analysis, pairA, pairB, mode]);

  async function run(source: string) {
    setError(null);
    setRunning(true);
    setAnalysis(null);
    await new Promise((resolve) => setTimeout(resolve, 20));
    try {
      const records = parseFasta(source);
      if (!records.length) throw new Error("No FASTA records found. Each sequence needs a '>' header line.");
      const prepared = prepareSequences(records.map((r) => ({ id: r.id, sequence: r.sequence })), { autoOrient });
      const msa = centerStarMsa(prepared.inputs);
      const matrices = distanceMatrices(msa.aligned);
      const tree = neighborJoining(msa.ids, matrices.jc);
      setAnalysis({
        names: msa.ids,
        msa,
        identity: matrices.identityPercent,
        compared: matrices.compared,
        diversity: diversitySummary(msa.aligned),
        tree,
        notes: prepared.notes,
        lengths: prepared.inputs.map((i) => i.sequence.length),
        sequences: prepared.inputs.map((i) => i.sequence),
      });
      setPairA(0);
      setPairB(1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Comparison failed.");
    } finally {
      setRunning(false);
    }
  }

  async function addFile(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("Sequence comparison accepts files up to 5 MB (at most 12 sequences of up to 3,000 bases).");
    const content = await file.text();
    setText((current) => (current ? current.trimEnd() + "\n" : "") + content);
  }

  function addReferences() {
    const fasta = panel.panelRefs.map((r) => `>${r.organism.replace(/\s+/g, "_")}|${r.accession}\n${r.sequence}`).join("\n");
    setText((current) => (current ? current.trimEnd() + "\n" : "") + fasta + "\n");
  }

  const hasText = text.trim().length > 0;
  const d = analysis?.diversity;
  const planned = FEATURES.filter((f) => f.module === "Genomic Comparison" && f.status === "planned");

  return (
    <>
      <PageHeader eyebrow="Module · Genomic Comparison" title="Compare microbial sequences" aside={<DataLabel kind="observed" />}>
        Align a handful of short sequences (for example 16S or other marker genes), compare identity, list variants, summarise diversity and draw an exploratory distance tree. Everything is computed from the sequences you provide; there are no example results.
      </PageHeader>
      <div className="space-y-6">
        <section className="panel">
          <div className="panel-heading"><div><h2>1. Sequences</h2><p>FASTA, {ALIGN_LIMITS.minSequences}–{ALIGN_LIMITS.maxSequences} sequences, up to {ALIGN_LIMITS.maxLength.toLocaleString()} bases each</p></div></div>
          <div className="p-5">
            <label htmlFor="cmp-text" className="mb-2 block text-xs font-semibold">Paste FASTA</label>
            <textarea id="cmp-text" className="field min-h-[170px] w-full font-mono text-[11px]" spellCheck={false} placeholder={">sequence_1\nACGT...\n>sequence_2\nACGT..."} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button className="secondary-button" onClick={() => fileInput.current?.click()}><Icon name="upload" size={14} /> Add FASTA file</button>
              <input ref={fileInput} type="file" className="hidden" accept=".fasta,.fa,.fna,.txt" onChange={(e) => { void addFile(e.target.files?.[0]); e.target.value = ""; }} />
              <button className="secondary-button disabled:opacity-50" disabled={!panel.panelRefs.length} title={panel.panelRefs.length ? "" : "Download the reference sequences in the Pathogen Database or Sequence Analysis module first"} onClick={addReferences}><Icon name="database" size={14} /> Add downloaded RefSeq 16S references ({panel.panelRefs.length})</button>
              <button className="text-xs font-semibold text-[#0f5d66] underline" onClick={() => { setText(""); setAnalysis(null); setError(null); }}>Clear</button>
              <label className="ml-auto flex items-center gap-2 text-xs"><input type="checkbox" checked={autoOrient} onChange={(e) => setAutoOrient(e.target.checked)} /> Auto-orient to first sequence</label>
              <button className="primary-button disabled:opacity-60" disabled={!hasText || running} onClick={() => void run(text)}><Icon name="activity" size={16} /> {running ? "Aligning…" : "Compare sequences"}</button>
            </div>
            {panel.panelRefs.length > ALIGN_LIMITS.maxSequences && <p className="mt-2 text-[11px] text-[#6a7a86]">The full panel has more than {ALIGN_LIMITS.maxSequences} sequences. Delete some FASTA records from the box before comparing.</p>}
            {error && <div className="mt-3 flex gap-3 rounded-lg border border-[#efd2cc] bg-[#fff7f5] px-3.5 py-3 text-xs text-[#9a3f33]" role="alert"><Icon name="warning" size={16} /><span>{error}</span></div>}
          </div>
        </section>

        {analysis && d && (
          <>
            <section className="panel">
              <div className="panel-heading"><div><h2>2. Alignment summary and diversity</h2><p>{analysis.names.length} sequences · {analysis.msa.method} multiple alignment</p></div><DataLabel kind="observed" /></div>
              <div className="grid grid-cols-2 border-b border-[#e4e9ea] lg:grid-cols-5">
                {[
                  ["Alignment length", d.alignmentLength.toLocaleString(), `${analysis.lengths.map((l) => l.toLocaleString()).join(" / ")} bp input`],
                  ["Identical columns", d.conservedColumns.toLocaleString(), `${((d.conservedColumns / d.alignmentLength) * 100).toFixed(1)}% of columns, gap-free`],
                  ["Variable columns", d.variableColumns.toLocaleString(), "≥ 2 different bases"],
                  ["Columns with gaps", d.columnsWithGaps.toLocaleString(), "insertions/deletions or length differences"],
                  ["Mean pairwise p-distance", Number.isNaN(d.meanPairwiseP) ? "n/a" : d.meanPairwiseP.toFixed(4), `range ${Number.isNaN(d.minPairwiseP) ? "n/a" : d.minPairwiseP.toFixed(4)}–${Number.isNaN(d.maxPairwiseP) ? "n/a" : d.maxPairwiseP.toFixed(4)}`],
                ].map(([label, value, note]) => <div className="metric-block" key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>)}
              </div>
              {analysis.notes.length > 0 && <div className="warning-note"><Icon name="warning" size={17} /><div>{analysis.notes.map((n) => <p key={n}>{n}</p>)}</div></div>}
              <p className="px-5 py-3 text-[11px] leading-5 text-[#5b6b7a]">Diversity here describes only the sequences you supplied, not a population. Differences in sequence length are counted as gaps and are excluded from distances. Mean p-distance is differences per compared site.</p>
            </section>

            <section className="panel">
              <div className="panel-heading"><div><h2>3. Sequence identity matrix</h2><p>Percent identity over sites where both sequences have a base in the multiple alignment (gaps excluded)</p></div><button className="secondary-button" onClick={() => save("micrion-identity-matrix.csv", "text/csv", ["sequence," + analysis.names.join(","), ...analysis.names.map((n, i) => n + "," + analysis.identity[i].map((v) => (Number.isNaN(v) ? "" : v.toFixed(2))).join(","))].join("\n"))}><Icon name="download" size={14} /> CSV</button></div>
              <div className="overflow-x-auto p-5">
                <table className="matrix">
                  <thead><tr><th /> {analysis.names.map((n) => <th key={n}>{n}</th>)}</tr></thead>
                  <tbody>{analysis.names.map((n, i) => <tr key={n}><th>{n}</th>{analysis.identity[i].map((v, j) => <td key={j} style={{ background: i === j ? "#f3f6f8" : shade(v) }} title={i === j ? "" : `${analysis.compared[i][j].toLocaleString()} sites compared`}>{i === j ? "—" : Number.isNaN(v) ? "n/a" : v.toFixed(2)}</td>)}</tr>)}</tbody>
                </table>
                <p className="mt-3 text-[11px] leading-5 text-[#5b6b7a]">High identity in a short marker gene does not prove two sequences are the same species, and thresholds such as 97% for 16S are conventions, not species definitions. Hover a cell for the number of compared sites.</p>
              </div>
            </section>

            <section className="panel">
              <div className="panel-heading"><div><h2>4. Pairwise alignment and variants</h2><p>Global Needleman-Wunsch (match +2, mismatch −3, gap −4)</p></div><DataLabel kind="observed" /></div>
              <div className="flex flex-wrap items-center gap-3 border-b border-[#e4e9ea] p-4 text-xs">
                <label>Reference (A) <select className="facet ml-1" value={pairA} onChange={(e) => setPairA(Number(e.target.value))}>{analysis.names.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
                <label>Query (B) <select className="facet ml-1" value={pairB} onChange={(e) => setPairB(Number(e.target.value))}>{analysis.names.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
                <label>Mode <select className="facet ml-1" value={mode} onChange={(e) => setMode(e.target.value as AlignMode)}><option value="global">Global (end gaps penalised)</option><option value="overlap">Overlap (free end gaps, for fragments)</option></select></label>
              </div>
              {pair ? (
                <div className="p-5">
                  <div className="mb-4 grid grid-cols-2 gap-px bg-[#e4e9ea] sm:grid-cols-5">
                    {[["Identity", `${pair.aln.identityPercent.toFixed(2)}%`], ["Identity excl. gaps", `${pair.aln.ungappedIdentityPercent.toFixed(2)}%`], ["Mismatches", String(pair.aln.mismatches)], ["Gap columns", String(pair.aln.gapColumns)], ["Columns compared", pair.aln.comparedColumns.toLocaleString()]].map(([l, v]) => <div className="bg-white p-3" key={l}><div className="text-[10px] uppercase tracking-wide text-[#6a7a86]">{l}</div><div className="font-mono text-sm font-semibold">{v}</div></div>)}
                  </div>
                  <div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-semibold">{pair.variants.length} variant{pair.variants.length === 1 ? "" : "s"} in B relative to A</h3>{pair.variants.length > 0 && <button className="secondary-button" onClick={() => save("micrion-variants.csv", "text/csv", ["type,position_A,position_B,ref,alt,length", ...pair.variants.map((v) => [v.type, v.positionA, v.positionB, v.refAllele, v.altAllele, v.length].join(","))].join("\n"))}><Icon name="download" size={14} /> CSV</button>}</div>
                  {pair.variants.length > 0 && <div className="max-h-64 overflow-auto rounded border border-[#e4e9ea]"><table className="dtable"><thead><tr><th>Type</th><th>Pos. in A</th><th>Pos. in B</th><th>A</th><th>B</th><th>Length</th></tr></thead><tbody>{pair.variants.slice(0, 300).map((v, i) => <tr key={i}><td>{v.type}</td><td className="font-mono">{v.positionA}</td><td className="font-mono">{v.positionB}</td><td className="font-mono">{v.refAllele}</td><td className="font-mono">{v.altAllele}</td><td className="font-mono">{v.length}</td></tr>)}</tbody></table></div>}
                  {pair.variants.length > 300 && <p className="mt-1 text-[11px] text-[#6a7a86]">Showing the first 300 of {pair.variants.length}; download the CSV for all.</p>}
                  <p className="mt-3 text-[11px] leading-5 text-[#5b6b7a]">Variants are differences between these two sequences as aligned. They are not annotated, not checked against a reference genome, and cannot show a variant's biological or clinical effect. Positions are 1-based within each sequence; adjacent gap columns are merged into one insertion or deletion.</p>
                </div>
              ) : <p className="p-5 text-xs text-[#6a7a86]">Choose two different sequences.</p>}
            </section>

            <section className="panel">
              <div className="panel-heading"><div><h2>5. Multiple sequence alignment</h2><p>Center-star method; highlighted bases differ from the first sequence, * marks identical gap-free columns</p></div><button className="secondary-button" onClick={() => save("micrion-alignment.fasta", "text/plain", analysis.names.map((n, i) => `>${n}\n${analysis.msa.aligned[i]}`).join("\n") + "\n")}><Icon name="download" size={14} /> Aligned FASTA</button></div>
              <div className="p-5"><AlignmentView names={analysis.names} rows={analysis.msa.aligned} reference={0} /></div>
              <p className="px-5 pb-4 text-[11px] leading-5 text-[#5b6b7a]">The center-star method is an approximation that depends on which sequence is chosen as the center ({analysis.names[analysis.msa.centerIndex]}). It is adequate for a few closely related short sequences but is not an optimal or curated alignment.</p>
            </section>

            <section className="panel">
              <div className="panel-heading"><div><h2>6. Neighbour-joining tree</h2><p>Jukes-Cantor distances from the alignment; exploratory</p></div><button className="secondary-button" onClick={() => save("micrion-tree.nwk", "text/plain", analysis.tree.newick + "\n")}><Icon name="download" size={14} /> Newick</button></div>
              <div className="p-5">
                <TreeView root={analysis.tree.root} />
                <div className="mono-block mt-3">{analysis.tree.newick}</div>
                {(analysis.tree.saturated || analysis.tree.negativeBranchesClamped > 0) && <div className="callout caution mt-3"><Icon name="warning" size={16} /><p>{analysis.tree.saturated ? "Some sequences are too divergent for a Jukes-Cantor distance (saturated); a fixed large distance was used. " : ""}{analysis.tree.negativeBranchesClamped > 0 ? `${analysis.tree.negativeBranchesClamped} negative branch length(s) from the method were set to zero.` : ""}</p></div>}
                <p className="mt-3 text-[11px] leading-5 text-[#5b6b7a]">This is a distance tree with no bootstrap or other support values and no outgroup rooting; the drawn root is the midpoint of the last join and has no biological meaning. Short marker genes such as 16S resolve closely related species poorly, so branching among near-identical sequences should not be interpreted as evolutionary relationships or as transmission links.</p>
              </div>
            </section>
          </>
        )}

        <section className="panel">
          <div className="panel-heading"><div><h2>Planned capabilities</h2><p>Not implemented. No results are produced for these.</p></div><DataLabel kind="planned" /></div>
          <ul className="grid gap-px bg-[#e4e9ea] md:grid-cols-3">
            {planned.map((f) => <li key={f.id} className="bg-white p-4 text-xs leading-5 text-[#5b6b7a]"><strong className="block text-[#26383f]">{f.name}</strong>{f.note}</li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
