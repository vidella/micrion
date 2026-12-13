import { ORGANISMS, refseqTerm } from "../data/organisms";
import { parseFasta, type SequenceRecord } from "./bioinformatics";

/**
 * Reference-based pathogen screening using canonical k-mer matching against 16S rRNA
 * reference genes. This is a teaching-grade implementation of the same core idea used by
 * tools such as Kraken2 / Mash: shared k-mers between a read and a reference imply similarity.
 */

export const K = 15; // 4^15 ≈ 1.07e9 possible k-mers, so chance matches against ~25k reference k-mers are negligible

export type PanelEntry = { organism: string; context: string };

/** Compatibility view of the curated organism panel (see src/data/organisms.ts for the full records). */
export const PANEL: PanelEntry[] = ORGANISMS.map((organism) => ({ organism: organism.name, context: organism.context }));

export type Reference = {
  organism: string;
  accession: string;
  description: string;
  sequence: string;
  origin: "NCBI RefSeq" | "User FASTA";
  /** ISO timestamp of retrieval from NCBI (RefSeq references only). */
  retrievedAt?: string;
  /** The organism name that resolved the RefSeq record (may be a synonym of the panel name). */
  resolvedAs?: string;
};

/* ------------------------------------------------------------------ k-mers */

const BASE_CODE: Record<string, number> = { A: 0, C: 1, G: 2, T: 3 };

/** Canonical (strand-independent) 2-bit-packed k-mers. Windows containing non-ACGT symbols are skipped. */
export function canonicalKmers(sequence: string, k = K): number[] {
  const out: number[] = [];
  const mask = (1 << (2 * k)) - 1;
  const topShift = 2 * (k - 1);
  let forward = 0;
  let reverse = 0;
  let valid = 0;
  for (let index = 0; index < sequence.length; index += 1) {
    const code = BASE_CODE[sequence[index]];
    if (code === undefined) {
      valid = 0;
      forward = 0;
      reverse = 0;
      continue;
    }
    forward = ((forward << 2) | code) & mask;
    reverse = (reverse >>> 2) | ((3 - code) << topShift);
    valid += 1;
    if (valid >= k) out.push(forward < reverse ? forward : reverse);
  }
  return out;
}

export type KmerIndex = { k: number; map: Map<number, number[]>; refKmerCounts: number[] };

export function buildIndex(references: Reference[], k = K): KmerIndex {
  const map = new Map<number, number[]>();
  const refKmerCounts: number[] = [];
  references.forEach((reference, refIndex) => {
    const unique = new Set(canonicalKmers(reference.sequence, k));
    refKmerCounts.push(unique.size);
    for (const kmer of unique) {
      const list = map.get(kmer);
      if (list) list.push(refIndex);
      else map.set(kmer, [refIndex]);
    }
  });
  return { k, map, refKmerCounts };
}

/* --------------------------------------------------------------- screening */

export type Verdict = "strong" | "possible" | "ambiguous" | "weak";

export type SupportingRead = {
  readId: string;
  /** 0-based start of the screened window within the read/contig. */
  windowStart: number;
  sharedKmers: number;
  totalKmers: number;
  fractionShared: number;
  ambiguous: boolean;
  alsoMatches: string[];
};

export type Hit = {
  reference: Reference;
  uniqueReads: number;
  sharedReads: number;
  readSharePercent: number;
  breadthPercent: number;
  identityPercent: number;
  verdict: Verdict;
  note: string;
  sharedWith: string[];
  /** Up to 5 uniquely assigned and 3 ambiguous sequence windows with the strongest k-mer support. */
  supportingReads: SupportingRead[];
};

export type ScreenResult = {
  k: number;
  referencesUsed: number;
  windowsScreened: number;
  windowsTooShort: number;
  windowsAssigned: number;
  windowsAmbiguous: number;
  windowsUnassigned: number;
  truncated: boolean;
  hits: Hit[];
  screenedAt: string;
  parameters: { minFraction: number; minShared: number; tieFraction: number; windowSize: number; maxWindows: number };
};

export type ScreenOptions = {
  /** A read/window is assigned when it shares at least this fraction of its k-mers with a reference. */
  minFraction?: number;
  /** ...and at least this many k-mers. */
  minShared?: number;
  /** References scoring within this fraction of the best score are treated as tied (ambiguous). */
  tieFraction?: number;
  windowSize?: number;
  maxWindows?: number;
  onProgress?: (fraction: number) => void;
};

