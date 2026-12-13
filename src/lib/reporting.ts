import { ASSOCIATION_LABEL, organismByName, type AssociationTier } from "../data/organisms";
import type { SequenceReport } from "./bioinformatics";
import { K, VERDICT_RULES, type Hit, type ScreenResult, type SupportingRead, type Verdict } from "./screening";

/**
 * Builds the structured evidence report attached to every screening result. Each finding states what was analysed,
 * the method, the reference matched, how much sequence evidence supports it, whether it is ambiguous, and what the
 * method cannot establish. Text is deliberately conservative; it never states or implies infection, severity or treatment.
 */

export const VERDICT_LABEL: Record<Verdict, string> = { strong: "Strong sequence evidence", possible: "Possible", ambiguous: "Ambiguous between relatives", weak: "Weak (1–2 reads)" };

export const GLOBAL_LIMITATIONS = [
  "Detection of bacterial DNA or 16S sequence is not evidence of an active infection, of viability, or of causation.",
  "Read share is not clinical severity, and it is not absolute abundance (16S gene copy number differs between taxa).",
  "Matches are to the reference sequences listed in this report only. Organisms absent from the panel cannot be reported, and their reads may match a relative.",
  "Similarity is estimated from shared 15-mers (a Mash-style approximation), not from an alignment.",
  "This is an educational screening method with simulated-data benchmarks only. It has not been validated on independent real sequencing datasets and is not a clinical or diagnostic test.",
  "MICRION provides no treatment recommendations.",
];

export type FindingReport = {
  organism: string;
  accession: string;
  referenceOrigin: string;
  referenceLength: number;
  evidenceTier: Verdict;
  evidenceLabel: string;
  uniqueReads: number;
  ambiguousReads: number;
  readSharePercentOfMatched: number;
  /** Percent of the reference's distinct k-mers observed in reads assigned to it. */
  referenceCoveragePercent: number;
  /** k-mer-k-mer similarity estimate of uniquely assigned reads; null when there are none. */
  estimatedIdentityPercent: number | null;
  ambiguousWith: string[];
  supportingReads: SupportingRead[];
  associationEvidence: string | null;
  interpretation: string;
  cannotEstablish: string[];
};

export type EvidenceReport = {
  generatedAt: string;
  dataKind: "observed" | "simulated";
  notice: string;
  analysed: { fileName: string; format: string; records: number; totalBases: number; meanLength: number; gcPercent: number; meanQuality?: number; q30Percent?: number; readsOrWindowsScreened: number; truncated: boolean };
  method: { name: string; marker: string; k: number; parameters: ScreenResult["parameters"]; evidenceRules: typeof VERDICT_RULES };
  referenceDatabase: { description: string; referencesUsed: number; references: { organism: string; accession: string; origin: string; length: number; retrievedAt?: string }[] };
  summary: { matchedReads: number; matchedPercent: number; unassignedReads: number; ambiguousReads: number; organismsReported: number };
  findings: FindingReport[];
  globalLimitations: string[];
};

function interpretation(hit: Hit): string {
  const name = hit.reference.organism;
  switch (hit.verdict) {
    case "strong":
      return `${hit.uniqueReads.toLocaleString()} sequence windows were assigned uniquely to the ${name} reference at a k-mer similarity estimate of ${hit.identityPercent.toFixed(1)}%. This is consistent with 16S-like sequence from this organism or a very close relative being present in the input data.`;
    case "possible":
      return hit.identityPercent < 97
        ? `${hit.uniqueReads.toLocaleString()} sequence windows were assigned uniquely to the ${name} reference, but at a moderate k-mer similarity estimate (${hit.identityPercent.toFixed(1)}%). The sequence may come from a related species that is not in the reference set.`
        : `${hit.uniqueReads.toLocaleString()} sequence windows were assigned uniquely to the ${name} reference. The amount of evidence is small and needs more depth or an independent method.`;
    case "ambiguous":
      return `${hit.sharedReads.toLocaleString()} sequence windows fit the ${name} reference and at least one other reference almost equally well, so this marker cannot assign them to one species.`;
    case "weak":
      return `Only ${hit.uniqueReads + hit.sharedReads} read(s)/window(s) matched the ${name} reference. This is not distinguishable from noise, cross-talk or contamination.`;
  }
}

