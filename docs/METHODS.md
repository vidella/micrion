# Methods

This document describes the methods implemented in the current MICRION research prototype. It is not a clinical laboratory protocol.

## 1. Input parsing and quality control

The application accepts nucleotide records in FASTA and FASTQ formats.

- FASTA parsing reads record identifiers and nucleotide sequences. FASTA does not contain per-base sequencing quality scores.
- FASTQ parsing reads the identifier, nucleotide sequence and encoded per-base quality string.
- FASTQ quality values are decoded using the Phred+33 convention.

Reported quality-control summaries include read count, read-length summaries, N50, GC content, mean base quality, percentage of bases at or above Q30 and per-position mean quality. Metrics that depend on quality scores cannot be calculated from FASTA input.

## 2. 16S rRNA reference screening

### Reference retrieval

The application resolves one RefSeq 16S rRNA record per organism from NCBI at runtime. It searches using the organism name and a RefSeq-filtered 16S rRNA query, with synonym fallbacks. Retrieved reference records are cached in browser local storage.

This approach is convenient for a prototype but is not a version-locked reference database. The selected record can change as NCBI records and search results change. A reproducible analysis should record the accession and retrieval date reported by the application.

### Canonical k-mer indexing

The screening engine uses canonical 15-mers. For each 15-base word, it compares the word with its reverse complement and retains the lexicographically smaller representation. This makes the index strand-independent. Windows containing characters outside A, C, G and T are skipped.

### Read scoring

Reads, or windows from longer reads, are scored against the reference k-mer indexes by shared k-mers. A read is assigned to one reference only when its score clearly exceeds competing references. Near-ties are retained as ambiguous rather than forced into a single assignment.

The displayed identity estimate is calculated as:

`(shared k-mers / total query k-mers) ^ (1 / k)`

Coverage is the fraction of reference k-mers represented in the query data. These are heuristic summaries of k-mer similarity, not full alignment-based identity or validated taxonomic confidence scores.

## 3. Evidence summaries

Evidence labels (strong, moderate, weak or insufficient) are assigned using the implementation's thresholds for unique-read count, reference coverage and ambiguity. They describe the sequence evidence available to this screening method only. They do not indicate infection status, pathogenicity, viability, severity or causation.

## 4. Sequence comparison

The comparison module implements:

- Needleman-Wunsch pairwise alignment in global and overlap modes.
- Centre-star multiple sequence alignment.
- Variant listing from aligned sequences, including substitutions, insertions and deletions.
- Pairwise-deletion p-distance and Jukes-Cantor distance over comparable alignment sites.
- Neighbour-joining tree construction. The current tree output is unrooted and does not calculate branch-support values.

Default pairwise scoring is match +2, mismatch -3 and gap -4. The current implementation is intended for small marker-sequence comparisons, not whole-genome alignment or production phylogenetics.

## 5. Public sequencing metadata

The public-data module queries metadata from NCBI SRA, ENA and GEO. It can search SRA and retrieve metadata for supported accessions. It does not download raw sequencing reads. Where ENA provides FASTQ file locations, the application lists those locations as text.

External services may change, impose rate limits or block browser requests. Live connectivity must be tested in the environment where the application is deployed.

## 6. Literature and procedure associations

The organism and procedure records are curated in `src/data/organisms.ts`, `src/data/procedures.ts` and `src/data/literature.ts`. Association tiers are defined as:

- **Documented:** species-level human reports in aesthetic-procedure complications are included in the curated records.
- **Limited:** evidence is at genus level or comes from an experimental model.
- **Coverage only:** an organism is retained in the panel, but no procedure-specific citation is curated in this build.

These categories reflect the current small curated literature set, not a systematic review or formal evidence grading framework. Review the cited source records before using an association in research or publication.

## 7. Interpretation boundaries

The current implementation does not establish:

- organism viability or active infection;
- that a detected organism caused a complication;
- that a procedure caused an infection;
- clinical severity or treatment requirements;
- reliable species-level identification for closely related organisms using 16S alone.

In particular, 16S rRNA may not resolve closely related rapidly growing mycobacteria. Additional loci or whole-genome methods may be required, depending on the organism and research question. Such additional marker workflows are not implemented in this version.

## 8. Validation status

Automated tests cover software behaviour, parsing, calculations, data integrity and report generation. Simulated data are used for some benchmark checks. The current build has not been validated using independent real sequencing datasets or clinical samples. Passing software tests must not be interpreted as evidence of biological or clinical accuracy.
