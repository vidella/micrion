/**
 * Public sequencing-data metadata (NCBI SRA / GEO, ENA). Everything here retrieves METADATA only.
 * MICRION never downloads sequencing files; where ENA lists FASTQ locations they are shown as text.
 */

export type DatasetMetadata = {
  accession: string;
  /** What kind of record the accession points to. */
  accessionType: string;
  organism: string;
  sample: string;
  technology: string;
  title: string;
  source: string;
  publication: string;
  sourceUrl: string;
  retrievedAt: string;
  recordType: "live" | "local" | "demonstration";
  provenance: string;
  studyAccession?: string;
  experimentAccession?: string;
  runAccession?: string;
  sampleAccession?: string;
  bioSample?: string;
  taxId?: string;
  libraryStrategy?: string;
  librarySource?: string;
  libraryLayout?: string;
  platform?: string;
  instrumentModel?: string;
  center?: string;
  country?: string;
  collectionDate?: string;
  isolationSource?: string;
  readCount?: number;
  baseCount?: number;
  runCount?: number;
  /** FASTQ locations as listed by ENA. Metadata only: MICRION does not fetch them. */
  files?: { url: string; bytes?: number }[];
  availability: { status: "files-listed" | "runs-public" | "metadata-only" | "unknown"; detail: string };
};

/* ---------------------------------------------------------------- transport */

function withTimeout(ms = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timeout) };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function getText(url: string, accept = "application/json") {
  const timeout = withTimeout();
  try {
    const response = await fetch(url, { signal: timeout.signal, headers: { Accept: accept } });
    if (response.status === 429) throw new HttpError(429, "The public database rate limit was reached. Wait a few seconds and try again.");
    if (!response.ok) throw new HttpError(response.status, `Public service returned HTTP ${response.status}.`);
    return await response.text();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("The public database did not respond within 15 seconds.");
    if (error instanceof TypeError) throw new Error("The public service could not be reached from this browser. It may be unavailable or may block cross-origin requests.");
    throw error;
  } finally {
    timeout.done();
  }
}

const getJson = async (url: string) => JSON.parse(await getText(url)) as unknown;

/* ---------------------------------------------------------------- accessions */

export const ACCESSION_PATTERN = /\b((?:SRR|ERR|DRR|SRX|ERX|DRX|PRJNA|PRJEB|PRJDB|GSE)\d+)\b/;

export function extractAccession(input: string) {
  const match = input.trim().toUpperCase().match(ACCESSION_PATTERN);
  if (!match) throw new Error("No supported accession was found. Use SRR/ERR/DRR, SRX/ERX/DRX, PRJNA/PRJEB/PRJDB, or GSE.");
  return match[1];
}

export function accessionType(accession: string) {
  if (/^(SRR|ERR|DRR)/.test(accession)) return "Sequencing run";
  if (/^(SRX|ERX|DRX)/.test(accession)) return "Experiment";
  if (/^PRJ/.test(accession)) return "BioProject / study";
  if (/^GSE/.test(accession)) return "GEO series";
  return "Record";
}

/* ------------------------------------------------------------ XML helpers (no DOM needed) */

const decode = (value: string) => value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export function xmlText(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return match ? decode(match[1].replace(/<[^>]+>/g, "").trim()) : "";
}

export function xmlAttr(xml: string, tag: string, attribute: string) {
  const element = xml.match(new RegExp(`<${tag}(\\s[^>]*)?/?>`));
  if (!element || !element[1]) return "";
  const attr = element[1].match(new RegExp(`\\b${attribute}="([^"]*)"`));
  return attr ? decode(attr[1].trim()) : "";
}