export const VERDICT_RULES = {
  strong: "≥ 10 uniquely assigned reads and k-mer similarity estimate ≥ 97%",
  possible: "≥ 3 uniquely assigned reads (or identity < 97%, which suggests a related species outside the panel)",
  ambiguous: "reads match this reference and at least one other almost equally well (typical for closely related species in 16S)",
  weak: "1–2 reads only; indistinguishable from noise or index-hopping",
};

const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function screenRecords(records: SequenceRecord[], references: Reference[], options: ScreenOptions = {}): Promise<ScreenResult> {
  const { minFraction = 0.2, minShared = 8, tieFraction = 0.9, windowSize = 300, maxWindows = 150000, onProgress } = options;
  if (!references.length) throw new Error("No reference sequences are loaded.");
  const index = buildIndex(references);
  const refCount = references.length;
  const unique = new Array<number>(refCount).fill(0);
  const shared = new Array<number>(refCount).fill(0);
  const identitySum = new Array<number>(refCount).fill(0);
  const hitKmers = references.map(() => new Set<number>());
  const sharedPartners = references.map(() => new Set<number>());
  const uniqueEvidence: SupportingRead[][] = references.map(() => []);
  const ambiguousEvidence: SupportingRead[][] = references.map(() => []);
  let screened = 0;
  let tooShort = 0;
  let assigned = 0;
  let ambiguous = 0;
  let unassigned = 0;
  let truncated = false;
  const scores = new Int32Array(refCount);

  const processWindow = (window: string, readId: string, windowStart: number) => {
    const kmers = canonicalKmers(window, index.k);
    if (kmers.length < 20) {
      tooShort += 1;
      return;
    }
    screened += 1;
    scores.fill(0);
    for (const kmer of kmers) {
      const refs = index.map.get(kmer);
      if (refs) for (const ref of refs) scores[ref] += 1;
    }
    let best = 0;
    for (let ref = 0; ref < refCount; ref += 1) if (scores[ref] > best) best = scores[ref];
    if (best < Math.max(minShared, minFraction * kmers.length)) {
      unassigned += 1;
      return;
    }
    const tied: number[] = [];
    for (let ref = 0; ref < refCount; ref += 1) if (scores[ref] >= tieFraction * best) tied.push(ref);
    if (tied.length === 1) {
      assigned += 1;
      unique[tied[0]] += 1;
      identitySum[tied[0]] += Math.pow(scores[tied[0]] / kmers.length, 1 / index.k);
      const list = uniqueEvidence[tied[0]];
      const entry: SupportingRead = { readId, windowStart, sharedKmers: scores[tied[0]], totalKmers: kmers.length, fractionShared: scores[tied[0]] / kmers.length, ambiguous: false, alsoMatches: [] };
      if (list.length < 5) list.push(entry);
      else {
        let weakest = 0;
        for (let i = 1; i < list.length; i += 1) if (list[i].fractionShared < list[weakest].fractionShared) weakest = i;
        if (entry.fractionShared > list[weakest].fractionShared) list[weakest] = entry;
      }
    } else {
      ambiguous += 1;
      for (const ref of tied) {
        shared[ref] += 1;
        for (const other of tied) if (other !== ref) sharedPartners[ref].add(other);
        if (ambiguousEvidence[ref].length < 3) {
          ambiguousEvidence[ref].push({
            readId,
            windowStart,
            sharedKmers: scores[ref],
            totalKmers: kmers.length,
            fractionShared: scores[ref] / kmers.length,
            ambiguous: true,
            alsoMatches: tied.filter((other) => other !== ref).map((other) => references[other].organism),
          });
        }
      }
    }
    for (const kmer of kmers) {
      const refs = index.map.get(kmer);
      if (refs) for (const ref of tied) if (refs.includes(ref)) hitKmers[ref].add(kmer);
    }
  };

  let processed = 0;
  outer: for (const record of records) {
    for (let start = 0; start < record.sequence.length; start += windowSize) {
      if (screened + tooShort >= maxWindows) {
        truncated = true;
        break outer;
      }
      processWindow(record.sequence.slice(start, start + windowSize), record.id, start);
      // Short reads: one window each. Long contigs: tile in non-overlapping windows.
      processed += 1;
      if (processed % 2000 === 0) {
        onProgress?.(Math.min(0.99, (screened + tooShort) / Math.min(maxWindows, Math.max(1, records.length))));
        await yieldToBrowser();
      }
    }
  }
  onProgress?.(1);

  const classified = assigned + ambiguous;
  const hits: Hit[] = [];
  references.forEach((reference, ref) => {
    if (!unique[ref] && !shared[ref]) return;
    const identityPercent = unique[ref] ? (identitySum[ref] / unique[ref]) * 100 : 0;
    let verdict: Verdict;
    let note: string;
    if (unique[ref] >= 10 && identityPercent >= 97) {
      verdict = "strong";
      note = "Many reads uniquely match this reference at high similarity.";
    } else if (unique[ref] >= 3) {
      verdict = "possible";
      note = identityPercent < 97 ? "Moderate similarity: could be a related species that is not in the panel." : "Few reads; needs more depth or confirmation.";
    } else if (shared[ref] >= 3) {
      verdict = "ambiguous";
      note = "Cannot be separated from close relatives using this marker.";
    } else {
      verdict = "weak";
      note = "Only 1–2 reads; treat as noise unless confirmed.";
    }
    hits.push({
      reference,
      uniqueReads: unique[ref],
      sharedReads: shared[ref],
      readSharePercent: classified ? ((unique[ref] + shared[ref]) / classified) * 100 : 0,
      breadthPercent: index.refKmerCounts[ref] ? (hitKmers[ref].size / index.refKmerCounts[ref]) * 100 : 0,
      identityPercent,
      verdict,
      note,
      sharedWith: [...sharedPartners[ref]].map((other) => references[other].organism),
      supportingReads: [...uniqueEvidence[ref].sort((a, b) => b.fractionShared - a.fractionShared), ...ambiguousEvidence[ref]],
    });
  });
  hits.sort((a, b) => b.uniqueReads + b.sharedReads - (a.uniqueReads + a.sharedReads));

  return {
    k: index.k,
    referencesUsed: refCount,
    windowsScreened: screened,
    windowsTooShort: tooShort,
    windowsAssigned: assigned,
    windowsAmbiguous: ambiguous,
    windowsUnassigned: unassigned,
    truncated,
    hits,
    screenedAt: new Date().toISOString(),
    parameters: { minFraction, minShared, tieFraction, windowSize, maxWindows },
  };
}

