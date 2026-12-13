import type { DataKind } from "./provenance";

export type Feature = { id: string; module: string; name: string; status: "implemented" | "partial" | "planned"; kind: DataKind; note: string };

/** Single source of truth for what the dashboard and Methods page report as available vs planned. */
export const FEATURES: Feature[] = [
  { id: "fasta-fastq", module: "Sequence Analysis", name: "FASTA/FASTQ parsing and sequencing QC", status: "implemented", kind: "observed", note: "Read count, length, N50, GC, Phred quality, Q30, per-base quality." },
  { id: "kmer-screen", module: "Sequence Analysis", name: "16S canonical 15-mer screening", status: "implemented", kind: "observed", note: "Educational screening; not a validated species-identification system." },
  { id: "evidence-report", module: "Sequence Analysis", name: "Structured evidence report (JSON, CSV, Markdown)", status: "implemented", kind: "observed", note: "Method, reference, supporting reads, ambiguity and explicit limits for every result." },
  { id: "ref-retrieval", module: "Pathogen Database", name: "Live RefSeq 16S reference retrieval", status: "implemented", kind: "reference", note: "Needs access to NCBI E-utilities from the browser." },
  { id: "panel-db", module: "Pathogen Database", name: "Curated organism panel with provenance", status: "implemented", kind: "reference", note: "Association evidence is tiered; uncurated associations are labelled as such." },
  { id: "pairwise", module: "Genomic Comparison", name: "Pairwise alignment, identity, variants", status: "implemented", kind: "observed", note: "Needleman-Wunsch (global or end-gap-free), up to 3,000 bp." },
  { id: "msa", module: "Genomic Comparison", name: "Multiple sequence alignment (center-star)", status: "implemented", kind: "observed", note: "Approximate progressive method for a handful of short sequences." },
  { id: "diversity", module: "Genomic Comparison", name: "Diversity statistics", status: "implemented", kind: "observed", note: "Segregating sites, mean pairwise p-distance (π) from the alignment." },
  { id: "phylo", module: "Genomic Comparison", name: "Neighbour-joining tree (Jukes-Cantor distances)", status: "implemented", kind: "observed", note: "Exploratory distance tree, no bootstrap support." },
  { id: "public-meta", module: "Public Sequencing Data", name: "Accession metadata lookup (SRA, ENA, GEO)", status: "implemented", kind: "reference", note: "Metadata only. No sequencing files are downloaded." },
  { id: "sra-search", module: "Public Sequencing Data", name: "Keyword/organism search of NCBI SRA", status: "implemented", kind: "reference", note: "Results are not curated for aesthetic-procedure relevance." },
  { id: "library", module: "Research Library", name: "Curated literature library", status: "implemented", kind: "reference", note: "Starting library, not a systematic review." },
  { id: "markers", module: "Sequence Analysis", name: "hsp65 / rpoB / erm(41) marker analysis", status: "planned", kind: "planned", note: "Custom reference FASTA can be supplied today; no curated marker database ships with MICRION." },
  { id: "ref-genome", module: "Genomic Comparison", name: "Reference genome comparison", status: "planned", kind: "planned", note: "Not implemented." },
  { id: "wgs", module: "Genomic Comparison", name: "Whole-genome alignment and variant calling", status: "planned", kind: "planned", note: "Not implemented." },
  { id: "amr", module: "Genomic Comparison", name: "Antimicrobial resistance gene investigation", status: "planned", kind: "planned", note: "Not implemented." },
  { id: "real-validation", module: "Methods & Validation", name: "Validation on independent real sequencing datasets", status: "planned", kind: "planned", note: "Only simulated benchmarks exist today." },
];