function cannotEstablish(hit: Hit): string[] {
  const organism = organismByName(hit.reference.organism);
  const items = [
    "Whether the organism is alive, causing disease, or related to any procedure.",
    "Clinical severity (read share is not severity) or absolute abundance.",
  ];
  if (hit.sharedWith.length) items.push(`Species-level identity: reads also fit ${hit.sharedWith.join(", ")}.`);
  if (hit.uniqueReads && hit.identityPercent < 97) items.push("A k-mer similarity estimate below the configured threshold may indicate a related sequence outside the reference panel; it is not a species-identification threshold.");
  if (organism?.resolutionNote) items.push(organism.resolutionNote);
  if (organism?.id === "cutibacterium-acnes" || organism?.id === "staphylococcus-aureus") items.push("Distinction from skin flora or reagent/sample contamination: this organism is a common skin colonist.");
  if (hit.reference.origin === "User FASTA") items.push("Provenance of the reference: it was supplied by the user and has not been checked by MICRION.");
  return items;
}

export function buildEvidenceReport(report: SequenceReport, result: ScreenResult, options: { simulated: boolean }): EvidenceReport {
  const classified = result.windowsAssigned + result.windowsAmbiguous;
  const findings: FindingReport[] = result.hits.map((hit) => {
    const organism = organismByName(hit.reference.organism);
    const tier: AssociationTier | undefined = organism?.association.tier;
    return {
      organism: hit.reference.organism,
      accession: hit.reference.accession,
      referenceOrigin: hit.reference.origin,
      referenceLength: hit.reference.sequence.length,
      evidenceTier: hit.verdict,
      evidenceLabel: VERDICT_LABEL[hit.verdict],
      uniqueReads: hit.uniqueReads,
      ambiguousReads: hit.sharedReads,
      readSharePercentOfMatched: hit.readSharePercent,
      referenceCoveragePercent: hit.breadthPercent,
      estimatedIdentityPercent: hit.uniqueReads ? hit.identityPercent : null,
      ambiguousWith: hit.sharedWith,
      supportingReads: hit.supportingReads,
      associationEvidence: organism && tier ? `${ASSOCIATION_LABEL[tier]}: ${organism.association.summary}` : null,
      interpretation: interpretation(hit),
      cannotEstablish: cannotEstablish(hit),
    };
  });
  return {
    generatedAt: new Date().toISOString(),
    dataKind: options.simulated ? "simulated" : "observed",
    notice: options.simulated
      ? "SIMULATED BENCHMARK. These reads were generated in software from a known mixture. The result tests the code; it is not an observation and not a clinical result."
      : "Research and education use only. Not a diagnostic or clinical result.",
    analysed: {
      fileName: report.fileName,
      format: report.format,
      records: report.records.length,
      totalBases: report.totalLength,
      meanLength: report.meanLength,
      gcPercent: report.gcPercent,
      meanQuality: report.qc?.meanQuality,
      q30Percent: report.qc?.q30Percent,
      readsOrWindowsScreened: result.windowsScreened,
      truncated: result.truncated,
    },
    method: { name: `Canonical ${K}-mer matching of sequence windows against 16S rRNA reference sequences`, marker: "16S rRNA", k: result.k, parameters: result.parameters, evidenceRules: VERDICT_RULES },
    referenceDatabase: {
      description: "NCBI RefSeq targeted-loci 16S rRNA records resolved live from NCBI Nucleotide, plus any user-supplied FASTA. Accessions are shown for every reference used in a finding.",
      referencesUsed: result.referencesUsed,
      references: result.hits.map((hit) => ({ organism: hit.reference.organism, accession: hit.reference.accession, origin: hit.reference.origin, length: hit.reference.sequence.length, retrievedAt: hit.reference.retrievedAt })),
    },
    summary: {
      matchedReads: classified,
      matchedPercent: result.windowsScreened ? (classified / result.windowsScreened) * 100 : 0,
      unassignedReads: result.windowsUnassigned,
      ambiguousReads: result.windowsAmbiguous,
      organismsReported: findings.length,
    },
    findings,
    globalLimitations: GLOBAL_LIMITATIONS,
  };
}