export function hitsToCsv(result: ScreenResult) {
  const rows = [
    ["organism", "reference_accession", "unique_reads", "shared_reads", "read_share_percent", "reference_breadth_percent", "estimated_identity_percent", "evidence_tier", "ambiguous_with"],
    ...result.hits.map((hit) => [
      hit.reference.organism,
      hit.reference.accession,
      hit.uniqueReads,
      hit.sharedReads,
      hit.readSharePercent.toFixed(2),
      hit.breadthPercent.toFixed(2),
      hit.identityPercent.toFixed(2),
      hit.verdict,
      hit.sharedWith.join("; "),
    ]),
  ];
  return rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
}

/* --------------------------------------------- live reference retrieval (NCBI) */

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const CACHE_KEY = "micrion-reference-panel-v2";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function ncbiGet(url: string, attempt = 0): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (response.status === 429 && attempt < 3) {
      await sleep(1200 * (attempt + 1));
      return ncbiGet(url, attempt + 1);
    }
    if (!response.ok) throw new Error(`NCBI returned HTTP ${response.status}.`);
    return response;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("NCBI did not respond within 20 seconds.");
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

export type PanelLoad = { references: Reference[]; failed: string[]; fromCache: boolean };

export function readCachedPanel(): Reference[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Reference[];
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * For each panel organism, ask NCBI for one RefSeq 16S rRNA record (targeted-loci project) and download its FASTA.
 * Accessions are resolved live rather than hard-coded, so every reference is traceable to a real NCBI record.
 * Each organism is tried under its panel name and then under any taxonomic synonym (for example Mycobacteroides).
 */
export async function loadReferencePanel(onProgress?: (done: number, total: number, label: string) => void, force = false): Promise<PanelLoad> {
  if (!force) {
    const cached = readCachedPanel();
    if (cached) return { references: cached, failed: [], fromCache: true };
  }
  const references: Reference[] = [];
  const failed: string[] = [];
  let requestErrors = 0;
  for (let index = 0; index < ORGANISMS.length; index += 1) {
    const organism = ORGANISMS[index];
    onProgress?.(index, ORGANISMS.length, organism.name);
    if (!references.length && requestErrors >= 3) {
      failed.push(organism.name); // NCBI is unreachable: stop retrying every organism
      continue;
    }
    let resolved = false;
    for (const searchName of organism.searchNames) {
      try {
        const search = await (await ncbiGet(`${EUTILS}/esearch.fcgi?db=nuccore&retmode=json&retmax=1&term=${encodeURIComponent(refseqTerm(searchName))}`)).json() as { esearchresult?: { idlist?: string[] } };
        const uid = search.esearchresult?.idlist?.[0];
        await sleep(350);
        if (!uid) continue;
        const fasta = await (await ncbiGet(`${EUTILS}/efetch.fcgi?db=nuccore&id=${uid}&rettype=fasta&retmode=text`)).text();
        const record = parseFasta(fasta)[0];
        if (!record || record.sequence.length < 1000) continue;
        references.push({ organism: organism.name, accession: record.id, description: record.description, sequence: record.sequence, origin: "NCBI RefSeq", retrievedAt: new Date().toISOString(), resolvedAs: searchName });
        resolved = true;
        break;
      } catch {
        requestErrors += 1; // try the next synonym; the organism is reported as failed only if all names fail
        if (!references.length && requestErrors >= 3) break;
      }
      await sleep(350); // stay under NCBI's 3 requests/second limit
    }
    if (!resolved) failed.push(organism.name);
    await sleep(350);
  }
  onProgress?.(ORGANISMS.length, ORGANISMS.length, "done");
  if (references.length) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(references));
    } catch {
      /* storage may be unavailable; references still work for this session */
    }
  }
  return { references, failed, fromCache: false };
}

