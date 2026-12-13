import type { ReactNode } from "react";
import DataLabel from "../components/DataLabel";
import PageHeader from "../components/PageHeader";
import { DATA_KIND_DESCRIPTION, DATA_KIND_LABEL, type DataKind } from "../data/provenance";
import { FEATURES } from "../data/features";
import { articleById } from "../data/literature";
import { ALIGN_LIMITS, DEFAULT_SCORING } from "../lib/alignment";
import { GLOBAL_LIMITATIONS, VERDICT_LABEL } from "../lib/reporting";
import { K, VERDICT_RULES, type Verdict } from "../lib/screening";
import type { Navigate } from "../navigation";

const glossary = [
  ["16S rRNA gene", "A ~1,500-base gene present in all bacteria. Conserved and variable regions make it useful as a barcode, but it cannot separate every species."],
  ["Read", "One short piece of DNA sequence (typically 100–300 bases) produced by a sequencing instrument."],
  ["Phred score (Q)", "The instrument's confidence in a base call. Q30 means an estimated 1-in-1,000 chance the base is wrong."],
  ["k-mer", `Every overlapping stretch of k bases. Here k = ${K}. Sequences sharing many k-mers are similar.`],
  ["Reference", "An already-identified sequence from a public database (here NCBI RefSeq) that reads are compared against."],
  ["Alignment", "A base-by-base arrangement of two or more sequences with gaps, used to measure identity and find differences."],
  ["p-distance", "Proportion of compared sites that differ between two aligned sequences."],
  ["NTM", "Nontuberculous mycobacteria: Mycobacterium species other than the M. tuberculosis complex and M. leprae."],
];

function Cite({ ids }: { ids: string[] }) {
  return <>{ids.map((id) => { const a = articleById(id); return a ? <a key={id} className="mr-2 text-[#0f5d66] underline" href={a.url} target="_blank" rel="noreferrer">[{a.authors[0] ? a.authors[0].split(" ")[0] : a.journal} {a.year}]</a> : null; })}</>;
}

function Section({ title, sub, kind, children }: { title: string; sub?: string; kind?: DataKind; children: ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-heading"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{kind && <DataLabel kind={kind} />}</div>
      <div className="space-y-3 p-5 text-xs leading-6 text-[#3d505e]">{children}</div>
    </section>
  );
}

