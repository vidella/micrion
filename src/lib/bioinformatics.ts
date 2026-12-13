export { retrieveDataset, extractAccession, type DatasetMetadata } from "./publicData";

export type SequenceRecord = {
  id: string;
  description: string;
  sequence: string;
  quality?: string;
};

export type QcSummary = {
  meanQuality: number;
  q30Percent: number;
  perBaseMeanQuality: number[];
  lengthHistogram: { from: number; to: number; count: number }[];
};

export type SequenceReport = {
  fileName: string;
  format: "FASTA" | "FASTQ";
  records: SequenceRecord[];
  totalLength: number;
  minLength: number;
  maxLength: number;
  meanLength: number;
  gcPercent: number;
  n50: number;
  qc?: QcSummary;
  composition: Record<"A" | "C" | "G" | "T" | "N", number>;
  invalidCharacters: Record<string, number>;
  parsedAt: string;
};

export function parseFasta(text: string): SequenceRecord[] {
  const records: SequenceRecord[] = [];
  let current: SequenceRecord | null = null;
  for (const rawLine of text.replace(/\r/g, "").split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith(">")) {
      if (current) records.push(current);
      const header = line.slice(1).trim();
      const [id = `sequence_${records.length + 1}`, ...description] = header.split(/\s+/);
      current = { id, description: description.join(" "), sequence: "" };
    } else {
      if (!current) throw new Error("Invalid FASTA: sequence data appears before the first > header.");
      current.sequence += line.replace(/\s/g, "").toUpperCase();
    }
  }
  if (current) records.push(current);
  if (!records.length) throw new Error("No FASTA records were found.");
  return records;
}

function parseFastq(text: string): SequenceRecord[] {
  const lines = text.replace(/\r/g, "").split("\n").filter((line) => line.length > 0);
  if (lines.length % 4 !== 0) throw new Error("Invalid FASTQ: expected complete four-line records.");
  const records: SequenceRecord[] = [];
  for (let index = 0; index < lines.length; index += 4) {
    if (!lines[index].startsWith("@") || !lines[index + 2].startsWith("+")) {
      throw new Error(`Invalid FASTQ structure near line ${index + 1}.`);
    }
    const sequence = lines[index + 1].trim().toUpperCase();
    const quality = lines[index + 3];
    if (sequence.length !== quality.length) {
      throw new Error(`FASTQ sequence and quality lengths differ for record ${lines[index].slice(1)}.`);
    }
    records.push({ id: lines[index].slice(1).split(/\s+/)[0], description: lines[index].slice(1), sequence, quality });
  }
  return records;
}

function computeN50(lengths: number[]) {
  const sorted = [...lengths].sort((a, b) => b - a);
  const half = sorted.reduce((sum, value) => sum + value, 0) / 2;
  let running = 0;
  for (const value of sorted) {
    running += value;
    if (running >= half) return value;
  }
  return 0;
}

function lengthHistogram(lengths: number[], bins = 12) {
  let min = Infinity;
  let max = -Infinity;
  for (const value of lengths) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!lengths.length) return [];
  const width = Math.max(1, Math.ceil((max - min + 1) / bins));
  const histogram = Array.from({ length: bins }, (_, index) => ({ from: min + index * width, to: min + (index + 1) * width - 1, count: 0 }));
  for (const value of lengths) histogram[Math.min(bins - 1, Math.floor((value - min) / width))].count += 1;
  return histogram;
}

/** Phred+33 quality summary. Q = ASCII code - 33; error probability = 10^(-Q/10). */
function computeQc(records: SequenceRecord[], lengths: number[]): QcSummary {
  const sums: number[] = [];
  const counts: number[] = [];
  let total = 0;
  let bases = 0;
  let q30 = 0;
  for (const record of records) {
    const quality = record.quality || "";
    for (let index = 0; index < quality.length; index += 1) {
      const q = quality.charCodeAt(index) - 33;
      sums[index] = (sums[index] || 0) + q;
      counts[index] = (counts[index] || 0) + 1;
      total += q;
      bases += 1;
      if (q >= 30) q30 += 1;
    }
  }
  return {
    meanQuality: bases ? total / bases : 0,
    q30Percent: bases ? (q30 / bases) * 100 : 0,
    perBaseMeanQuality: sums.map((sum, index) => sum / counts[index]),
    lengthHistogram: lengthHistogram(lengths),
  };
}

export function analyseSequenceText(fileName: string, text: string): SequenceReport {
  if (!text.trim()) throw new Error("The selected file is empty.");
  const format = text.trimStart().startsWith(">") ? "FASTA" : text.trimStart().startsWith("@") ? "FASTQ" : null;
  if (!format) throw new Error("The file does not begin with a FASTA (>) or FASTQ (@) record.");
  const records = format === "FASTA" ? parseFasta(text) : parseFastq(text);
  const composition = { A: 0, C: 0, G: 0, T: 0, N: 0 };
  const invalidCharacters: Record<string, number> = {};
  let totalLength = 0;
  for (const record of records) {
    totalLength += record.sequence.length;
    for (const base of record.sequence) {
      if (base in composition) composition[base as keyof typeof composition] += 1;
      else invalidCharacters[base] = (invalidCharacters[base] || 0) + 1;
    }
  }
  const lengths = records.map((record) => record.sequence.length);
  return {
    fileName,
    format,
    records,
    totalLength,
    minLength: lengths.reduce((a, b) => (b < a ? b : a), Infinity),
    maxLength: lengths.reduce((a, b) => (b > a ? b : a), 0),
    meanLength: totalLength / records.length,
    gcPercent: totalLength ? ((composition.G + composition.C) / totalLength) * 100 : 0,
    n50: computeN50(lengths),
    qc: format === "FASTQ" ? computeQc(records, lengths) : undefined,
    composition,
    invalidCharacters,
    parsedAt: new Date().toISOString(),
  };
}

export function sequenceIdentity(first: SequenceRecord, second: SequenceRecord) {
  const compared = Math.min(first.sequence.length, second.sequence.length);
  if (!compared) return 0;
  let matches = 0;
  for (let index = 0; index < compared; index += 1) {
    if (first.sequence[index] === second.sequence[index]) matches += 1;
  }
  return (matches / compared) * 100;
}

export function downloadSequenceReport(report: SequenceReport) {
  const payload = {
    notice: "Local browser-side sequence summary. Not a clinical result.",
    ...report,
    records: report.records.map(({ id, description, sequence, quality }) => ({
      id,
      description,
      length: sequence.length,
      gcPercent: sequence.length
        ? ((sequence.match(/[GC]/g)?.length || 0) / sequence.length) * 100
        : 0,
      hasQualityScores: Boolean(quality),
    })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${report.fileName.replace(/\.[^.]+$/, "")}-sequence-report.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
