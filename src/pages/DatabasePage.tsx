import { Fragment, useEffect, useMemo, useState } from "react";
import DataLabel from "../components/DataLabel";
import { Icon } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import { useReferencePanel } from "../context/ReferencePanel";
import { articlesFor } from "../data/literature";
import { ASSOCIATION_LABEL, ORGANISMS, nuccoreSearchUrl, refseqTerm, taxonomySearchUrl, type OrganismGroup } from "../data/organisms";
import { PROCEDURES, procedureById, type ProcedureId } from "../data/procedures";
import type { Navigate, Preset } from "../navigation";

const GROUPS: ("All" | OrganismGroup)[] = ["All", "Nontuberculous mycobacteria", "Other priority bacteria", "Secondary panel"];

export default function DatabasePage({ navigate, preset }: { navigate: Navigate; preset?: Preset }) {
  const panel = useReferencePanel();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("All");
  const [procedure, setProcedure] = useState<"all" | "none" | ProcedureId>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!preset) return;
    if (preset.procedure) setProcedure(preset.procedure);
    if (preset.organism) {
      setOpen(preset.organism);
      setSearch("");
      setGroup("All");
      setProcedure("all");
    }
  }, [preset]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return ORGANISMS.filter((organism) => {
      if (group !== "All" && organism.group !== group) return false;
      if (procedure === "none" ? organism.association.procedures.length > 0 : procedure !== "all" && !organism.association.procedures.includes(procedure)) return false;
      if (!needle) return true;
      const haystack = [organism.name, ...organism.searchNames, organism.taxonomy.genus, organism.taxonomy.family ?? "", organism.taxonomy.phylum ?? "", organism.context].join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [search, group, procedure]);

  async function load(force: boolean) {
    setError(null);
    try {
      await panel.ensurePanel(force);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Reference download failed.");
    }
  }

  const loadedCount = panel.panelRefs.length;

  return (
    <>
      <PageHeader eyebrow="Module · Pathogen Database" title="Organism reference panel" aside={<DataLabel kind="reference" />}>
        {ORGANISMS.length} organisms: {ORGANISMS.filter((o) => o.priority).length} priority organisms for aesthetic-procedure research and {ORGANISMS.filter((o) => !o.priority).length} retained for broader coverage. Reference sequences are NCBI RefSeq records resolved live; association evidence is tiered and cited.
      </PageHeader>

      <div className="space-y-6">
        <section className="panel">
          <div className="panel-heading">
            <div><h2>Database provenance</h2><p>Where every field in this table comes from</p></div>
            <div className="flex items-center gap-2">
              <button className="secondary-button disabled:opacity-50" disabled={panel.loading !== null} onClick={() => void load(loadedCount > 0)}><Icon name="download" size={14} /> {loadedCount ? "Re-download references" : "Download reference sequences"}</button>
            </div>
          </div>
          <div className="grid gap-px bg-[#e4e9ea] md:grid-cols-3">
            <div className="bg-white p-4 text-xs leading-5 text-[#3d505e]"><strong className="block text-[#0b2239]">Reference sequences</strong>One RefSeq targeted-loci 16S rRNA record per organism, found by an NCBI Nucleotide query (shown per organism) and downloaded when you ask. Accessions are never hard-coded, so each can be checked on NCBI. Status: {loadedCount ? `${loadedCount} of ${ORGANISMS.length} loaded` : "not downloaded in this session"}.</div>
            <div className="bg-white p-4 text-xs leading-5 text-[#3d505e]"><strong className="block text-[#0b2239]">Taxonomy and clinical context</strong>Curated by the MICRION maintainers as general background. Taxonomic names change; synonyms (for example <em>Mycobacteroides</em>) are searched too. Verify against NCBI Taxonomy.</div>
            <div className="bg-white p-4 text-xs leading-5 text-[#3d505e]"><strong className="block text-[#0b2239]">Procedure associations</strong>Only from the cited literature in the Research Library (checked against PubMed/PMC/publisher records). Where no source is curated, the row says so. An organism is never presented as exclusive to a procedure.</div>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[#e4e9ea] px-5 py-3 text-[11px] text-[#4d5f6b]">
            <span><span className="tier documented">Documented association</span> species-level reports in human aesthetic-procedure complications are curated</span>
            <span><span className="tier limited">Limited evidence</span> genus-level human data or experimental-model data only</span>
            <span><span className="tier coverage">Research coverage only</span> no procedure-specific citation curated</span>
          </div>
          {panel.loading && <div className="mx-5 mb-4 rounded-lg border border-[#dfe6e8] p-3 text-xs" role="status"><div className="mb-1 flex justify-between"><span className="font-semibold">{panel.loading.stage}</span><span className="font-mono">{panel.loading.progress}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[#e9eeef]"><div className="h-full bg-[#136a73]" style={{ width: `${panel.loading.progress}%` }} /></div></div>}
          {error && <div className="warning-note"><Icon name="warning" size={17} /><p>{error}</p></div>}
          {panel.failed.length > 0 && <div className="warning-note"><Icon name="warning" size={17} /><p><strong>Could not resolve a RefSeq record for:</strong> {panel.failed.join(", ")}. Use the NCBI search link in the row to check manually.</p></div>}
        </section>

        <section className="panel">
          <div className="flex flex-col gap-3 border-b border-[#e4e9ea] p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#879398]"><Icon name="search" size={16} /></span>
              <input className="facet w-full pl-9" aria-label="Search organisms" placeholder="Search organism, genus, family or context" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <select className="facet" aria-label="Organism group" value={group} onChange={(event) => setGroup(event.target.value as typeof group)}>
              {GROUPS.map((value) => <option key={value} value={value}>{value === "All" ? "All organism groups" : value}</option>)}
            </select>
            <select className="facet" aria-label="Procedure category" value={procedure} onChange={(event) => setProcedure(event.target.value as typeof procedure)}>
              <option value="all">All procedure categories</option>
              {PROCEDURES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              <option value="none">No curated procedure association</option>
            </select>
            <span className="text-xs text-[#6a7a86]" aria-live="polite">{rows.length} of {ORGANISMS.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="dtable">
              <thead><tr><th>Organism</th><th>Group</th><th>Family</th><th>Association with aesthetic procedures</th><th>Procedures</th><th>Reference (RefSeq 16S)</th></tr></thead>
              <tbody>
                {rows.map((organism) => {
                  const loaded = panel.panelRefs.find((reference) => reference.organism === organism.name);
                  const isOpen = open === organism.id;
                  const articles = articlesFor(organism.association.articleIds);
                  return (
                    <Fragment key={organism.id}>
                      <tr className="expandable">
                        <td>
                          <button className="flex items-start gap-2 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : organism.id)}>
                            <span className={`mt-0.5 transition ${isOpen ? "rotate-90" : ""}`}><Icon name="chevron" size={14} /></span>
                            <span><strong className="italic">{organism.name}</strong>{organism.priority && <span className="tag ml-2">priority</span>}</span>
                          </button>
                        </td>
                        <td>{organism.group}</td>
                        <td>{organism.taxonomy.family ?? "—"}</td>
                        <td><span className={`tier ${organism.association.tier}`}>{ASSOCIATION_LABEL[organism.association.tier]}</span></td>
                        <td>{organism.association.procedures.length ? <div className="flex flex-wrap gap-1">{organism.association.procedures.map((id) => <span className="tag" key={id}>{procedureById(id).name}</span>)}</div> : <span className="text-[#8b959a]">none curated</span>}</td>
                        <td>{loaded ? <a className="font-mono text-[11px] text-[#0f5d66] underline" href={`https://www.ncbi.nlm.nih.gov/nuccore/${loaded.accession}`} target="_blank" rel="noreferrer">{loaded.accession}</a> : <span className="text-[#8b959a]">{panel.failed.includes(organism.name) ? "not found" : "not downloaded"}</span>}</td>
                      </tr>
                      {isOpen && (
                        <tr className="expanded">
                          <td colSpan={6}>
                            <div className="grid gap-5 p-2 text-xs leading-5 text-[#3d505e] lg:grid-cols-3">
                              <div>
                                <h3 className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#5b6b7a]">Taxonomy</h3>
                                <dl className="grid grid-cols-[84px_1fr] gap-y-0.5">
                                  {([["Domain", "Bacteria"], ["Phylum", organism.taxonomy.phylum], ["Class", organism.taxonomy.class], ["Order", organism.taxonomy.order], ["Family", organism.taxonomy.family], ["Genus", organism.taxonomy.genus]] as const).map(([label, value]) => <Fragment key={label}><dt className="text-[#7a8a96]">{label}</dt><dd>{value ?? "—"}</dd></Fragment>)}
                                </dl>
                                {organism.taxonomyNote && <p className="mt-2">{organism.taxonomyNote}</p>}
                                <p className="mt-2"><a className="text-[#0f5d66] underline" href={taxonomySearchUrl(organism.searchNames[0])} target="_blank" rel="noreferrer">NCBI Taxonomy search</a></p>
                              </div>
                              <div>
                                <h3 className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#5b6b7a]">Clinical context and association</h3>
                                <p>{organism.context}</p>
                                <p className="mt-2"><strong>Association with aesthetic procedures:</strong> {organism.association.summary}</p>
                                {organism.resolutionNote && <p className="mt-2"><strong>16S limits:</strong> {organism.resolutionNote}</p>}
                                <p className="mt-2 text-[#6a7a86]">Reported in one procedure does not mean exclusive to it.</p>
                              </div>
                              <div>
                                <h3 className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#5b6b7a]">Reference sequence and literature</h3>
                                <p><strong>Database:</strong> NCBI RefSeq (Nucleotide), targeted-loci 16S rRNA.</p>
                                <p><strong>Accession:</strong> {loaded ? <><a className="font-mono text-[#0f5d66] underline" href={`https://www.ncbi.nlm.nih.gov/nuccore/${loaded.accession}`} target="_blank" rel="noreferrer">{loaded.accession}</a> · {loaded.sequence.length.toLocaleString()} bp · resolved as “{loaded.resolvedAs ?? organism.searchNames[0]}”{loaded.retrievedAt ? ` · retrieved ${new Date(loaded.retrievedAt).toLocaleString()}` : ""}</> : "resolved when references are downloaded"}</p>
                                <p className="mt-1"><strong>Query:</strong></p>
                                <div className="mono-block mt-1">{refseqTerm(organism.searchNames[0])}</div>
                                <p className="mt-1"><a className="text-[#0f5d66] underline" href={nuccoreSearchUrl(organism.searchNames[0])} target="_blank" rel="noreferrer">Run this search on NCBI</a></p>
                                <h3 className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-wide text-[#5b6b7a]">Literature ({articles.length})</h3>
                                {articles.length ? <ul className="space-y-1">{articles.map((article) => <li key={article.id}><a className="text-[#0f5d66] underline" href={article.url} target="_blank" rel="noreferrer">{article.authors[0] ? `${article.authors[0].replace(/ [A-Z]+$/, "")} et al.` : article.journal} {article.year}</a> — {article.title}</li>)}</ul> : <p className="text-[#8b959a]">None curated for this organism.</p>}
                                {articles.length > 0 && <button className="mt-2 font-semibold text-[#0f5d66] underline" onClick={() => navigate("library", { organism: organism.id })}>Open in Research Library</button>}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && <div className="empty-state m-5"><Icon name="search" size={20} /><p>No organisms match these filters.</p></div>}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h2>Procedure categories</h2><p>Research classification. Dermal fillers are the initial focus.</p></div><DataLabel kind="reference" /></div>
          <div className="grid gap-px bg-[#e4e9ea] md:grid-cols-2 xl:grid-cols-3">
            {PROCEDURES.map((item) => (
              <div key={item.id} className="bg-white p-4 text-xs leading-5 text-[#3d505e]">
                <div className="flex items-start justify-between gap-2"><strong className="text-sm text-[#0b2239]">{item.name}</strong>{item.initialFocus && <span className="tag">initial focus</span>}</div>
                <p className="mt-1">{item.description}</p>
                <p className="mt-2"><strong>Reported organisms:</strong> {item.reportedOrganisms.map((r) => r.label).join("; ")}</p>
                <p className="mt-2 text-[#6a7a86]">{item.evidenceNote}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button className="font-semibold text-[#0f5d66] underline" onClick={() => { setProcedure(item.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Filter organisms</button>
                  <button className="font-semibold text-[#0f5d66] underline" onClick={() => navigate("library", { procedure: item.id })}>Evidence and references</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
