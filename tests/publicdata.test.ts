import assert from "node:assert/strict";
import { accessionType, enaFiles, extractAccession, organismSraTerms, parseSraSummary, xmlAttr, xmlText } from "../src/lib/publicData";
import { run, test } from "./harness";

// Shaped like the `expxml` / `runs` fields returned by NCBI esummary for db=sra (values are invented test data).
const EXPXML =
  '<Summary><Title>Test amplicon study &amp; more</Title><Platform instrument_model="Illumina MiSeq">ILLUMINA</Platform><Statistics total_runs="1" total_spots="1000" total_bases="300000" total_size="1" load_done="true" cluster_name="public"/></Summary>' +
  '<Submitter acc="SRA000001" center_name="TEST CENTER" contact_name="x" lab_name=""/><Experiment acc="SRX000001" ver="1" status="public" name="exp name"/><Study acc="SRP000001" name="study name"/>' +
  '<Organism taxid="36809" ScientificName="Mycobacteroides abscessus"/><Sample acc="SRS000001" name=""/><Instrument ILLUMINA="Illumina MiSeq"/>' +
  "<Library_descriptor><LIBRARY_NAME>lib1</LIBRARY_NAME><LIBRARY_STRATEGY>AMPLICON</LIBRARY_STRATEGY><LIBRARY_SOURCE>GENOMIC</LIBRARY_SOURCE><LIBRARY_SELECTION>PCR</LIBRARY_SELECTION><LIBRARY_LAYOUT><PAIRED/></LIBRARY_LAYOUT></Library_descriptor>" +
  "<Bioproject>PRJNA000001</Bioproject><Biosample>SAMN00000001</Biosample>";
const RUNS = '<Run acc="SRR000001" total_spots="1000" total_bases="300000" load_done="true" is_public="true" cluster_name="public" static_data_available="true"/>';

test("accession extraction accepts bare accessions and URLs and rejects others", () => {
  assert.equal(extractAccession("  prjna123456 "), "PRJNA123456");
  assert.equal(extractAccession("https://www.ncbi.nlm.nih.gov/sra/?term=SRR1234567"), "SRR1234567");
  assert.equal(extractAccession("GSE12345"), "GSE12345");
  assert.throws(() => extractAccession("hello"), /No supported accession/);
  assert.equal(accessionType("SRR1"), "Sequencing run");
  assert.equal(accessionType("PRJEB5"), "BioProject / study");
});

test("SRA esummary XML is parsed into study, sample, platform and library fields", () => {
  const p = parseSraSummary(EXPXML, RUNS);
  assert.equal(p.title, "Test amplicon study & more");
  assert.equal(p.organism, "Mycobacteroides abscessus");
  assert.equal(p.taxId, "36809");
  assert.equal(p.experiment, "SRX000001");
  assert.equal(p.study, "SRP000001");
  assert.equal(p.bioProject, "PRJNA000001");
  assert.equal(p.bioSample, "SAMN00000001");
  assert.equal(p.platform, "ILLUMINA");
  assert.equal(p.instrumentModel, "Illumina MiSeq");
  assert.equal(p.libraryStrategy, "AMPLICON");
  assert.equal(p.libraryLayout, "PAIRED");
  assert.equal(p.center, "TEST CENTER");
  assert.equal(p.spots, 1000);
  assert.equal(p.bases, 300000);
  assert.deepEqual(p.runAccessions, ["SRR000001"]);
  assert.equal(p.publicRuns, 1);
});

test("missing XML fields come back empty rather than throwing", () => {
  const p = parseSraSummary("<Summary></Summary>");
  assert.equal(p.organism, "");
  assert.equal(p.libraryLayout, "");
  assert.deepEqual(p.runAccessions, []);
  assert.equal(xmlText("<a>x</a>", "b"), "");
  assert.equal(xmlAttr("<a/>", "a", "z"), "");
});

test("ENA FASTQ locations are listed as text, with sizes, never fetched", () => {
  const files = enaFiles({ fastq_ftp: "ftp.sra.ebi.ac.uk/vol1/fastq/SRR000/SRR000001/SRR000001_1.fastq.gz;ftp.sra.ebi.ac.uk/vol1/fastq/SRR000/SRR000001/SRR000001_2.fastq.gz", fastq_bytes: "100;200" });
  assert.equal(files.length, 2);
  assert.ok(files[0].url.startsWith("ftp://ftp.sra.ebi.ac.uk/"));
  assert.deepEqual(files.map((f) => f.bytes), [100, 200]);
  assert.deepEqual(enaFiles({}), []);
});

test("organism SRA presets combine every taxonomic synonym", () => {
  const terms = organismSraTerms(["Mycobacterium abscessus", "Mycobacteroides abscessus"]);
  assert.equal(terms.length, 2);
  assert.ok(terms[0].term.includes('"Mycobacterium abscessus"[Organism] OR "Mycobacteroides abscessus"[Organism]'));
  assert.ok(terms[0].term.includes("AMPLICON[Strategy]"));
});

run("public data parsing");