export default function MethodsPage({ navigate }: { navigate: Navigate }) {
  const implemented = FEATURES.filter((f) => f.status !== "planned");
  const planned = FEATURES.filter((f) => f.status === "planned");
  return (
    <>
      <PageHeader eyebrow="Module · Methods & Validation" title="Methods, validation and limits">
        What each MICRION module does, how, and what it cannot establish. Nothing on the analysis pages is pre-written or mocked: results are computed from the sequences you provide and from public reference records.
      </PageHeader>
      <div className="space-y-6">
        <Section title="Data labels" sub="Four categories, never mixed">
          <div className="grid gap-3 md:grid-cols-2">
            {(Object.keys(DATA_KIND_LABEL) as DataKind[]).map((kind) => <div key={kind} className="rounded-lg border border-[#e0e7ea] p-3"><DataLabel kind={kind} /><p className="mt-2">{DATA_KIND_DESCRIPTION[kind]}</p></div>)}
          </div>
        </Section>

        <Section title="FASTA and FASTQ" kind="observed">
          <p>FASTA stores named sequences. FASTQ stores each read with a per-base quality string (Phred+33 ASCII). MICRION parses both (optionally gzip-compressed) in the browser, rejects malformed records with an error, and counts non-ACGTN symbols rather than hiding them. Files over 50 MB are refused; subsample first.</p>
        </Section>

        <Section title="Sequencing quality control" kind="observed">
          <p>For FASTQ: read count, total bases, length range and N50, GC content, mean Phred quality, percent of bases at Q30 or above, and mean quality at each read position. FASTA files have no quality line, so quality metrics are reported as not applicable rather than estimated. QC describes measurement quality; it says nothing about which organisms are present.</p>
        </Section>

        <Section title="16S rRNA analysis" kind="observed">
          <p>The 16S gene is a standard bacterial marker. MICRION's reference set is one NCBI RefSeq targeted-loci 16S record per organism, found live with a query that is shown on every organism's page. One record cannot represent a species' diversity, and RefSeq 16S records are not guaranteed to be type strains. Coverage and similarity are reported as follows: <strong>reference coverage</strong> is the percentage of the reference's distinct {K}-mers seen in reads assigned to it; <strong>k-mer similarity estimate</strong> is a transformed shared-k-mer score. It is a heuristic screening statistic, not percent sequence identity and not an alignment result.</p>
          <p>Whole-genome (shotgun) data contains very few 16S reads, so results on such data are weak; the method suits 16S amplicon data. Viruses, fungi and parasites have no 16S gene and cannot be detected this way.</p>
        </Section>

        <Section title={`K-mer matching (k = ${K})`} sub="Educational screening method, not a validated species-identification system" kind="observed">
          <ol className="list-decimal space-y-1.5 pl-5">
            <li><strong>Index.</strong> Each reference is cut into canonical {K}-mers (a k-mer and its reverse complement count as one).</li>
            <li><strong>Match.</strong> Each read (long sequences are cut into 300 bp windows) is cut into k-mers and looked up. The reference sharing the most k-mers wins if it has at least 8 shared k-mers and 20% of the read's k-mers.</li>
            <li><strong>Ties.</strong> References within 10% of the best score make the read <em>ambiguous</em> rather than guessed.</li>
            <li><strong>Evidence.</strong> Per reference, MICRION keeps unique and ambiguous counts, read share of matched reads, reference coverage, k-mer similarity estimate and up to 8 supporting sequence windows with their shared k-mer counts.</li>
          </ol>
          <dl className="divide-y divide-[#e5eaeb] rounded-lg border border-[#e0e7ea]">
            {(Object.keys(VERDICT_RULES) as Verdict[]).map((key) => <div key={key} className="grid gap-1 p-3 sm:grid-cols-[200px_1fr]"><dt className="font-semibold">{VERDICT_LABEL[key]}</dt><dd>{VERDICT_RULES[key]}</dd></div>)}
          </dl>
        </Section>

        <Section title="Reference databases" kind="reference">
          <p>References come from NCBI RefSeq (Nucleotide). Study metadata comes from NCBI SRA/GEO (E-utilities) and ENA (Portal API). Literature records were checked against PubMed, PMC, CDC or publisher pages. Every accession and record is linked so it can be verified. Taxonomic names change (for example <em>Mycobacteroides</em>, <em>Mycolicibacterium</em>, <em>Cutibacterium</em>), so MICRION searches synonyms; always confirm against NCBI Taxonomy.</p>
        </Section>

        <Section title="Sequence alignment" sub="Genomic Comparison module" kind="observed">
          <p><strong>Pairwise:</strong> Needleman-Wunsch dynamic programming with linear gap cost (match +{DEFAULT_SCORING.match}, mismatch {DEFAULT_SCORING.mismatch}, gap {DEFAULT_SCORING.gap}), global or "overlap" mode where end gaps are free (suited to a fragment against a full gene). Identity = matches ÷ columns compared; a second figure excludes gap columns. Variants are listed as SNVs and merged insertions/deletions.</p>
          <p><strong>Multiple alignment:</strong> center-star approximation. The sequence with the most shared 8-mers is the center, every other sequence is aligned to it, and alignments are merged. It depends on the center choice and is not optimal.</p>
          <p><strong>Distances and tree:</strong> pairwise-deletion p-distance and Jukes-Cantor correction, then neighbour-joining. The tree has no bootstrap support and no outgroup root. Limits: {ALIGN_LIMITS.minSequences}–{ALIGN_LIMITS.maxSequences} sequences, ≤ {ALIGN_LIMITS.maxLength.toLocaleString()} bases each; no affine gaps, no profile alignment, no genome-scale alignment. The alignment code is unit-tested on constructed sequences (known substitutions and indels, additive-tree recovery, round-trip of aligned rows).</p>
        </Section>

        <Section title="Species-level identification limitations" kind="observed">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>16S often cannot separate species of one genus. For rapidly growing mycobacteria (<em>M. abscessus</em> complex, <em>M. chelonae</em>, <em>M. fortuitum</em>) additional markers are normally used. MICRION reports such reads as ambiguous rather than guessing.</li>
            <li><em>M. abscessus</em> complex subspecies (abscessus, massiliense, bolletii) cannot be told apart by 16S and the single reference here does not represent the complex.</li>
            <li>Skin commensals (for example <em>C. acnes</em>, staphylococci) are common in samples and reagents; a detection does not show they are relevant.</li>
            <li>Only organisms in the reference set can be reported. Reads from other organisms are unassigned or match a relative.</li>
          </ul>
        </Section>

        <Section title="Additional markers for nontuberculous mycobacteria" sub="hsp65, rpoB, erm(41)" kind="planned">
          <p>These genes are documented in the literature as used for mycobacterial identification or resistance profiling. <strong>MICRION does not implement marker-specific analysis.</strong> You can supply your own reference FASTA in Sequence Analysis, but no curated marker database ships with the software and results are not interpreted for you.</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li><strong>hsp65</strong> — species identification by PCR and restriction analysis was described for mycobacteria <Cite ids={["telenti1993"]} />. Not every species is resolved by it.</li>
            <li><strong>rpoB</strong> — a 723-bp region gave 83.9–97% interspecies similarity and 0–1.7% intraspecific divergence in type strains; 94% of 63 clinical isolates matched a reference species at under 2% divergence <Cite ids={["adekambi2003"]} />. Those figures come from that study's isolates and do not transfer automatically to MICRION.</li>
            <li><strong>erm(41)</strong> — present in the <em>M. abscessus</em> isolates tested and absent from <em>M. chelonae</em>; it confers inducible macrolide resistance in some isolates <Cite ids={["nash2009"]} />. Presence of the gene alone does not predict a phenotype, and MICRION makes no resistance or treatment statements.</li>
          </ul>
          <p>No marker is assumed to identify every species or answer every research question.</p>
        </Section>

        <Section title="Whole-genome analysis architecture" kind="planned">
          <p>Not implemented: genome alignment, variant calling against a reference genome, phylogeny from core-genome variants, and antimicrobial-resistance gene detection. The comparison engine is separated from the UI (<code>src/lib/alignment.ts</code>) and reference/data records are typed (<code>src/data</code>), so these can be added as new library modules without changing the pages. Until each is implemented and tested, MICRION produces no output for them.</p>
        </Section>

        <Section title="Benchmarking and validation">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#e0e7ea] p-4"><DataLabel kind="simulated" /><p className="mt-2"><strong>Simulated benchmarks (implemented).</strong> The benchmark button and the automated tests generate reads from real reference sequences with a known mixture, random strand, sequencing errors and random noise reads, then check that the engine recovers the mixture. This tests the code. It cannot show accuracy on real samples, because simulated reads lack real contamination, chimeras, primer bias, host DNA and strain diversity.</p></div>
            <div className="rounded-lg border border-dashed border-[#cbd4dc] p-4"><DataLabel kind="planned" /><p className="mt-2"><strong>Validation on independent real sequencing datasets (not done).</strong> No independent real dataset with known ground truth has been analysed, so no sensitivity, specificity or species-level accuracy is claimed. MICRION has no clinical validation and must not be used for diagnosis.</p></div>
          </div>
        </Section>

        <Section title="What every result must and must not say">
          <ul className="list-disc space-y-1.5 pl-5">{GLOBAL_LIMITATIONS.map((item) => <li key={item}>{item}</li>)}</ul>
        </Section>

        <section className="panel">
          <div className="panel-heading"><div><h2>Implemented and planned features</h2><p>From the same registry the dashboard uses</p></div></div>
          <div className="grid gap-px bg-[#e4e9ea] md:grid-cols-2">
            <div className="bg-white p-4"><h3 className="mb-2 text-xs font-semibold">Implemented ({implemented.length})</h3><ul className="space-y-1 text-xs text-[#3d505e]">{implemented.map((f) => <li key={f.id}>{f.name} <span className="text-[#8b959a]">· {f.module}</span></li>)}</ul></div>
            <div className="bg-white p-4"><h3 className="mb-2 text-xs font-semibold">Planned ({planned.length})</h3><ul className="space-y-1 text-xs text-[#3d505e]">{planned.map((f) => <li key={f.id}>{f.name} <span className="text-[#8b959a]">· {f.module}</span></li>)}</ul></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h2>Glossary</h2><p>Terms used in MICRION</p></div></div>
          <dl className="grid gap-px bg-[#e4e9ea] sm:grid-cols-2">{glossary.map(([term, meaning]) => <div key={term} className="bg-white p-4"><dt className="text-xs font-semibold">{term}</dt><dd className="mt-1 text-[11px] leading-5 text-[#5b6b7a]">{meaning}</dd></div>)}</dl>
          <p className="border-t border-[#e4e9ea] px-5 py-3 text-xs text-[#5b6b7a]">Looking for the conceptual diagnostic-gap example? <button className="font-semibold text-[#0f5d66] underline" onClick={() => navigate("teaching")}>Teaching illustration</button> (fabricated example, separate from the analytical modules).</p>
        </section>
      </div>
    </>
  );
}
