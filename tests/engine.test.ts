import assert from "node:assert/strict";
import { analyseSequenceText } from "../src/lib/bioinformatics";
import { canonicalKmers, screenRecords, simulateSample, type Reference } from "../src/lib/screening";

let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const randomSeq = (n: number) => Array.from({ length: n }, () => "ACGT"[Math.floor(rnd() * 4)]).join("");
const rc = (s: string) => s.split("").reverse().map((b) => ({ A: "T", C: "G", G: "C", T: "A" } as Record<string, string>)[b]).join("");
const mutate = (s: string, every: number) => s.split("").map((b, i) => (i % every === 0 ? (b === "A" ? "C" : "A") : b)).join("");
const ref = (organism: string, sequence: string): Reference => ({ organism, accession: organism.slice(0, 3), description: organism, sequence, origin: "User FASTA" });

const tests: [string, () => Promise<void> | void][] = [];
const test = (name: string, fn: () => Promise<void> | void) => tests.push([name, fn]);

test("canonical k-mers are strand independent", () => {
  const s = randomSeq(200);
  assert.deepEqual([...canonicalKmers(s)].sort(), [...canonicalKmers(rc(s))].sort());
  assert.equal(canonicalKmers(s).length, 200 - 15 + 1);
  assert.equal(canonicalKmers("ACGTNACGT".repeat(1)).length, 0); // N breaks every 15-mer window
});

test("FASTQ QC math", () => {
  // quality chars: I = Q40, + = Q10
  const report = analyseSequenceText("t.fq", "@a\nACGT\n+\nIIII\n@b\nACGTNN\n+\nII++II\n");
  assert.equal(report.format, "FASTQ");
  assert.equal(report.records.length, 2);
  assert.equal(report.minLength, 4);
  assert.equal(report.maxLength, 6);
  assert.equal(report.composition.N, 2);
  assert.ok(Math.abs(report.qc!.meanQuality - (4 * 40 + 4 * 40 + 2 * 10) / 10) < 1e-9);
  assert.ok(Math.abs(report.qc!.q30Percent - 80) < 1e-9);
  assert.equal(report.qc!.perBaseMeanQuality[2], 25);
});

test("N50 and GC for FASTA", () => {
  const report = analyseSequenceText("t.fa", ">a\nGGCC\n>b\nAATTAATT\n>c\nAAAAAA\n");
  assert.equal(report.n50, 6); // sorted 8,6,4; half of 18 = 9; 8 < 9 but 8+6 = 14 >= 9, so N50 = 6
  assert.ok(Math.abs(report.gcPercent - (4 + 0 + 0) / 18 * 100) < 1e-9);
});

test("large inputs do not overflow the call stack", () => {
  const text = Array.from({ length: 300000 }, (_, i) => `>r${i}\nACGTACGTAC`).join("\n");
  const report = analyseSequenceText("big.fa", text);
  assert.equal(report.records.length, 300000);
  assert.equal(report.maxLength, 10);
});

test("recovers a known mixture and rejects noise", async () => {
  const refs = [ref("Alpha coli", randomSeq(1500)), ref("Beta aureus", randomSeq(1500)), ref("Gamma pneumoniae", randomSeq(1500))];
  const fastq = simulateSample(refs, [{ organism: "Alpha coli", fraction: 0.6 }, { organism: "Beta aureus", fraction: 0.4 }], { reads: 3000, noiseFraction: 0.1, seed: 3 });
  const report = analyseSequenceText("sim.fq", fastq);
  const result = await screenRecords(report.records, refs);
  const alpha = result.hits.find((h) => h.reference.organism === "Alpha coli")!;
  const beta = result.hits.find((h) => h.reference.organism === "Beta aureus")!;
  assert.ok(!result.hits.find((h) => h.reference.organism === "Gamma pneumoniae"), "absent organism must not be called");
  assert.equal(alpha.verdict, "strong");
  assert.equal(beta.verdict, "strong");
  assert.ok(Math.abs(alpha.readSharePercent - 60) < 4, `alpha share ${alpha.readSharePercent}`);
  assert.ok(Math.abs(beta.readSharePercent - 40) < 4, `beta share ${beta.readSharePercent}`);
  assert.ok(alpha.identityPercent > 97);
  const noiseShare = result.windowsUnassigned / result.windowsScreened;
  assert.ok(Math.abs(noiseShare - 0.1) < 0.03, `noise ${noiseShare}`);
  console.log(`    alpha ${alpha.readSharePercent.toFixed(1)}% beta ${beta.readSharePercent.toFixed(1)}% unassigned ${(noiseShare * 100).toFixed(1)}% identity ${alpha.identityPercent.toFixed(1)}%`);
});

test("near-identical references are flagged ambiguous, not mis-called", async () => {
  const a = randomSeq(1500);
  const refs = [ref("Close one", a), ref("Close two", mutate(a, 600))]; // 3 differences in 1500 bp
  const fastq = simulateSample(refs, [{ organism: "Close one", fraction: 1 }], { reads: 1500, noiseFraction: 0, seed: 5 });
  const result = await screenRecords(analyseSequenceText("x.fq", fastq).records, refs);
  const one = result.hits.find((h) => h.reference.organism === "Close one")!;
  assert.ok(one.sharedReads > one.uniqueReads, "most reads should be ambiguous between the two relatives");
  assert.ok(one.sharedWith.includes("Close two"));
});

test("related species (~5% divergent) is called with reduced identity", async () => {
  const a = randomSeq(1500);
  const related = ref("Related", mutate(a, 20));
  const result = await screenRecords(analyseSequenceText("x.fq", simulateSample([ref("Source", a)], [{ organism: "Source", fraction: 1 }], { reads: 1000, noiseFraction: 0, seed: 9 })).records, [related]);
  const hit = result.hits[0];
  assert.ok(hit, "a close relative should still be detected");
  assert.ok(hit.identityPercent < 97, `identity ${hit.identityPercent}`);
  assert.notEqual(hit.verdict, "strong");
});

test("long contigs are tiled into windows", async () => {
  const a = randomSeq(1500);
  const contig = randomSeq(2000) + a + randomSeq(2000);
  const result = await screenRecords([{ id: "contig", description: "", sequence: contig }], [ref("Embedded", a)]);
  assert.ok(result.hits[0] && result.hits[0].uniqueReads >= 4, "windows containing the gene should be assigned");
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  ok   ${name}`); } catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${(e as Error).message}`); }
  }
  process.exit(failed ? 1 : 0);
})();
