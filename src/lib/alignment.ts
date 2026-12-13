/**
 * Sequence comparison engine for the Genomic Comparison module.
 *
 * Implemented (and unit tested):
 *  - Pairwise Needleman-Wunsch alignment, global or "overlap" (free end gaps), linear gap cost
 *  - Identity statistics and variant listing (SNVs and merged insertions/deletions)
 *  - Approximate multiple sequence alignment by the center-star method
 *  - Pairwise-deletion p and Jukes-Cantor distances, diversity statistics
 *  - Neighbour-joining tree and Newick output
 *
 * Not implemented: affine gap costs, profile alignment, bootstrap support, ML trees, genome-scale alignment.
 * Intended for a few short sequences (for example 16S or other marker genes), not genomes.
 */

export type AlignMode = "global" | "overlap";

export const ALIGN_LIMITS = { minSequences: 2, maxSequences: 12, minLength: 20, maxLength: 3000 };

export const DEFAULT_SCORING = { match: 2, mismatch: -3, gap: -4 };

const COMPLEMENT: Record<string, string> = { A: "T", C: "G", G: "C", T: "A", N: "N" };

export function reverseComplement(sequence: string) {
  let out = "";
  for (let index = sequence.length - 1; index >= 0; index -= 1) out += COMPLEMENT[sequence[index]] ?? "N";
  return out;
}

/** Upper-case, U to T, and any symbol other than A/C/G/T becomes N. Gaps and whitespace are removed. */
export function cleanSequence(raw: string) {
  return raw
    .toUpperCase()
    .replace(/[\s\-.*]/g, "")
    .replace(/U/g, "T")
    .replace(/[^ACGT]/g, "N");
}

/* ---------------------------------------------------------------- pairwise */

export type PairwiseAlignment = {
  mode: AlignMode;
  a: string;
  b: string;
  score: number;
  /** Columns in the compared region (all columns for global; first to last column where both sequences have a base for overlap). */
  comparedColumns: number;
  regionStart: number;
  regionEnd: number;
  matches: number;
  mismatches: number;
  gapColumns: number;
  /** matches / comparedColumns × 100 */
  identityPercent: number;
  /** matches / (matches + mismatches) × 100: ignores gap columns. */
  ungappedIdentityPercent: number;
};

export function alignPair(first: string, second: string, options: { mode?: AlignMode; match?: number; mismatch?: number; gap?: number } = {}): PairwiseAlignment {
  const { mode = "global", match, mismatch, gap } = { ...DEFAULT_SCORING, ...options };
  const a = first;
  const b = second;
  const n = a.length;
  const m = b.length;
  if (!n || !m) throw new Error("Cannot align an empty sequence.");
  const width = m + 1;
  const free = mode === "overlap";
  const trace = new Uint8Array((n + 1) * width); // 1 diagonal, 2 gap in b (consume a), 3 gap in a (consume b)
  let previous = new Int32Array(width);
  let current = new Int32Array(width);
  const lastColumn = new Int32Array(n + 1);
  for (let j = 1; j <= m; j += 1) {
    previous[j] = free ? 0 : j * gap;
    trace[j] = 3;
  }
  lastColumn[0] = previous[m];
  for (let i = 1; i <= n; i += 1) {
    current[0] = free ? 0 : i * gap;
    trace[i * width] = 2;
    const ca = a.charCodeAt(i - 1);
    const aIsN = ca === 78;
    for (let j = 1; j <= m; j += 1) {
      const cb = b.charCodeAt(j - 1);
      let best = previous[j - 1] + (ca === cb && !aIsN ? match : mismatch);
      let direction = 1;
      const up = previous[j] + gap;
      if (up > best) {
        best = up;
        direction = 2;
      }
      const left = current[j - 1] + gap;
      if (left > best) {
        best = left;
        direction = 3;
      }
      current[j] = best;
      trace[i * width + j] = direction;
    }
    lastColumn[i] = current[m];
    const swap = previous;
    previous = current;
    current = swap;
  }
  // `previous` now holds row n.
  let endI = n;
  let endJ = m;
  let score = previous[m];
  if (free) {
    for (let j = 0; j <= m; j += 1) {
      if (previous[j] > score) {
        score = previous[j];
        endI = n;
        endJ = j;
      }
    }
    for (let i = 0; i <= n; i += 1) {
      if (lastColumn[i] > score) {
        score = lastColumn[i];
        endI = i;
        endJ = m;
      }
    }
  }
  const outA: string[] = [];
  const outB: string[] = [];
  for (let j = m; j > endJ; j -= 1) {
    outA.push("-");
    outB.push(b[j - 1]);
  }
  for (let i = n; i > endI; i -= 1) {
    outA.push(a[i - 1]);
    outB.push("-");
  }
  let i = endI;
  let j = endJ;
  while (i > 0 || j > 0) {
    const direction = trace[i * width + j];
    if (direction === 1) {
      outA.push(a[i - 1]);
      outB.push(b[j - 1]);
      i -= 1;
      j -= 1;
    } else if (direction === 2) {
      outA.push(a[i - 1]);
      outB.push("-");
      i -= 1;
    } else {
      outA.push("-");
      outB.push(b[j - 1]);
      j -= 1;
    }
  }
  const alignedA = outA.reverse().join("");
  const alignedB = outB.reverse().join("");
  return summariseAlignment(alignedA, alignedB, mode, score);
}