/** Parses the `expxml` + `runs` fields of an NCBI SRA esummary record. Pure function, unit tested. */
export function parseSraSummary(expxml: string, runsXml = "") {
  const instrumentModel = xmlAttr(expxml, "Platform", "instrument_model") || xmlText(expxml, "Instrument");
  const platformName = xmlText(expxml, "Platform");
  const layout = /<LIBRARY_LAYOUT>\s*<PAIRED/.test(expxml) ? "PAIRED" : /<LIBRARY_LAYOUT>\s*<SINGLE/.test(expxml) ? "SINGLE" : "";
  const runAccessions = [...runsXml.matchAll(/<Run\b[^>]*\bacc="([^"]+)"/g)].map((match) => match[1]);
  const publicRuns = [...runsXml.matchAll(/<Run\b[^>]*>/g)].filter((match) => /is_public="true"/.test(match[0])).length;
  const totalSpots = Number(xmlAttr(expxml, "Statistics", "total_spots")) || undefined;
  const totalBases = Number(xmlAttr(expxml, "Statistics", "total_bases")) || undefined;
  return {
    title: xmlText(expxml, "Title"),
    organism: xmlAttr(expxml, "Organism", "ScientificName"),
    taxId: xmlAttr(expxml, "Organism", "taxid"),
    experiment: xmlAttr(expxml, "Experiment", "acc"),
    experimentName: xmlAttr(expxml, "Experiment", "name"),
    study: xmlAttr(expxml, "Study", "acc"),
    studyName: xmlAttr(expxml, "Study", "name"),
    sample: xmlAttr(expxml, "Sample", "acc"),
    sampleName: xmlAttr(expxml, "Sample", "name"),
    center: xmlAttr(expxml, "Submitter", "center_name"),
    platform: platformName,
    instrumentModel,
    libraryName: xmlText(expxml, "LIBRARY_NAME"),
    libraryStrategy: xmlText(expxml, "LIBRARY_STRATEGY"),
    librarySource: xmlText(expxml, "LIBRARY_SOURCE"),
    libraryLayout: layout,
    bioProject: xmlText(expxml, "Bioproject"),
    bioSample: xmlText(expxml, "Biosample"),
    spots: totalSpots,
    bases: totalBases,
    runAccessions,
    publicRuns,
  };
}

/* ------------------------------------------------------------------ NCBI SRA */

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

async function fetchNcbiSra(accession: string): Promise<DatasetMetadata> {
  const search = (await getJson(`${EUTILS}/esearch.fcgi?db=sra&retmode=json&retmax=1&term=${encodeURIComponent(`${accession}[ACCN]`)}`)) as { esearchresult?: { idlist?: string[] } };
  const uid = search.esearchresult?.idlist?.[0];
  if (!uid) throw new HttpError(404, `NCBI SRA has no public record for ${accession}.`);
  const summary = (await getJson(`${EUTILS}/esummary.fcgi?db=sra&retmode=json&id=${uid}`)) as { result?: Record<string, unknown> };
  const record = summary.result?.[uid] as Record<string, string> | undefined;
  if (!record?.expxml) throw new Error(`NCBI SRA returned an incomplete record for ${accession}.`);
  const parsed = parseSraSummary(record.expxml, record.runs || "");
  const technology = [parsed.platform, parsed.instrumentModel].filter((value, index, values) => value && values.indexOf(value) === index).join(" — ");
  return {
    accession,
    accessionType: accessionType(accession),
    organism: parsed.organism || "Not reported",
    sample: parsed.sampleName || parsed.libraryName || [parsed.librarySource, parsed.libraryStrategy].filter(Boolean).join(" / ") || "Not reported",
    technology: technology || "Not reported",
    title: parsed.title || parsed.studyName || parsed.experimentName || "Untitled public study",
    source: "NCBI Sequence Read Archive",
    publication: "See source record for linked publications",
    sourceUrl: `https://www.ncbi.nlm.nih.gov/sra/?term=${accession}`,
    retrievedAt: new Date().toISOString(),
    recordType: "live",
    provenance: "NCBI E-utilities: SRA esearch + esummary",
    studyAccession: parsed.bioProject || parsed.study || undefined,
    experimentAccession: parsed.experiment || undefined,
    runAccession: parsed.runAccessions[0],
    sampleAccession: parsed.sample || undefined,
    bioSample: parsed.bioSample || undefined,
    taxId: parsed.taxId || undefined,
    libraryStrategy: parsed.libraryStrategy || undefined,
    librarySource: parsed.librarySource || undefined,
    libraryLayout: parsed.libraryLayout || undefined,
    platform: parsed.platform || undefined,
    instrumentModel: parsed.instrumentModel || undefined,
    center: parsed.center || undefined,
    readCount: parsed.spots,
    baseCount: parsed.bases,
    runCount: parsed.runAccessions.length || undefined,
    availability: parsed.publicRuns
      ? { status: "runs-public", detail: `${parsed.publicRuns} run(s) marked public in SRA. Reads must be obtained separately (SRA Toolkit, or the ENA mirror); MICRION does not download them.` }
      : { status: "metadata-only", detail: "SRA metadata retrieved. Run availability was not stated in the summary; check the source record." },
  };
}

