import assert from "node:assert/strict";
import { alignPair, centerStarMsa, cleanSequence, diversitySummary, distanceMatrices, leafDistances, listVariants, neighborJoining, orientToReference, pairDistance, prepareSequences, reverseComplement } from "../src/lib/alignment";
import { randomSeq, run, test } from "./harness";

const strip = (row: string) => row.replace(/-/g, "");

test("identical sequences align at 100% identity with no variants", () => {
  const s = randomSeq(300);
  const aln = alignPair(s, s);
  assert.equal(aln.identityPercent, 100);
  assert.equal(aln.mismatches, 0);
  assert.equal(listVariants(aln).length, 0);
});

test("a single substitution is reported as one SNV at the right position", () => {
  const s = randomSeq(200);
  const t = s.slice(0, 99) + (s[99] === "A" ? "C" : "A") + s.slice(100);
  const aln = alignPair(s, t);
  const variants = listVariants(aln);
  assert.equal(variants.length, 1);
  assert.equal(variants[0].type, "SNV");
  assert.equal(variants[0].positionA, 100);
  assert.equal(variants[0].refAllele, s[99]);
  assert.equal(variants[0].altAllele, t[99]);
  assert.ok(Math.abs(aln.identityPercent - 99.5) < 1e-9);
});

test("insertions and deletions are merged into single events", () => {
  const s = randomSeq(200);
  const withInsertion = s.slice(0, 100) + "GGGGG" + s.slice(100);
  const ins = listVariants(alignPair(s, withInsertion));
  assert.equal(ins.length, 1);
  assert.equal(ins[0].type, "insertion");
  assert.equal(ins[0].length, 5);
  const del = listVariants(alignPair(withInsertion, s));
  assert.equal(del.length, 1);
  assert.equal(del[0].type, "deletion");
  assert.equal(del[0].length, 5);
});

test("alignment rows reproduce the input sequences once gaps are removed", () => {
  const a = randomSeq(400);
  const b = a.slice(30, 150) + "ACGTACGT" + a.slice(160, 380);
  for (const mode of ["global", "overlap"] as const) {
    const aln = alignPair(a, b, { mode });
    assert.equal(strip(aln.a), a, mode);
    assert.equal(strip(aln.b), b, mode);
    assert.equal(aln.a.length, aln.b.length);
  }
});

test("overlap mode ignores free end gaps when one sequence is a fragment", () => {
  const full = randomSeq(600);
  const fragment = full.slice(200, 400);
  const overlap = alignPair(full, fragment, { mode: "overlap" });
  assert.equal(overlap.identityPercent, 100);
  assert.equal(overlap.comparedColumns, 200);
  const global = alignPair(full, fragment, { mode: "global" });
  assert.ok(global.identityPercent < 50, "global mode counts the end gaps");
});

test("N never counts as a match", () => {
  const aln = alignPair("ACGTNACGTACGTACGTACGT", "ACGTNACGTACGTACGTACGT");
  assert.equal(aln.mismatches, 1);
});

test("reverse-complemented input is detected and flipped", () => {
  const s = randomSeq(300);
  const flipped = orientToReference(s, reverseComplement(s));
  assert.equal(flipped.flipped, true);
  assert.equal(flipped.sequence, s);
  assert.equal(orientToReference(s, s).flipped, false);
  assert.equal(reverseComplement(reverseComplement(s)), s);
});

test("cleanSequence normalises case, U, gaps and non-ACGT symbols", () => {
  assert.equal(cleanSequence("acg u-n r\n"), "ACGTNN");
});

test("center-star MSA preserves every sequence and yields equal-length rows", () => {
  const base = randomSeq(300);
  const seqs = [
    { id: "a", sequence: base },
    { id: "b", sequence: base.slice(0, 100) + "TTT" + base.slice(100) },
    { id: "c", sequence: base.slice(0, 50) + base.slice(60) },
    { id: "d", sequence: base.slice(0, 150) + (base[150] === "A" ? "C" : "A") + base.slice(151) },
  ];
  const msa = centerStarMsa(seqs);
  assert.equal(msa.aligned.length, 4);
  for (const row of msa.aligned) assert.equal(row.length, msa.length);
  seqs.forEach((s, i) => assert.equal(strip(msa.aligned[i]), s.sequence));
  const summary = diversitySummary(msa.aligned);
  assert.ok(summary.variableColumns >= 1);
  assert.ok(summary.columnsWithGaps >= 3);
});

