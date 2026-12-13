import { useState } from "react";
import DataLabel from "../components/DataLabel";
import { Icon } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import { ORGANISMS } from "../data/organisms";
import { organismSraTerms, retrieveDataset, searchSra, sraSearchUrl, type DatasetMetadata, type SraSearchResult } from "../lib/publicData";

const databases = [
  { code: "SRA", name: "NCBI Sequence Read Archive", desc: "Primary archive for high-throughput sequencing data, including raw reads and alignment information.", site: "https://www.ncbi.nlm.nih.gov/sra/", api: "https://www.ncbi.nlm.nih.gov/sra/docs/sra-cloud-based/", accessions: "Run accessions begin SRR, experiments SRX, BioProjects PRJNA.", tone: "cyan" },
  { code: "ENA", name: "European Nucleotide Archive", desc: "Open repository for nucleotide sequencing information, from raw reads to assembled sequences and annotation.", site: "https://www.ebi.ac.uk/ena/", api: "https://ena-docs.readthedocs.io/en/latest/retrieval/programmatic-access.html", accessions: "Runs ERR, experiments ERX, studies PRJEB. ENA also mirrors SRA and DDBJ records.", tone: "violet" },
  { code: "GEO", name: "NCBI Gene Expression Omnibus", desc: "Functional genomics repository supporting array- and sequence-based gene expression studies.", site: "https://www.ncbi.nlm.nih.gov/geo/", api: "https://www.ncbi.nlm.nih.gov/geo/info/geo_paccess.html", accessions: "Series records use GSE accessions; samples use GSM. Many GEO series are expression studies without microbial reads.", tone: "amber" },
];

const priority = ORGANISMS.filter((o) => o.priority);
const fmt = (n?: number) => (n === undefined ? "Not reported" : n.toLocaleString());
const bytes = (n?: number) => (n === undefined ? "" : n > 1e9 ? `${(n / 1e9).toFixed(2)} GB` : `${(n / 1e6).toFixed(1)} MB`);

