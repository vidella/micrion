import { useEffect, useMemo, useState } from "react";
import DataLabel from "../components/DataLabel";
import { Icon } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import { ARTICLES, LITERATURE_CHECKED_ON, type Article } from "../data/literature";
import { ORGANISMS, organismById } from "../data/organisms";
import { PROCEDURES, procedureById, type ProcedureId } from "../data/procedures";
import type { Preset } from "../navigation";

type GroupBy = "none" | "procedure" | "organism" | "infection" | "methodology" | "year";

const infectionTypes = [...new Set(ARTICLES.flatMap((a) => a.infectionTypes))];
const methodologies = [...new Set(ARTICLES.map((a) => a.methodology))];
const years = [...new Set(ARTICLES.map((a) => a.year))].sort((a, b) => b - a);

function groupKeys(article: Article, by: GroupBy): string[] {
  switch (by) {
    case "procedure": return article.procedures.length ? article.procedures.map((id) => procedureById(id).name) : ["Methods and general (no single procedure)"];
    case "organism": return article.organisms.length ? article.organisms.map((id) => organismById(id)?.name ?? id) : ["Not resolved to a panel organism"];
    case "infection": return article.infectionTypes;
    case "methodology": return [article.methodology];
    case "year": return [String(article.year)];
    default: return [""];
  }
}

