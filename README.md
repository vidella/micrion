# MICRION

**Microbial genomics for aesthetic-procedure research**

MICRION is an open-source, browser-based research prototype for exploring microorganisms reported in complications associated with aesthetic procedures, with an initial emphasis on dermal fillers and nontuberculous mycobacteria (NTM).

It brings together a curated organism reference panel, sequence quality assessment, 16S rRNA screening, sequence comparison, public-dataset metadata search and a literature library in one research interface.

> **Research use only.** MICRION is not a medical device or a clinical diagnostic system. It does not diagnose infection, establish causation, determine severity or recommend treatment. Its methods have not been clinically validated.

## What it includes

| Module | Current functionality |
|---|---|
| Research dashboard | Summarises the datasets and research resources included in this build. |
| Pathogen database | 18 organisms: 7 priority and 11 secondary. Includes taxonomy, evidence-tiered procedure associations, RefSeq 16S reference retrieval and linked literature. |
| Sequence analysis | FASTA/FASTQ parsing, sequence quality metrics, canonical 15-mer screening against 16S references, evidence summaries and CSV, JSON and Markdown exports. |
| Genomic comparison | Pairwise alignment, centre-star multiple sequence alignment, identity summaries, variant listing, genetic-distance calculations and neighbour-joining tree output. |
| Public sequencing data | Metadata lookup across NCBI SRA, ENA and GEO, plus SRA search. This module does not download sequencing reads. |
| Research library | 18 curated publications filterable by procedure, organism, infection type, method and year. |
| Methods and validation | Describes implemented methods, data labels, assumptions and known limitations. |

## Analysis workflow

1. Load nucleotide reads or reference/assembled sequences in FASTQ or FASTA format.
2. Review sequence-level quality metrics where quality information is available.
3. Screen reads or derived sequence windows against the available 16S rRNA reference panel using canonical 15-mers.
4. Review reference-level evidence summaries, including ambiguous assignments.
5. Compare selected sequences using alignment, variant and distance summaries.
6. Export results and interpret them alongside the curated literature and the limitations of the methods.

The application distinguishes computationally analysed sequence data, public reference data, simulated benchmarks and planned functionality. These labels should be retained when interpreting or sharing results.

## Technology

- React 19
- TypeScript
- Vite
- Tailwind CSS 4
- `tsx` for the automated test suite

## Run locally

### Requirements

- Node.js 22 or later
- pnpm 10 or later

### Setup

```bash
git clone <your-repository-url>
cd micrion
pnpm install
pnpm dev
```

Open the local URL printed by Vite.

### Quality checks

```bash
pnpm typecheck
pnpm test
pnpm build
```

The test command runs five suites covering the screening engine, sequence alignment, curated data, public-data parsing and evidence reporting. Passing tests check software behaviour; they do not establish biological accuracy or clinical validity.

## Methods overview

### Sequence quality control

FASTQ quality characters are decoded using Phred+33. The application calculates read count, read-length summaries, N50, GC content, mean quality, the proportion of bases at or above Q30 and per-position mean quality.

FASTA records contain sequence identifiers and nucleotide sequences but do not contain per-base quality scores. Quality metrics that require FASTQ scores are therefore unavailable for FASTA input.

### 16S rRNA screening

The screening engine indexes canonical 15-mers from reference sequences. A canonical k-mer is the lexicographically smaller representation of a k-mer and its reverse complement, allowing matches without depending on strand orientation. Reads, or windows from longer reads, are scored by the number of shared k-mers with each reference. Close or near-tied matches are reported as ambiguous rather than forced into a single organism assignment.

The reported identity is an estimate derived from shared k-mer proportions, not a base-by-base alignment. Coverage is calculated as the fraction of reference k-mers observed in the query data. See [`docs/METHODS.md`](docs/METHODS.md) for the current implementation details and parameters.

### Sequence comparison

The comparison module implements Needleman-Wunsch pairwise alignment, centre-star multiple sequence alignment, pairwise distance summaries and neighbour-joining tree construction. The current comparison workflow is intended for short marker sequences and small input sets, not whole-genome analysis.

## Scientific scope and limitations

- 16S rRNA alone cannot reliably distinguish some closely related bacterial species, including members of rapidly growing mycobacteria. Ambiguous results must not be treated as species-level identification.
- The reference panel uses one RefSeq 16S record per organism. It does not represent within-species genetic diversity.
- Shared k-mer similarity is not equivalent to a validated taxonomic classification or a full sequence alignment.
- Detection of microbial DNA does not demonstrate viable organisms, active infection, clinical significance or causation by a procedure.
- Read share is not a measure of microbial abundance or disease severity.
- Failure to match an organism in the current panel does not exclude its presence.
- Procedure-association tiers are based on a small curated literature set. Some organism/procedure associations remain uncited or incompletely curated; consult the organism records and linked publications before drawing conclusions.
- Live NCBI and ENA service access was not verified in the development environment. Test external lookups in your own environment before relying on them.
- The available benchmark is simulated. The application has not been validated against independent sequencing datasets or clinical samples.
- Current input limits are small: up to 50 MB of reads and comparison sets of 2–12 sequences, each 20–3,000 bp.

## Planned research extensions

The following are not implemented in the current version:

- Additional marker analysis, including `hsp65`, `rpoB` and `erm(41)` where scientifically appropriate.
- Reference-genome comparison and whole-genome alignment.
- Whole-genome variant calling.
- Antimicrobial-resistance gene analysis.
- Validation using independent, publicly available sequencing datasets.

## Data sources and provenance

Organism records, procedure associations, literature entries and reference accessions are maintained in the source data under [`src/data/`](src/data/). Reference sequences are resolved from NCBI RefSeq at runtime rather than being represented as a fully curated, version-locked reference collection. Public dataset metadata is retrieved from NCBI SRA, ENA and GEO services.

Check the original database record and publication before reusing any accession, association or interpretation. External database availability and record contents can change.

## Cite this software

MICRION is archived on Zenodo.

- **All versions (Concept DOI):** [10.5281/zenodo.25165071](https://doi.org/10.5281/zenodo.25165071)
- **Version 0.2.0:** [10.5281/zenodo.25165072](https://doi.org/10.5281/zenodo.25165072)

## Repository structure

```text
src/
  components/   Shared interface components
  context/      Shared reference-panel context
  data/         Organism, procedure, literature and feature data
  lib/          Screening, bioinformatics, alignment, reporting and data access
  pages/        Application modules
  App.tsx       Application entry point
  navigation.ts Navigation configuration
docs/
  METHODS.md    Method descriptions, parameters and limitations
tests/          Automated tests
```

## Contributing

Contributions that improve reproducibility, data provenance, scientific accuracy, accessibility, test coverage or documentation are welcome. Please describe the scientific rationale for changes to organism associations, reference selection or analysis methods, and include tests for changes to computational behaviour.

## License

No license has been assigned yet. Unless a license is added to this repository, standard copyright restrictions apply and reuse, redistribution or modification is not automatically granted.
# micrion
