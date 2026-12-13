import assert from "node:assert/strict";
import { ARTICLES, articleById } from "../src/data/literature";
import { ORGANISMS, PRIORITY_ORGANISMS, organismById, refseqTerm } from "../src/data/organisms";
import { PROCEDURES } from "../src/data/procedures";
import { FEATURES } from "../src/data/features";
import { run, test } from "./harness";

const unique = (values: string[]) => new Set(values).size === values.length;

test("ids are unique across organisms, articles and procedures", () => {
  assert.ok(unique(ORGANISMS.map((o) => o.id)));
  assert.ok(unique(ORGANISMS.map((o) => o.name)));
  assert.ok(unique(ARTICLES.map((a) => a.id)));
  assert.ok(unique(PROCEDURES.map((p) => p.id)));
});

test("the priority panel contains exactly the required organisms", () => {
  const names = PRIORITY_ORGANISMS.map((o) => o.name).sort();
  assert.deepEqual(names, [
    "Cutibacterium acnes",
    "Mycobacterium abscessus complex",
    "Mycobacterium chelonae",
    "Mycobacterium fortuitum",
    "Pseudomonas aeruginosa",
    "Staphylococcus aureus",
    "Streptococcus pyogenes",
  ]);
  assert.equal(ORGANISMS.filter((o) => !o.priority).length, 11, "the 11 other original organisms are kept as the secondary panel");
  assert.equal(ORGANISMS.length, 18);
});

test("every cross-reference resolves", () => {
  for (const o of ORGANISMS) for (const id of o.association.articleIds) assert.ok(articleById(id), `${o.id} -> ${id}`);
  for (const a of ARTICLES) for (const id of a.organisms) assert.ok(organismById(id), `${a.id} -> ${id}`);
  for (const p of PROCEDURES) {
    for (const r of p.reportedOrganisms) {
      if (r.organismId) assert.ok(organismById(r.organismId), `${p.id} -> ${r.organismId}`);
      for (const id of r.articleIds) assert.ok(articleById(id), `${p.id} -> ${id}`);
    }
    for (const c of p.complications) for (const id of c.articleIds) assert.ok(articleById(id), `${p.id} complication -> ${id}`);
    for (const m of p.molecularStudies) assert.ok(articleById(m.articleId));
    for (const s of p.sampleTypes) for (const id of s.articleIds) assert.ok(articleById(id));
  }
  for (const o of ORGANISMS) for (const procedureId of o.association.procedures) assert.ok(PROCEDURES.some((p) => p.id === procedureId));
});

test("a 'documented' or 'limited' association always has at least one supporting citation", () => {
  for (const o of ORGANISMS) {
    if (o.association.tier !== "coverage") assert.ok(o.association.articleIds.length > 0, o.id);
    if (o.association.tier === "documented") assert.ok(o.association.procedures.length > 0, o.id);
  }
});

test("organisms listed as reported in a procedure have a literature entry that names them", () => {
  for (const p of PROCEDURES) {
    for (const r of p.reportedOrganisms) {
      if (!r.organismId) continue;
      const supported = r.articleIds.some((id) => articleById(id)!.organisms.includes(r.organismId!));
      assert.ok(supported, `${p.id}: ${r.organismId} not backed by an article listing the organism`);
    }
  }
});

test("literature entries are traceable and not fabricated-looking", () => {
  for (const a of ARTICLES) {
    assert.ok(a.url.startsWith("https://"), a.id);
    assert.ok(a.year >= 1990 && a.year <= 2026, a.id);
    assert.ok(a.summary.length > 40, a.id);
    if (a.doi) assert.match(a.doi, /^10\.\d{4,9}\/\S+$/, a.id);
    if (a.pmid) assert.match(a.pmid, /^\d{5,9}$/, a.id);
    assert.ok(a.doi || a.pmid || a.url, a.id);
    if (a.linkType === "search") assert.ok(a.url.includes("pubmed.ncbi.nlm.nih.gov/?term="), a.id);
  }
});

test("dermal fillers is the only initial research focus", () => {
  assert.deepEqual(PROCEDURES.filter((p) => p.initialFocus).map((p) => p.id), ["dermal-fillers"]);
  assert.equal(PROCEDURES.length, 5);
});

test("RefSeq query is built from the organism name, never from a hard-coded accession", () => {
  assert.equal(refseqTerm("Mycobacterium chelonae"), '"Mycobacterium chelonae"[Organism] AND 16S ribosomal RNA[Title] AND refseq[filter] AND 1200:1700[SLEN]');
  for (const o of ORGANISMS) assert.ok(o.searchNames.length >= 1 && o.searchNames[0].length > 5, o.id);
});

test("planned features are never marked as implemented, and every planned item is labelled planned", () => {
  for (const f of FEATURES) assert.equal(f.status === "planned", f.kind === "planned", f.id);
  assert.ok(FEATURES.some((f) => f.id === "ref-genome" && f.status === "planned"));
  assert.ok(FEATURES.some((f) => f.id === "real-validation" && f.status === "planned"));
});

run("curated data integrity");