function summariseAlignment(a: string, b: string, mode: AlignMode, score: number): PairwiseAlignment {
  let regionStart = 0;
  let regionEnd = a.length - 1;
  if (mode === "overlap") {
    regionStart = -1;
    for (let c = 0; c < a.length; c += 1) {
      if (a[c] !== "-" && b[c] !== "-") {
        if (regionStart < 0) regionStart = c;
        regionEnd = c;
      }
    }
    if (regionStart < 0) {
      regionStart = 0;
      regionEnd = -1;
    }
  }
  let matches = 0;
  let mismatches = 0;
  let gapColumns = 0;
  for (let c = regionStart; c <= regionEnd; c += 1) {
    if (a[c] === "-" || b[c] === "-") gapColumns += 1;
    else if (a[c] === b[c] && a[c] !== "N") matches += 1;
    else mismatches += 1;
  }
  const comparedColumns = Math.max(0, regionEnd - regionStart + 1);
  return {
    mode,
    a,
    b,
    score,
    comparedColumns,
    regionStart,
    regionEnd,
    matches,
    mismatches,
    gapColumns,
    identityPercent: comparedColumns ? (matches / comparedColumns) * 100 : 0,
    ungappedIdentityPercent: matches + mismatches ? (matches / (matches + mismatches)) * 100 : 0,
  };
}

export type Variant = {
  type: "SNV" | "insertion" | "deletion";
  /** 1-based position in sequence A (for an insertion: the base after which the insertion occurs, 0 = before the first base). */
  positionA: number;
  /** 1-based position in sequence B (for a deletion: the base after which the deletion occurs). */
  positionB: number;
  refAllele: string;
  altAllele: string;
  length: number;
};

/** Variants of B relative to A within the compared region. Adjacent gap columns are merged into one indel. */
export function listVariants(alignment: PairwiseAlignment): Variant[] {
  const { a, b, regionStart, regionEnd } = alignment;
  const variants: Variant[] = [];
  let positionA = 0;
  let positionB = 0;
  let column = 0;
  while (column < a.length) {
    const inRegion = column >= regionStart && column <= regionEnd;
    if (a[column] !== "-" && b[column] !== "-") {
      positionA += 1;
      positionB += 1;
      if (inRegion && a[column] !== b[column]) {
        variants.push({ type: "SNV", positionA, positionB, refAllele: a[column], altAllele: b[column], length: 1 });
      }
      column += 1;
    } else if (a[column] === "-") {
      const startPosA = positionA;
      let inserted = "";
      const startPosB = positionB + 1;
      while (column < a.length && a[column] === "-") {
        if (b[column] !== "-") {
          positionB += 1;
          inserted += b[column];
        }
        column += 1;
      }
      if (inRegion && inserted) variants.push({ type: "insertion", positionA: startPosA, positionB: startPosB, refAllele: "-", altAllele: inserted, length: inserted.length });
    } else {
      const startPosB = positionB;
      const startPosA = positionA + 1;
      let deleted = "";
      while (column < a.length && b[column] === "-") {
        if (a[column] !== "-") {
          positionA += 1;
          deleted += a[column];
        }
        column += 1;
      }
      if (inRegion && deleted) variants.push({ type: "deletion", positionA: startPosA, positionB: startPosB, refAllele: deleted, altAllele: "-", length: deleted.length });
    }
  }
  return variants;
}

/* --------------------------------------------------------------- k-mer helpers */

function kmerSet(sequence: string, k: number) {
  const set = new Set<string>();
  for (let i = 0; i + k <= sequence.length; i += 1) {
    const word = sequence.slice(i, i + k);
    if (!word.includes("N")) set.add(word);
  }
  return set;
}

function sharedCount(first: Set<string>, second: Set<string>) {
  let shared = 0;
  const [small, large] = first.size < second.size ? [first, second] : [second, first];
  for (const word of small) if (large.has(word)) shared += 1;
  return shared;
}