export default function PublicDataPage() {
  const [query, setQuery] = useState("");
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "info"; text: string } | null>(null);
  const [dataset, setDataset] = useState<DatasetMetadata | null>(null);
  const [history, setHistory] = useState<DatasetMetadata[]>([]);
  const [term, setTerm] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [search, setSearch] = useState<SraSearchResult | null>(null);

  async function lookup(value = query) {
    const accession = value.trim();
    setMessage(null);
    if (!accession) return setMessage({ type: "error", text: "Enter an accession (SRR, ERR, DRR, SRX, ERX, DRX, PRJNA, PRJEB, PRJDB, GSE) or a URL that contains one." });
    setRunning(true);
    try {
      const result = await retrieveDataset(accession);
      setDataset(result);
      setQuery(result.accession);
      setHistory((items) => [result, ...items.filter((i) => i.accession !== result.accession)]);
      setMessage({ type: "info", text: `Metadata retrieved from ${result.provenance}. Fields the source does not provide are shown as "Not reported". No sequencing files were downloaded.` });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Metadata retrieval failed." });
    } finally {
      setRunning(false);
    }
  }

  async function runSearch() {
    setSearchError(null);
    setSearching(true);
    try {
      setSearch(await searchSra(term));
    } catch (error) {
      setSearch(null);
      setSearchError(error instanceof Error ? error.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }

  const rows: [string, string | undefined][] = dataset
    ? [
        ["Record type", dataset.accessionType], ["Accession", dataset.accession], ["Study / BioProject", dataset.studyAccession], ["Experiment", dataset.experimentAccession], ["Run", dataset.runAccession],
        ["Runs in record", dataset.runCount !== undefined ? dataset.runCount.toLocaleString() : undefined], ["Organism", dataset.organism], ["Taxonomy ID", dataset.taxId], ["Sample", dataset.sample], ["Sample accession", dataset.sampleAccession],
        ["BioSample", dataset.bioSample], ["Isolation source", dataset.isolationSource], ["Country", dataset.country], ["Collection date", dataset.collectionDate], ["Platform", dataset.platform], ["Instrument", dataset.instrumentModel],
        ["Library strategy", dataset.libraryStrategy], ["Library source", dataset.librarySource], ["Library layout", dataset.libraryLayout], ["Reads (spots)", dataset.readCount !== undefined ? fmt(dataset.readCount) : undefined], ["Bases", dataset.baseCount !== undefined ? fmt(dataset.baseCount) : undefined], ["Submitting centre", dataset.center],
      ]
    : [];

  return (
    <>
      <PageHeader eyebrow="Module · Public Sequencing Data" title="Public sequencing datasets" aside={<DataLabel kind="reference" />}>
        Look up metadata for public SRA, ENA and GEO records, or search SRA by organism. MICRION retrieves <strong>metadata only</strong>; it never downloads sequencing files.
      </PageHeader>
      <div className="callout mb-6"><Icon name="help" size={16} /><p><strong>Metadata is not data.</strong> A record showing here means a description exists in a public archive. To analyse reads you must obtain the FASTQ yourself (for example with the SRA Toolkit or from ENA), check its licence and study design, then provide it in Sequence Analysis. Archive records are not curated for aesthetic-procedure relevance or quality.</p></div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <section className="panel">
            <div className="panel-heading"><div><h2>Look up an accession</h2><p>Metadata for one record</p></div></div>
            <div className="p-5">
              <label className="mb-2 block text-xs font-semibold text-[#34464e]" htmlFor="accession">Accession or public URL</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#879398]"><Icon name="search" size={17} /></span>
                  <input id="accession" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void lookup()} className="field pl-10" placeholder="e.g. PRJNA123456, SRR1234567, ERX123456, GSE12345" />
                </div>
                <button disabled={running} onClick={() => void lookup()} className="primary-button disabled:cursor-wait disabled:opacity-60"><Icon name="search" size={16} /> {running ? "Retrieving…" : "Retrieve metadata"}</button>
              </div>
              <p className="mt-2 text-[11px] text-[#7a878c]">Uses NCBI E-utilities and the ENA Portal API. SRA-style accessions try NCBI first and fall back to ENA. Availability and rate limits are controlled by those services.</p>
              {message && <div className={`mt-4 flex gap-3 rounded-lg border px-3.5 py-3 text-xs leading-5 ${message.type === "error" ? "border-[#efd2cc] bg-[#fff7f5] text-[#9a3f33]" : "border-[#cce2df] bg-[#f3faf8] text-[#376b65]"}`} role={message.type === "error" ? "alert" : "status"}><Icon name={message.type === "error" ? "warning" : "check"} size={16} /><span>{message.text}</span></div>}
            </div>
          </section>

          {dataset && (
            <section className="panel">
              <div className="panel-heading"><div><h2>{dataset.title}</h2><p>{dataset.source} · retrieved {new Date(dataset.retrievedAt).toLocaleString()}</p></div><DataLabel kind="reference" /></div>
              <div className={`mx-5 mt-5 rounded-lg border px-4 py-3 text-xs leading-5 ${dataset.availability.status === "files-listed" || dataset.availability.status === "runs-public" ? "border-[#cce2df] bg-[#f3faf8] text-[#2f5f59]" : "border-[#e6d9b0] bg-[#fffaf0] text-[#6c5524]"}`}>
                <strong>Dataset availability:</strong> {dataset.availability.status === "files-listed" ? "File locations listed" : dataset.availability.status === "runs-public" ? "Runs marked public" : "Metadata only"}. {dataset.availability.detail}
              </div>
              <dl className="grid sm:grid-cols-2 xl:grid-cols-3">{rows.filter(([, v]) => v !== undefined && v !== "").map(([label, value]) => <div key={label} className="metadata-cell"><dt>{label}</dt><dd>{value}</dd></div>)}<div className="metadata-cell sm:col-span-2 xl:col-span-3"><dt>Publication</dt><dd>{dataset.publication}</dd></div></dl>
              {rows.some(([, v]) => v === undefined || v === "") && <p className="px-5 pb-3 text-[11px] text-[#6a7a86]">Fields this source did not return are hidden, not guessed. Open the source record for the full description.</p>}
              {dataset.files && (
                <div className="border-t border-[#e4e9ea] px-5 py-4"><h3 className="mb-1 text-xs font-semibold">FASTQ locations listed by ENA (text only; MICRION does not fetch them)</h3><ul className="space-y-1">{dataset.files.map((f) => <li key={f.url} className="break-all font-mono text-[11px] text-[#3d505e]">{f.url} {f.bytes ? <span className="text-[#7a8a96]">({bytes(f.bytes)})</span> : null}</li>)}</ul></div>
              )}
              <div className="flex flex-wrap justify-end gap-2 border-t border-[#e4e9ea] bg-[#fafbfb] px-5 py-3"><span className="mr-auto self-center text-[11px] text-[#6a7a86]">Provenance: {dataset.provenance}</span><a className="secondary-button" href={dataset.sourceUrl} target="_blank" rel="noreferrer"><Icon name="link" size={14} /> Open source record</a></div>
            </section>
          )}

          <section className="panel">
            <div className="panel-heading"><div><h2>Search SRA</h2><p>NCBI Entrez query against the SRA experiment database</p></div><DataLabel kind="reference" /></div>
            <div className="p-5">
              <div className="mb-3 flex flex-wrap gap-2">
                {priority.map((o) => <div key={o.id} className="flex items-center gap-1 text-[11px]"><em className="text-[#3d505e]">{o.name.replace("Mycobacterium abscessus complex", "M. abscessus")}</em>{organismSraTerms(o.searchNames).map((p) => <button key={p.label} className="tag cursor-pointer hover:border-[#2a7f85]" onClick={() => setTerm(p.term)}>{p.label.includes("16S") ? "16S" : "WGS"}</button>)}</div>)}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input className="field flex-1 font-mono text-[11px]" aria-label="Entrez search term" placeholder={'("Mycobacterium abscessus"[Organism]) AND AMPLICON[Strategy]'} value={term} onChange={(e) => setTerm(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void runSearch()} />
                <button disabled={searching} onClick={() => void runSearch()} className="primary-button disabled:opacity-60"><Icon name="search" size={16} /> {searching ? "Searching…" : "Search SRA"}</button>
              </div>
              <p className="mt-2 text-[11px] text-[#7a878c]">Organism presets include taxonomic synonyms. Presets are unvalidated starting points and say nothing about whether a study concerns aesthetic procedures.</p>
              {searchError && <div className="mt-3 flex gap-3 rounded-lg border border-[#efd2cc] bg-[#fff7f5] px-3.5 py-3 text-xs text-[#9a3f33]" role="alert"><Icon name="warning" size={16} /><span>{searchError}</span></div>}
            </div>
            {search && (
              <div className="border-t border-[#e4e9ea]">
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"><span><strong>{search.total.toLocaleString()}</strong> SRA experiment record(s) match; showing {search.shown}.</span><a className="text-[#0f5d66] underline" href={search.searchUrl} target="_blank" rel="noreferrer">Open full search on NCBI</a></div>
                {search.items.length > 0 && <div className="overflow-x-auto"><table className="dtable"><thead><tr><th>Experiment</th><th>Title</th><th>Organism</th><th>Platform</th><th>Strategy</th><th>Layout</th><th>BioProject</th><th /></tr></thead><tbody>{search.items.map((i) => <tr key={i.uid}><td className="font-mono">{i.experiment}</td><td className="max-w-[260px]">{i.title}</td><td className="italic">{i.organism}</td><td>{i.platform}</td><td>{i.strategy}</td><td>{i.layout}</td><td className="font-mono">{i.bioProject}</td><td><button className="font-semibold text-[#0f5d66] underline" onClick={() => void lookup(i.experiment)}>Details</button></td></tr>)}</tbody></table></div>}
                {search.total === 0 && <p className="px-5 pb-4 text-xs text-[#6a7a86]">No records. Try a synonym, or remove the strategy filter. <a className="text-[#0f5d66] underline" href={sraSearchUrl(search.term)} target="_blank" rel="noreferrer">Check on NCBI</a>.</p>}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-heading"><div><h2>Supported public databases</h2><p>Where sequencing data lives and how to find accessions.</p></div></div>
            <div className="divide-y divide-[#e5eaeb]">
              {databases.map((db) => (
                <details key={db.code} className="database-row group">
                  <summary><span className={`database-mark ${db.tone}`}>{db.code}</span><span className="min-w-0 flex-1"><strong>{db.name}</strong><small>{db.desc}</small></span><span className="chevron"><Icon name="chevron" size={16} /></span></summary>
                  <div className="db-details"><p><strong>Finding accessions</strong>{db.accessions}</p><div className="flex flex-wrap gap-2"><a href={db.site} target="_blank" rel="noreferrer"><Icon name="link" size={13} /> Official website</a><a href={db.api} target="_blank" rel="noreferrer"><Icon name="file" size={13} /> API documentation</a></div></div>
                </details>
              ))}
            </div>
          </section>
        </div>
        <aside>
          <section className="panel">
            <div className="panel-heading compact"><div><h2>This session</h2><p>Lookups you have made</p></div><Icon name="history" size={18} /></div>
            {history.length ? <div className="divide-y divide-[#e5eaeb]">{history.map((item) => <button key={item.accession} onClick={() => setDataset(item)} className="block w-full p-4 text-left transition hover:bg-[#fafcfc]"><p className="font-mono text-[11px] font-semibold text-[#0f5d66]">{item.accession}</p><p className="mt-1 truncate text-xs font-semibold text-[#27383f]">{item.title}</p><p className="mt-1 text-[10px] text-[#7d898e]">{item.source}</p></button>)}</div> : <p className="p-5 text-xs leading-5 text-[#7a878c]">Nothing yet. History lives only in this browser tab.</p>}
          </section>
        </aside>
      </div>
    </>
  );
}
