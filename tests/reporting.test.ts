import assert from "node:assert/strict";
import { analyseSequenceText } from "../src/lib/bioinformatics";
import { buildEvidenceReport, evidenceReportToMarkdown, GLOBAL_LIMITATIONS } from "../src/lib/reporting";
import { screenRecords, simulateSample, type Reference } from "../src/lib/screening";
import { randomSeq, run, test } from "./harness";

const ref = (organism: string, sequence: string): Reference => ({ organism, accession: organism.slice(0, 3).toUpperCase() + "_TEST", description: organism, sequence, origin: "User FASTA" });

async function scenario() {
  const abscessus = randomSeq(1500);
  const refs = [ref("Mycobacterium abscessus complex", abscessus), ref("Staphylococcus aureus", randomSeq(1500)), ref("Pseudomonas aeruginosa", randomSeq(1500))];
  const fastq = simulateSample(refs, [{ organism: "Mycobacterium abscessus complex", fraction: 0.7 }, { organism: "Staphylococcus aureus", fraction: 0.3 }], { reads: 1500, noiseFraction: 0.05, seed: 8 });
  const sequence = analyseSequenceText("sim.fastq", fastq);
  const result = await screenRecords(sequence.records, refs);
  return { sequence, result };
}

test("hits carry bounded supporting-read evidence", async () => {
  const { result } = await scenario();
  const hit = result.hits.find((h) => h.reference.organism === "Mycobacterium abscessus complex")!;
  assert.ok(hit.supportingReads.length > 0 && hit.supportingReads.length <= 8);
  for (const r of hit.supportingReads) {
    assert.ok(r.sharedKmers <= r.totalKmers && r.sharedKmers > 0);
    assert.ok(r.fractionShared > 0 && r.fractionShared <= 1);
  }
  const unique = hit.supportingReads.filter((r) => !r.ambiguous);
  for (let i = 1; i < unique.length; i += 1) assert.ok(unique[i - 1].fractionShared >= unique[i].fractionShared, "strongest first");
  assert.equal(result.parameters.windowSize, 300);
});

test("the evidence report answers what / how / against what / how much / ambiguity / limits", async () => {
  const { sequence, result } = await scenario();
  const report = buildEvidenceReport(sequence, result, { simulated: true });
  assert.equal(report.dataKind, "simulated");
  assert.match(report.notice, /SIMULATED BENCHMARK/);
  assert.equal(report.analysed.fileName, "sim.fastq");
  assert.equal(report.method.k, 15);
  assert.ok(report.referenceDatabase.references.length >= 2);
  const f = report.findings.find((x) => x.organism === "Mycobacterium abscessus complex")!;
  assert.equal(f.accession, "MYC_TEST");
  assert.ok(f.uniqueReads > 0 && f.referenceCoveragePercent > 0 && f.estimatedIdentityPercent! > 90);
  assert.ok(f.cannotEstablish.some((c) => /16S rRNA alone cannot reliably separate/.test(c)), "NTM resolution limit is stated");
  assert.ok(f.cannotEstablish.some((c) => /alive|viab|causing disease/i.test(c)));
  assert.ok(f.associationEvidence?.startsWith("Documented association"));
  assert.ok(report.globalLimitations.length === GLOBAL_LIMITATIONS.length);
});

test("observed (non-simulated) reports are labelled research-only and keep ambiguity visible", async () => {
  const a = randomSeq(1500);
  const refs = [ref("Close one", a), ref("Close two", a.split("").map((b, i) => (i % 600 === 0 ? (b === "A" ? "C" : "A") : b)).join(""))];
  const fastq = simulateSample(refs, [{ organism: "Close one", fraction: 1 }], { reads: 800, noiseFraction: 0, seed: 4 });
  const sequence = analyseSequenceText("x.fq", fastq);
  const result = await screenRecords(sequence.records, refs);
  const report = buildEvidenceReport(sequence, result, { simulated: false });
  assert.equal(report.dataKind, "observed");
  assert.match(report.notice, /Not a diagnostic/);
  const f = report.findings.find((x) => x.organism === "Close one")!;
  assert.ok(f.ambiguousWith.includes("Close two"));
  assert.ok(f.cannotEstablish.some((c) => c.includes("Close two")));
  assert.ok(f.cannotEstablish.some((c) => /supplied by the user/.test(c)));
});

test("report text never recommends treatment or claims infection", async () => {
  const { sequence, result } = await scenario();
  const markdown = evidenceReportToMarkdown(buildEvidenceReport(sequence, result, { simulated: false }));
  assert.ok(markdown.includes("Cannot establish"));
  assert.ok(!/\b(you have|is infected|diagnos(?:is|ed) of|should be treated|recommend(?:ed)? (?:antibiotic|treatment))\b/i.test(markdown), "no diagnostic or treatment language");
  assert.ok(/not evidence of an active infection/i.test(markdown));
  assert.ok(markdown.includes("provides no treatment recommendations"));
});

test("an empty result states that absence is not proof of a clean sample", async () => {
  const refs = [ref("Only ref", randomSeq(1500))];
  const sequence = analyseSequenceText("n.fq", simulateSample([ref("Other", randomSeq(1500))], [{ organism: "Other", fraction: 1 }], { reads: 200, noiseFraction: 0, seed: 1 }));
  const result = await screenRecords(sequence.records, refs);
  const md = evidenceReportToMarkdown(buildEvidenceReport(sequence, result, { simulated: false }));
  assert.ok(md.includes("does not show the sample is free of bacteria"));
});

run("evidence reporting");