/** Flips `sequence` to its reverse complement if that shares more 10-mers with `reference`. */
export function orientToReference(reference: string, sequence: string) {
  const k = 10;
  const referenceSet = kmerSet(reference, k);
  const forward = sharedCount(referenceSet, kmerSet(sequence, k));
  const reversed = sharedCount(referenceSet, kmerSet(reverseComplement(sequence), k));
  return reversed > forward ? { sequence: reverseComplement(sequence), flipped: true } : { sequence, flipped: false };
}

/* ------------------------------------------------------------------- MSA */

export type MsaInput = { id: string; sequence: string };

export type Msa = {
  ids: string[];
  aligned: string[];
  centerIndex: number;
  length: number;
  method: "center-star";
};

/**
 * Approximate multiple sequence alignment (center-star). The center is the sequence with the largest total shared
 * 8-mer count; every other sequence is globally aligned to it and the alignments are merged on the center's coordinates.
 * Results depend on the center choice and are not guaranteed optimal. Do not interpret as a curated alignment.
 */
export function centerStarMsa(inputs: MsaInput[]): Msa {
  const count = inputs.length;
  if (count < 1) throw new Error("No sequences supplied.");
  if (count === 1) return { ids: [inputs[0].id], aligned: [inputs[0].sequence], centerIndex: 0, length: inputs[0].sequence.length, method: "center-star" };
  const sets = inputs.map((input) => kmerSet(input.sequence, 8));
  let centerIndex = 0;
  let bestTotal = -1;
  for (let i = 0; i < count; i += 1) {
    let total = 0;
    for (let j = 0; j < count; j += 1) if (i !== j) total += sharedCount(sets[i], sets[j]);
    if (total > bestTotal) {
      bestTotal = total;
      centerIndex = i;
    }
  }
  const center = inputs[centerIndex].sequence;
  const L = center.length;
  const maxInsertion = new Array<number>(L + 1).fill(0);
  type Merged = { slots: string[]; columns: string[] };
  const merged: (Merged | null)[] = inputs.map(() => null);
  inputs.forEach((input, index) => {
    if (index === centerIndex) return;
    const alignment = alignPair(center, input.sequence, { mode: "global" });
    const slots = new Array<string>(L + 1).fill("");
    const columns = new Array<string>(L).fill("-");
    let centerPosition = 0;
    for (let c = 0; c < alignment.a.length; c += 1) {
      if (alignment.a[c] === "-") {
        slots[centerPosition] += alignment.b[c];
      } else {
        columns[centerPosition] = alignment.b[c];
        centerPosition += 1;
      }
    }
    for (let p = 0; p <= L; p += 1) if (slots[p].length > maxInsertion[p]) maxInsertion[p] = slots[p].length;
    merged[index] = { slots, columns };
  });
  const aligned = inputs.map((input, index) => {
    let row = "";
    for (let p = 0; p <= L; p += 1) {
      const slot = index === centerIndex ? "" : merged[index]!.slots[p];
      row += slot + "-".repeat(maxInsertion[p] - slot.length);
      if (p < L) row += index === centerIndex ? center[p] : merged[index]!.columns[p];
    }
    return row;
  });
  return { ids: inputs.map((input) => input.id), aligned, centerIndex, length: aligned[0].length, method: "center-star" };
}

/* ---------------------------------------------------- distances and diversity */

export type PairDistance = { compared: number; differences: number; p: number; jc: number };

/** Pairwise-deletion distance between two aligned rows: only columns where both rows have an A/C/G/T are used. */
export function pairDistance(rowA: string, rowB: string): PairDistance {
  let compared = 0;
  let differences = 0;
  for (let c = 0; c < rowA.length; c += 1) {
    const x = rowA[c];
    const y = rowB[c];
    if (x === "-" || y === "-" || x === "N" || y === "N") continue;
    compared += 1;
    if (x !== y) differences += 1;
  }
  const p = compared ? differences / compared : NaN;
  const jc = Number.isNaN(p) ? NaN : p >= 0.75 ? Infinity : -0.75 * Math.log(1 - (4 / 3) * p);
  return { compared, differences, p, jc };
}

export type DistanceMatrices = { p: number[][]; jc: number[][]; identityPercent: number[][]; compared: number[][] };