export function evidenceReportToMarkdown(report: EvidenceReport): string {
  const lines: string[] = [];
  lines.push("# MICRION sequence screening report", "", `> ${report.notice}`, "");
  lines.push(`Generated: ${report.generatedAt}`, "");
  lines.push("## What was analysed", "");
  const a = report.analysed;
  lines.push(`- File: ${a.fileName} (${a.format}), ${a.records.toLocaleString()} records, ${a.totalBases.toLocaleString()} bases`);
  lines.push(`- Mean length ${a.meanLength.toFixed(0)} bp, GC ${a.gcPercent.toFixed(1)}%${a.meanQuality !== undefined ? `, mean quality Q${a.meanQuality.toFixed(1)}, ${a.q30Percent?.toFixed(1)}% of bases ≥ Q30` : ""}`);
  lines.push(`- Sequence windows screened: ${a.readsOrWindowsScreened.toLocaleString()}${a.truncated ? " (input truncated at the screening limit)" : ""}`, "");
  lines.push("## Method", "");
  lines.push(`- ${report.method.name}`);
  lines.push(`- Parameters: k=${report.method.k}, minimum shared fraction ${report.method.parameters.minFraction}, minimum shared k-mers ${report.method.parameters.minShared}, tie fraction ${report.method.parameters.tieFraction}, window ${report.method.parameters.windowSize} bp`);
  for (const [key, rule] of Object.entries(report.method.evidenceRules)) lines.push(`- Evidence label "${key}": ${rule}`);
  lines.push("", "## Reference database", "", report.referenceDatabase.description, `- References used in screening: ${report.referenceDatabase.referencesUsed}`, "");
  lines.push("## Summary", "", `- Matched a reference: ${report.summary.matchedReads.toLocaleString()} (${report.summary.matchedPercent.toFixed(1)}%)`, `- Ambiguous between references: ${report.summary.ambiguousReads.toLocaleString()}`, `- No reference match: ${report.summary.unassignedReads.toLocaleString()}`, "");
  lines.push("## Findings", "");
  if (!report.findings.length) lines.push("No reads matched any reference. This does not show the sample is free of bacteria.", "");
  for (const f of report.findings) {
    lines.push(`### ${f.organism} — ${f.evidenceLabel}`, "");
    lines.push(`- Reference matched: ${f.accession} (${f.referenceOrigin}, ${f.referenceLength.toLocaleString()} bp)`);
    lines.push(`- Evidence: ${f.uniqueReads.toLocaleString()} unique, ${f.ambiguousReads.toLocaleString()} ambiguous sequence windows; ${f.readSharePercentOfMatched.toFixed(1)}% of matched; reference k-mer coverage ${f.referenceCoveragePercent.toFixed(1)}%; k-mer similarity estimate ${f.estimatedIdentityPercent === null ? "n/a" : `${f.estimatedIdentityPercent.toFixed(1)}%`}`);
    lines.push(`- Ambiguity: ${f.ambiguousWith.length ? `also fits ${f.ambiguousWith.join(", ")}` : "no near-tied reference"}`);
    if (f.associationEvidence) lines.push(`- Literature context (not derived from your data): ${f.associationEvidence}`);
    lines.push(`- Interpretation: ${f.interpretation}`, "- Cannot establish:");
    for (const item of f.cannotEstablish) lines.push(`  - ${item}`);
    if (f.supportingReads.length) {
      lines.push("- Supporting reads (strongest first):");
      for (const read of f.supportingReads) lines.push(`  - ${read.readId} @${read.windowStart}: ${read.sharedKmers}/${read.totalKmers} k-mers (${(read.fractionShared * 100).toFixed(0)}%)${read.ambiguous ? `, ambiguous with ${read.alsoMatches.join(", ")}` : ""}`);
    }
    lines.push("");
  }
  lines.push("## Limitations", "");
  for (const item of report.globalLimitations) lines.push(`- ${item}`);
  return lines.join("\n") + "\n";
}