test("pairwise-deletion distances ignore gap columns", () => {
  const d = pairDistance("ACGT--ACGT", "ACGTTTACGA");
  assert.equal(d.compared, 8);
  assert.equal(d.differences, 1);
  assert.ok(Math.abs(d.p - 0.125) < 1e-12);
  assert.ok(d.jc > d.p, "Jukes-Cantor corrects upward");
  assert.equal(pairDistance("AAAA", "CCCC").jc, Infinity);
});

test("distance matrices are symmetric with a 100% identity diagonal", () => {
  const msa = centerStarMsa([{ id: "x", sequence: randomSeq(200) }, { id: "y", sequence: randomSeq(200) }, { id: "z", sequence: randomSeq(200) }]);
  const m = distanceMatrices(msa.aligned);
  for (let i = 0; i < 3; i += 1) {
    assert.equal(m.identityPercent[i][i], 100);
    for (let j = 0; j < 3; j += 1) assert.equal(m.p[i][j], m.p[j][i]);
  }
});

test("neighbour-joining reproduces an additive tree exactly", () => {
  // ((A:2,B:3):4,(C:5,D:1)) with the internal branch of length 4: AB=5, CD=6, AC=11, AD=7+... compute patristic
  const names = ["A", "B", "C", "D"];
  const dist = [
    [0, 5, 11, 7],
    [5, 0, 12, 8],
    [11, 12, 0, 6],
    [7, 8, 6, 0],
  ];
  const { root, newick } = neighborJoining(names, dist);
  const patristic = leafDistances(root);
  names.forEach((x, i) => names.forEach((y, j) => { if (i !== j) assert.ok(Math.abs(patristic.get(x)!.get(y)! - dist[i][j]) < 1e-9, `${x}-${y}`); }));
  assert.ok(newick.endsWith(";") && newick.includes("A") && newick.includes("D"));
});

test("neighbour-joining handles two and three taxa", () => {
  const two = neighborJoining(["A", "B"], [[0, 0.2], [0.2, 0]]);
  assert.ok(Math.abs(leafDistances(two.root).get("A")!.get("B")! - 0.2) < 1e-12);
  const three = neighborJoining(["A", "B", "C"], [[0, 3, 4], [3, 0, 5], [4, 5, 0]]);
  const p = leafDistances(three.root);
  assert.ok(Math.abs(p.get("A")!.get("B")! - 3) < 1e-9 && Math.abs(p.get("B")!.get("C")! - 5) < 1e-9);
});

test("tree recovers the expected grouping from related sequences", () => {
  const root = randomSeq(500);
  const mut = (s: string, every: number, offset: number) => s.split("").map((b, i) => (i % every === offset ? (b === "A" ? "C" : "A") : b)).join("");
  const a = mut(root, 50, 0);
  const b = mut(a, 100, 7); // b is a close relative of a
  const c = mut(root, 20, 3);
  const msa = centerStarMsa([{ id: "a", sequence: a }, { id: "b", sequence: b }, { id: "c", sequence: c }, { id: "root", sequence: root }]);
  const { root: tree } = neighborJoining(msa.ids, distanceMatrices(msa.aligned).jc);
  const d = leafDistances(tree);
  assert.ok(d.get("a")!.get("b")! < d.get("a")!.get("c")!, "a is closer to b than to c");
});

test("prepareSequences enforces limits and orients sequences", () => {
  const s = randomSeq(200);
  assert.throws(() => prepareSequences([{ id: "one", sequence: s }]), /at least 2/);
  assert.throws(() => prepareSequences([{ id: "a", sequence: s }, { id: "b", sequence: "ACGT" }]), /shorter/);
  assert.throws(() => prepareSequences([{ id: "a", sequence: s }, { id: "b", sequence: randomSeq(3001) }]), /limited to 3,000/);
  const prepared = prepareSequences([{ id: "a", sequence: s }, { id: "a", sequence: reverseComplement(s) }]);
  assert.equal(prepared.inputs[1].id, "a_2");
  assert.equal(prepared.inputs[1].sequence, s);
  assert.ok(prepared.notes.some((n) => n.includes("reverse-complemented")));
});

run("alignment engine");