export function distanceMatrices(aligned: string[]): DistanceMatrices {
  const n = aligned.length;
  const make = () => Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const result = { p: make(), jc: make(), identityPercent: make(), compared: make() };
  for (let i = 0; i < n; i += 1) {
    result.identityPercent[i][i] = 100;
    result.compared[i][i] = aligned[i].replace(/[-N]/g, "").length;
    for (let j = i + 1; j < n; j += 1) {
      const d = pairDistance(aligned[i], aligned[j]);
      result.p[i][j] = result.p[j][i] = d.p;
      result.jc[i][j] = result.jc[j][i] = d.jc;
      result.identityPercent[i][j] = result.identityPercent[j][i] = d.compared ? (1 - d.p) * 100 : NaN;
      result.compared[i][j] = result.compared[j][i] = d.compared;
    }
  }
  return result;
}

export type DiversitySummary = {
  sequences: number;
  alignmentLength: number;
  conservedColumns: number;
  variableColumns: number;
  columnsWithGaps: number;
  /** Mean pairwise p-distance (differences per compared site): a nucleotide-diversity estimate for these sequences only. */
  meanPairwiseP: number;
  minPairwiseP: number;
  maxPairwiseP: number;
};

export function diversitySummary(aligned: string[]): DiversitySummary {
  const n = aligned.length;
  const length = n ? aligned[0].length : 0;
  let conserved = 0;
  let variable = 0;
  let gaps = 0;
  for (let c = 0; c < length; c += 1) {
    const residues = new Set<string>();
    let hasGap = false;
    for (let r = 0; r < n; r += 1) {
      const ch = aligned[r][c];
      if (ch === "-") hasGap = true;
      else if (ch !== "N") residues.add(ch);
    }
    if (hasGap) gaps += 1;
    else if (residues.size === 1) conserved += 1;
    if (residues.size > 1) variable += 1;
  }
  const values: number[] = [];
  for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) {
    const d = pairDistance(aligned[i], aligned[j]);
    if (!Number.isNaN(d.p)) values.push(d.p);
  }
  return {
    sequences: n,
    alignmentLength: length,
    conservedColumns: conserved,
    variableColumns: variable,
    columnsWithGaps: gaps,
    meanPairwiseP: values.length ? values.reduce((s, v) => s + v, 0) / values.length : NaN,
    minPairwiseP: values.length ? Math.min(...values) : NaN,
    maxPairwiseP: values.length ? Math.max(...values) : NaN,
  };
}

/* ------------------------------------------------------- neighbour-joining */

export type TreeNode = { name?: string; length: number; children: TreeNode[] };

export type NjResult = { root: TreeNode; newick: string; negativeBranchesClamped: number; saturated: boolean };

/** Standard neighbour-joining (Saitou & Nei 1987). The final two clusters are joined at a root placed at the midpoint of their distance. */
export function neighborJoining(names: string[], distances: number[][]): NjResult {
  const n = names.length;
  if (n < 2) throw new Error("A tree needs at least two sequences.");
  let saturated = false;
  const dist = distances.map((row) =>
    row.map((value) => {
      if (!Number.isFinite(value)) {
        saturated = true;
        return 3;
      }
      return value;
    }),
  );
  let nodes: TreeNode[] = names.map((name) => ({ name, length: 0, children: [] }));
  let ids = names.map((_, index) => index);
  const d = new Map<string, number>();
  const key = (x: number, y: number) => (x < y ? `${x}:${y}` : `${y}:${x}`);
  for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) d.set(key(i, j), dist[i][j]);
  let nextId = n;
  let clamped = 0;
  const clampLength = (value: number) => {
    if (value < 0) {
      clamped += 1;
      return 0;
    }
    return value;
  };
  while (nodes.length > 2) {
    const size = nodes.length;
    const r = ids.map((x) => ids.reduce((sum, y) => (x === y ? sum : sum + d.get(key(x, y))!), 0));
    let bestI = 0;
    let bestJ = 1;
    let bestQ = Infinity;
    for (let i = 0; i < size; i += 1) {
      for (let j = i + 1; j < size; j += 1) {
        const q = (size - 2) * d.get(key(ids[i], ids[j]))! - r[i] - r[j];
        if (q < bestQ) {
          bestQ = q;
          bestI = i;
          bestJ = j;
        }
      }
    }
    const dij = d.get(key(ids[bestI], ids[bestJ]))!;
    const li = dij / 2 + (r[bestI] - r[bestJ]) / (2 * (size - 2));
    const lj = dij - li;
    nodes[bestI].length = clampLength(li);
    nodes[bestJ].length = clampLength(lj);
    const joined: TreeNode = { length: 0, children: [nodes[bestI], nodes[bestJ]] };
    const newId = nextId;
    nextId += 1;
    const remaining: number[] = [];
    for (let k = 0; k < size; k += 1) {
      if (k === bestI || k === bestJ) continue;
      remaining.push(k);
      d.set(key(newId, ids[k]), (d.get(key(ids[bestI], ids[k]))! + d.get(key(ids[bestJ], ids[k]))! - dij) / 2);
    }
    nodes = [...remaining.map((k) => nodes[k]), joined];
    ids = [...remaining.map((k) => ids[k]), newId];
  }
  const last = d.get(key(ids[0], ids[1]))!;
  nodes[0].length = clampLength(last / 2);
  nodes[1].length = clampLength(last / 2);
  const root: TreeNode = { length: 0, children: nodes };
  return { root, newick: toNewick(root) + ";", negativeBranchesClamped: clamped, saturated };
}