export default function LibraryPage({ preset }: { preset?: Preset }) {
  const [search, setSearch] = useState("");
  const [procedure, setProcedure] = useState<"all" | ProcedureId>("all");
  const [organism, setOrganism] = useState("all");
  const [infection, setInfection] = useState("all");
  const [methodology, setMethodology] = useState("all");
  const [fromYear, setFromYear] = useState("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("none");

  useEffect(() => {
    if (!preset) return;
    setProcedure(preset.procedure ?? "all");
    setOrganism(preset.organism ?? "all");
  }, [preset]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return ARTICLES.filter((a) => {
      if (procedure !== "all" && !a.procedures.includes(procedure)) return false;
      if (organism !== "all" && !a.organisms.includes(organism)) return false;
      if (infection !== "all" && !a.infectionTypes.includes(infection as Article["infectionTypes"][number])) return false;
      if (methodology !== "all" && a.methodology !== methodology) return false;
      if (fromYear !== "all" && a.year < Number(fromYear)) return false;
      if (needle && ![a.title, a.journal, a.summary, a.authors.join(" "), ...(a.otherOrganisms ?? [])].join(" ").toLowerCase().includes(needle)) return false;
      return true;
    }).sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
  }, [search, procedure, organism, infection, methodology, fromYear]);

  const groups = useMemo(() => {
    const map = new Map<string, Article[]>();
    for (const article of filtered) for (const key of groupKeys(article, groupBy)) map.set(key, [...(map.get(key) ?? []), article]);
    const entries = [...map.entries()];
    if (groupBy === "year") entries.sort((a, b) => Number(b[0]) - Number(a[0]));
    return entries;
  }, [filtered, groupBy]);

  const reset = () => { setSearch(""); setProcedure("all"); setOrganism("all"); setInfection("all"); setMethodology("all"); setFromYear("all"); };

  return (
    <>
      <PageHeader eyebrow="Module · Research Library" title="Scientific literature" aside={<DataLabel kind="reference" />}>
        {ARTICLES.length} publications on aesthetic-procedure microbiology and the molecular markers used to identify the organisms. Each entry was checked against its PubMed, PMC, CDC or publisher record on {LITERATURE_CHECKED_ON}.
      </PageHeader>
      <div className="callout caution mb-6"><Icon name="warning" size={17} /><p><strong>Scope of this library.</strong> It is a small, hand-curated starting set, not a systematic review and not exhaustive. Summaries restate only what the abstract or record states. Fields that could not be checked are omitted rather than guessed (for example a missing DOI). The Telenti 1993 entry links to a PubMed title search because no record URL was verified. Always read the source before citing.</p></div>
      <section className="panel">
        <div className="grid gap-3 border-b border-[#e4e9ea] p-4 md:grid-cols-2 xl:grid-cols-4">
          <input className="facet md:col-span-2 xl:col-span-4" aria-label="Search the library" placeholder="Search title, authors, journal or summary" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="facet" aria-label="Procedure type" value={procedure} onChange={(e) => setProcedure(e.target.value as typeof procedure)}><option value="all">All procedures</option>{PROCEDURES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select className="facet" aria-label="Organism" value={organism} onChange={(e) => setOrganism(e.target.value)}><option value="all">All organisms</option>{ORGANISMS.filter((o) => ARTICLES.some((a) => a.organisms.includes(o.id))).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <select className="facet" aria-label="Infection type" value={infection} onChange={(e) => setInfection(e.target.value)}><option value="all">All infection types</option>{infectionTypes.map((t) => <option key={t}>{t}</option>)}</select>
          <select className="facet" aria-label="Research methodology" value={methodology} onChange={(e) => setMethodology(e.target.value)}><option value="all">All methodologies</option>{methodologies.map((t) => <option key={t}>{t}</option>)}</select>
          <select className="facet" aria-label="Published from year" value={fromYear} onChange={(e) => setFromYear(e.target.value)}><option value="all">Any year</option>{[2020, 2015, 2010, 2000].map((y) => <option key={y} value={y}>{y} or later</option>)}</select>
          <select className="facet" aria-label="Group by" value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)}>
            <option value="none">No grouping (newest first)</option><option value="procedure">Group by procedure</option><option value="organism">Group by organism</option><option value="infection">Group by infection type</option><option value="methodology">Group by methodology</option><option value="year">Group by year</option>
          </select>
          <div className="flex items-center justify-between text-xs text-[#6a7a86] xl:col-span-2"><span aria-live="polite">{filtered.length} of {ARTICLES.length} publications{groupBy !== "none" ? " · an article appears under each category it belongs to" : ""}</span><button className="font-semibold text-[#0f5d66] underline" onClick={reset}>Clear filters</button></div>
        </div>
        {!filtered.length && <div className="empty-state m-5"><Icon name="search" size={20} /><p>No publications match. The library is small; absence here does not mean nothing has been published.</p></div>}
        {groups.map(([key, items]) => (
          <div key={key || "all"}>
            {key && <h2 className="border-b border-[#e4e9ea] bg-[#f3f6f8] px-5 py-2 text-xs font-semibold uppercase tracking-wide text-[#3d505e]">{key} <span className="font-normal text-[#7a8a96]">({items.length})</span></h2>}
            <ul className="divide-y divide-[#e5eaeb]">
              {items.map((a) => (
                <li key={a.id + key} className="p-5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="tag">{a.methodology}</span>
                    {a.infectionTypes.map((t) => <span className="tag" key={t}>{t}</span>)}
                    {a.procedures.map((p) => <span className="tag" key={p}>{procedureById(p).name}</span>)}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold leading-5 text-[#0b2239]">{a.title}</h3>
                  <p className="mt-1 text-xs text-[#4d5f6b]">{a.authors.length ? a.authors.join(", ") : "Authors not recorded here"}{a.authorsNote ? ` (${a.authorsNote})` : ""}</p>
                  <p className="text-xs text-[#4d5f6b]"><em>{a.journal}</em> · {a.year}{a.citation ? ` · ${a.citation}` : ""}</p>
                  <p className="mt-2 text-xs leading-5 text-[#3d505e]">{a.summary}</p>
                  {(a.organisms.length > 0 || a.otherOrganisms?.length) && <p className="mt-2 text-[11px] text-[#5b6b7a]"><strong>Organisms:</strong> {[...a.organisms.map((id) => organismById(id)?.name), ...(a.otherOrganisms ?? [])].join("; ")}</p>}
                  <div className="mt-3 flex flex-wrap gap-4 text-[11px]">
                    {a.doi ? <a className="text-[#0f5d66] underline" href={`https://doi.org/${a.doi}`} target="_blank" rel="noreferrer">DOI {a.doi}</a> : <span className="text-[#8b959a]">DOI not recorded</span>}
                    {a.pmid && <a className="text-[#0f5d66] underline" href={`https://pubmed.ncbi.nlm.nih.gov/${a.pmid}/`} target="_blank" rel="noreferrer">PubMed {a.pmid}</a>}
                    <a className="text-[#0f5d66] underline" href={a.url} target="_blank" rel="noreferrer">{a.linkType === "search" ? "PubMed title search" : "Source record"}</a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="border-t border-[#e4e9ea] px-5 py-3 text-[11px] text-[#6a7a86]">Years present: {years.join(", ")}.</p>
      </section>
    </>
  );
}