/* ------------------------------------------------------------------------ GEO */

async function fetchGeo(accession: string): Promise<DatasetMetadata> {
  const search = (await getJson(`${EUTILS}/esearch.fcgi?db=gds&retmode=json&term=${encodeURIComponent(`${accession}[ACCN]`)}`)) as { esearchresult?: { idlist?: string[] } };
  const uid = search.esearchresult?.idlist?.[0];
  if (!uid) throw new Error(`NCBI GEO has no public record for ${accession}.`);
  const summary = (await getJson(`${EUTILS}/esummary.fcgi?db=gds&retmode=json&id=${uid}`)) as { result?: Record<string, unknown> };
  const record = summary.result?.[uid] as Record<string, unknown> | undefined;
  if (!record) throw new Error(`NCBI GEO returned an incomplete record for ${accession}.`);
  const gpl = Array.isArray(record.gpl) ? record.gpl.join(", ") : String(record.gpl || "Not reported");
  return {
    accession,
    accessionType: accessionType(accession),
    organism: String(record.taxon || "Not reported"),
    sample: String(record.gdstype || "Functional genomics study"),
    technology: gpl === "Not reported" ? gpl : `GEO platform ${gpl}`,
    title: String(record.title || "Untitled GEO study"),
    source: "NCBI GEO",
    publication: record.pubmedids && (!Array.isArray(record.pubmedids) || record.pubmedids.length) ? `PubMed: ${String(record.pubmedids)}` : "No publication listed in summary",
    sourceUrl: `https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=${accession}`,
    retrievedAt: new Date().toISOString(),
    recordType: "live",
    provenance: "NCBI E-utilities: GDS esearch + esummary",
    readCount: undefined,
    availability: { status: "metadata-only", detail: "GEO series metadata only. Expression-study records may not contain raw reads; check the series page for linked SRA runs." },
  };
}

/* ------------------------------------------------------------------------ ENA */

/** Fields known to work for every read_run query. Used as a fallback if the extended list is rejected. */
const ENA_CORE_FIELDS = ["run_accession", "study_accession", "secondary_study_accession", "experiment_accession", "sample_accession", "scientific_name", "sample_title", "instrument_platform", "instrument_model", "library_source", "library_strategy", "study_title", "first_public"];
const ENA_EXTENDED_FIELDS = [...ENA_CORE_FIELDS, "tax_id", "library_layout", "read_count", "base_count", "fastq_ftp", "fastq_bytes", "center_name", "country", "collection_date", "isolation_source"];

type EnaRecord = Record<string, string>;