const newickName = (name: string) => name.replace(/[\s()[\]:;,']/g, "_");

export function toNewick(node: TreeNode, isRoot = true): string {
  const label = node.children.length ? `(${node.children.map((child) => toNewick(child, false)).join(",")})` : newickName(node.name ?? "");
  return isRoot ? label : `${label}:${Number(node.length.toFixed(6))}`;
}

/** Sum of branch lengths between every pair of leaves (patristic distances), keyed by leaf name. */
export function leafDistances(root: TreeNode): Map<string, Map<string, number>> {
  const result = new Map<string, Map<string, number>>();
  const walk = (node: TreeNode): Map<string, number> => {
    if (!node.children.length) return new Map([[node.name ?? "", 0]]);
    const collected = node.children.map((child) => {
      const below = walk(child);
      const shifted = new Map<string, number>();
      for (const [name, value] of below) shifted.set(name, value + child.length);
      return shifted;
    });
    for (let i = 0; i < collected.length; i += 1) {
      for (let j = i + 1; j < collected.length; j += 1) {
        for (const [x, dx] of collected[i]) {
          for (const [y, dy] of collected[j]) {
            if (!result.has(x)) result.set(x, new Map());
            if (!result.has(y)) result.set(y, new Map());
            result.get(x)!.set(y, dx + dy);
            result.get(y)!.set(x, dx + dy);
          }
        }
      }
    }
    const all = new Map<string, number>();
    for (const part of collected) for (const [name, value] of part) all.set(name, value);
    return all;
  };
  walk(root);
  return result;
}

/* ------------------------------------------------------------ validation */

export type PreparedSet = { inputs: MsaInput[]; notes: string[] };

/** Cleans, de-duplicates ids, orients sequences to the first one and enforces the size limits. Throws a readable Error. */
export function prepareSequences(records: { id: string; sequence: string }[], options: { autoOrient?: boolean } = {}): PreparedSet {
  const { autoOrient = true } = options;
  if (records.length < ALIGN_LIMITS.minSequences) throw new Error(`Provide at least ${ALIGN_LIMITS.minSequences} sequences to compare.`);
  if (records.length > ALIGN_LIMITS.maxSequences) throw new Error(`This module compares at most ${ALIGN_LIMITS.maxSequences} sequences at a time (received ${records.length}).`);
  const notes: string[] = [];
  const seen = new Map<string, number>();
  const inputs: MsaInput[] = records.map((record, index) => {
    const sequence = cleanSequence(record.sequence);
    if (sequence.length < ALIGN_LIMITS.minLength) throw new Error(`"${record.id}" is shorter than ${ALIGN_LIMITS.minLength} bases.`);
    if (sequence.length > ALIGN_LIMITS.maxLength) throw new Error(`"${record.id}" is ${sequence.length.toLocaleString()} bases. This module is limited to ${ALIGN_LIMITS.maxLength.toLocaleString()} bases per sequence; genome-scale alignment is not implemented.`);
    const nCount = (sequence.match(/N/g) || []).length;
    if (nCount / sequence.length > 0.1) notes.push(`"${record.id}": ${((nCount / sequence.length) * 100).toFixed(0)}% ambiguous or non-ACGT bases; comparisons are less reliable.`);
    const base = record.id || `sequence_${index + 1}`;
    const times = seen.get(base) ?? 0;
    seen.set(base, times + 1);
    return { id: times ? `${base}_${times + 1}` : base, sequence };
  });
  if (autoOrient) {
    for (let i = 1; i < inputs.length; i += 1) {
      const oriented = orientToReference(inputs[0].sequence, inputs[i].sequence);
      if (oriented.flipped) {
        inputs[i] = { ...inputs[i], sequence: oriented.sequence };
        notes.push(`"${inputs[i].id}" was reverse-complemented to match the orientation of "${inputs[0].id}".`);
      }
    }
  }
  return { inputs, notes };
}