export function referencesFromFasta(text: string): Reference[] {
  return parseFasta(text).map((record) => ({
    organism: record.description || record.id,
    accession: record.id,
    description: record.description,
    sequence: record.sequence,
    origin: "User FASTA" as const,
  }));
}

/* ---------------------------------------------------------- simulated sample */

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COMPLEMENT: Record<string, string> = { A: "T", C: "G", G: "C", T: "A" };
const reverseComplement = (sequence: string) => sequence.split("").reverse().map((base) => COMPLEMENT[base] || "N").join("");

export type MixtureComponent = { organism: string; fraction: number };

/**
 * Generates a synthetic Illumina-like FASTQ from real reference sequences with a known mixture, random strand,
 * a small substitution error rate, and quality that decays along the read. Because the truth is known, the output
 * can be used to benchmark the screening step.
 */
export function simulateSample(references: Reference[], mixture: MixtureComponent[], options: { reads?: number; readLength?: number; errorRate?: number; noiseFraction?: number; seed?: number } = {}) {
  const { reads = 2000, readLength = 150, errorRate = 0.005, noiseFraction = 0.1, seed = 42 } = options;
  const random = mulberry32(seed);
  const bases = ["A", "C", "G", "T"];
  const lines: string[] = [];
  const pool = mixture
    .map((component) => ({ ...component, reference: references.find((reference) => reference.organism === component.organism) }))
    .filter((component): component is MixtureComponent & { reference: Reference } => Boolean(component.reference));
  if (!pool.length) throw new Error("None of the example organisms could be loaded from NCBI, so a sample cannot be simulated.");
  for (let index = 0; index < reads; index += 1) {
    let sequence = "";
    let label = "noise";
    if (random() < noiseFraction) {
      for (let position = 0; position < readLength; position += 1) sequence += bases[Math.floor(random() * 4)];
    } else {
      let pick = random() * pool.reduce((sum, component) => sum + component.fraction, 0);
      let chosen = pool[0];
      for (const component of pool) {
        pick -= component.fraction;
        if (pick <= 0) {
          chosen = component;
          break;
        }
      }
      label = chosen.organism.replace(/\s+/g, "_");
      const source = chosen.reference.sequence;
      const start = Math.floor(random() * Math.max(1, source.length - readLength));
      sequence = source.slice(start, start + readLength);
      if (random() < 0.5) sequence = reverseComplement(sequence);
    }
    const chars = sequence.split("");
    let quality = "";
    for (let position = 0; position < chars.length; position += 1) {
      const q = Math.max(2, Math.round(38 - (position / chars.length) * 9 + (random() - 0.5) * 6));
      quality += String.fromCharCode(33 + q);
      if (random() < errorRate + (q < 20 ? 0.02 : 0)) chars[position] = bases[Math.floor(random() * 4)];
    }
    lines.push(`@sim_${index + 1}_truth=${label}`, chars.join(""), "+", quality);
  }
  return lines.join("\n") + "\n";
}