export function enaFiles(record: EnaRecord) {
  const urls = (record.fastq_ftp || "").split(";").filter(Boolean);
  const sizes = (record.fastq_bytes || "").split(";").filter(Boolean).map(Number);
  return urls.map((url, index) => ({ url: /^[a-z]+:\/\//.test(url) ? url : `ftp://${url}`, bytes: Number.isFinite(sizes[index]) ? sizes[index] : undefined }));
}

async function enaSearch(result: string, query: string, fields: string[]) {
  const url = `https://www.ebi.ac.uk/ena/portal/api/search?result=${result}&query=${encodeURIComponent(query)}&fields=${encodeURIComponent(fields.join(","))}&format=json&limit=1`;
  return (await getJson(url)) as EnaRecord[];
}

async function fetchEna(accession: string): Promise<DatasetMetadata> {
  const prefix = accession.replace(/\d/g, "");
  const isProject = prefix.startsWith("PRJ");
  const result = isProject ? "study" : "read_run";
  const queryField = isProject ? "study_accession" : prefix.endsWith("X") ? "experiment_accession" : "run_accession";
  const query = `${queryField}="${accession}"`;
  let records: EnaRecord[];
  if (isProject) {
    records = await enaSearch("study", query, ["study_accession", "secondary_study_accession", "study_title", "study_description", "scientific_name", "first_public"]);
  } else {
    try {
      records = await enaSearch("read_run", query, ENA_EXTENDED_FIELDS);
    } catch (error) {
      if (!(error instanceof HttpError) || error.status !== 400) throw error;
      records = await enaSearch("read_run", query, ENA_CORE_FIELDS); // extended field list rejected: fall back to the core list
    }
  }
  const record = records[0];
  if (!record) throw new Error(`ENA has no public metadata record for ${accession}, or the record is not yet available.`);
  let runCount: number | undefined;
  if (isProject) {
    try {
      const count = Number((await getText(`https://www.ebi.ac.uk/ena/portal/api/count?result=read_run&query=${encodeURIComponent(`study_accession="${accession}"`)}`, "text/plain")).trim());
      if (Number.isFinite(count)) runCount = count;
    } catch {
      /* run count is optional */
    }
  }
  const files = enaFiles(record);
  const instrument = [record.instrument_platform, record.instrument_model].filter(Boolean).join(" — ");
  return {
    accession,
    accessionType: accessionType(accession),
    organism: record.scientific_name || "Not reported",
    sample: record.sample_title || record.library_source || record.study_description || "Not reported",
    technology: instrument || record.library_strategy || "Not reported",
    title: record.study_title || record.study_description || "Untitled public study",
    source: prefix.startsWith("ER") || prefix.startsWith("PRJEB") ? "European Nucleotide Archive" : "ENA mirror of INSDC record",
    publication: "See source record for linked publications",
    sourceUrl: `https://www.ebi.ac.uk/ena/browser/view/${accession}`,
    retrievedAt: new Date().toISOString(),
    recordType: "live",
    provenance: "EMBL-EBI ENA Portal API",
    studyAccession: record.study_accession || undefined,
    experimentAccession: record.experiment_accession || undefined,
    runAccession: record.run_accession || undefined,
    sampleAccession: record.sample_accession || undefined,
    taxId: record.tax_id || undefined,
    libraryStrategy: record.library_strategy || undefined,
    librarySource: record.library_source || undefined,
    libraryLayout: record.library_layout || undefined,
    platform: record.instrument_platform || undefined,
    instrumentModel: record.instrument_model || undefined,
    center: record.center_name || undefined,
    country: record.country || undefined,
    collectionDate: record.collection_date || undefined,
    isolationSource: record.isolation_source || undefined,
    readCount: record.read_count ? Number(record.read_count) : undefined,
    baseCount: record.base_count ? Number(record.base_count) : undefined,
    runCount,
    files: files.length ? files : undefined,
    availability: files.length
      ? { status: "files-listed", detail: `ENA lists ${files.length} FASTQ file location(s) for this run. They are shown as text only; MICRION does not download them.` }
      : isProject
        ? { status: "metadata-only", detail: runCount !== undefined ? `Study metadata. ENA reports ${runCount.toLocaleString()} read run(s) for this study; look up an individual run accession for file locations.` : "Study metadata only. Look up an individual run accession for file locations." }
        : { status: "metadata-only", detail: "Run metadata retrieved. ENA did not list FASTQ file locations for this record." },
  };
}

/** Looks up public metadata for one accession. SRA-style accessions try NCBI first and fall back to the ENA mirror. */
export async function retrieveDataset(input: string): Promise<DatasetMetadata> {
  const accession = extractAccession(input);
  if (accession.startsWith("GSE")) return fetchGeo(accession);
  if (/^(SRR|SRX|PRJNA)/.test(accession)) {
    try {
      return await fetchNcbiSra(accession);
    } catch (ncbiError) {
      try {
        return await fetchEna(accession);
      } catch {
        throw ncbiError;
      }
    }
  }
  return fetchEna(accession);
}

/* ---------------------------------------------------------------- SRA search */

export type SraSearchItem = {
  uid: string;
  experiment: string;
  title: string;
  organism: string;
  platform: string;
  strategy: string;
  source: string;
  layout: string;
  bioProject: string;
  runs: string[];
  bases?: number;
};

export type SraSearchResult = { term: string; total: number; shown: number; items: SraSearchItem[]; searchUrl: string; retrievedAt: string };

export const sraSearchUrl = (term: string) => `https://www.ncbi.nlm.nih.gov/sra/?term=${encodeURIComponent(term)}`;

/** Searches NCBI SRA by an Entrez query. Returns the true total count and the first `limit` experiment summaries. */
export async function searchSra(term: string, limit = 10): Promise<SraSearchResult> {
  const trimmed = term.trim();
  if (!trimmed) throw new Error("Enter an Entrez search term, for example \"Mycobacterium abscessus\"[Organism] AND AMPLICON[Strategy].");
  if (trimmed.length > 500) throw new Error("The search term is too long.");
  const search = (await getJson(`${EUTILS}/esearch.fcgi?db=sra&retmode=json&retmax=${limit}&term=${encodeURIComponent(trimmed)}`)) as { esearchresult?: { count?: string; idlist?: string[]; errorlist?: unknown } };
  const total = Number(search.esearchresult?.count ?? 0);
  const ids = search.esearchresult?.idlist ?? [];
  const items: SraSearchItem[] = [];
  if (ids.length) {
    const summary = (await getJson(`${EUTILS}/esummary.fcgi?db=sra&retmode=json&id=${ids.join(",")}`)) as { result?: Record<string, unknown> };
    for (const uid of ids) {
      const record = summary.result?.[uid] as Record<string, string> | undefined;
      if (!record?.expxml) continue;
      const parsed = parseSraSummary(record.expxml, record.runs || "");
      items.push({
        uid,
        experiment: parsed.experiment,
        title: parsed.title || parsed.experimentName || "Untitled",
        organism: parsed.organism || "Not reported",
        platform: [parsed.platform, parsed.instrumentModel].filter((value, index, values) => value && values.indexOf(value) === index).join(" — ") || "Not reported",
        strategy: parsed.libraryStrategy || "Not reported",
        source: parsed.librarySource || "Not reported",
        layout: parsed.libraryLayout || "Not reported",
        bioProject: parsed.bioProject || parsed.study,
        runs: parsed.runAccessions,
        bases: parsed.bases,
      });
    }
  }
  return { term: trimmed, total, shown: items.length, items, searchUrl: sraSearchUrl(trimmed), retrievedAt: new Date().toISOString() };
}

/** Preset Entrez terms for a panel organism. Run on demand by the user: these are starting points, not curated queries. */
export function organismSraTerms(searchNames: string[]) {
  const names = searchNames.map((name) => `"${name}"[Organism]`).join(" OR ");
  return [
    { label: "16S amplicon runs", term: `(${names}) AND AMPLICON[Strategy]` },
    { label: "Whole-genome sequencing runs", term: `(${names}) AND WGS[Strategy]` },
  ];
}
