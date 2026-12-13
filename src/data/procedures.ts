export type ProcedureId = "dermal-fillers" | "botulinum-toxin" | "mesotherapy" | "thread-lifts" | "other-injectables";

export type ReportedOrganism = {
  /** Organism id from organisms.ts when the organism is in the MICRION panel. */
  organismId?: string;
  label: string;
  note: string;
  articleIds: string[];
};

export type SearchLink = { label: string; term: string };

export type Procedure = {
  id: ProcedureId;
  name: string;
  /** Research focus flag: dermal fillers are the initial focus. */
  initialFocus: boolean;
  description: string;
  reportedOrganisms: ReportedOrganism[];
  complications: { text: string; articleIds: string[] }[];
  /** Studies in the library that used molecular identification. This is not a claim that raw reads are public. */
  molecularStudies: { articleId: string; method: string }[];
  sampleTypes: { type: string; articleIds: string[] }[];
  /** Starting-point NCBI SRA searches. Unvalidated: results are not curated for relevance. */
  sraSearches: SearchLink[];
  /** Plain statement of what the curated evidence does and does not cover. */
  evidenceNote: string;
};

export const PROCEDURES: Procedure[] = [
  {
    id: "dermal-fillers",
    name: "Dermal fillers",
    initialFocus: true,
    description: "Injectable soft-tissue fillers (for example hyaluronic acid, polyacrylamide, calcium hydroxyapatite, poly-L-lactic acid).",
    reportedOrganisms: [
      { organismId: "mycobacterium-chelonae", label: "Mycobacterium chelonae", note: "Three facial infections at one clinic; isolate matched clinic tap water by PFGE.", articleIds: ["rodriguez2013"] },
      { organismId: "mycobacterium-abscessus-complex", label: "Mycobacterium abscessus complex", note: "Hyaluronic acid injection listed among procedures in a retrospective NTM series.", articleIds: ["zeng2025"] },
      { label: "Pseudomonas, Staphylococcus, Propionibacterium (genus level)", note: "Predominant genera in microbiome analysis of chronic filler granulomas; species not resolved in the abstract.", articleIds: ["saththianathan2017"] },
      { organismId: "pseudomonas-aeruginosa", label: "Pseudomonas aeruginosa", note: "Cultured from filler gels in a mouse model (experimental, not human).", articleIds: ["alhede2014"] },
      { organismId: "cutibacterium-acnes", label: "Cutibacterium acnes (as Propionibacterium acnes)", note: "Cultured from filler gels in a mouse model (experimental, not human).", articleIds: ["alhede2014"] },
      { label: "Unspeciated bacteria in aggregates", note: "Detected by Gram stain and FISH in 7 of 8 culture-negative polyacrylamide-gel nodules.", articleIds: ["bjarnsholt2009"] },
    ],
    complications: [
      { text: "Facial infection with rapidly growing NTM after injection (M. chelonae).", articleIds: ["rodriguez2013"] },
      { text: "Chronic granulomas with bacterial biofilm after filler injection.", articleIds: ["saththianathan2017"] },
      { text: "Long-lasting, culture-negative nodules in which bacteria were visualised in tissue.", articleIds: ["bjarnsholt2009"] },
      { text: "Late-onset inflammatory adverse reactions (clinical review).", articleIds: ["alijotas2013"] },
      { text: "Persistent biofilm infection of filler gels in an animal model, strongest in permanent gels.", articleIds: ["alhede2014"] },
    ],
    molecularStudies: [
      { articleId: "saththianathan2017", method: "Microbiome analysis of granuloma samples (genus level)" },
      { articleId: "bjarnsholt2009", method: "Fluorescence in situ hybridization (not sequencing)" },
      { articleId: "zeng2025", method: "PCR and sequencing of hsp65, 16S rRNA and rpoB from cultured isolates" },
    ],
    sampleTypes: [
      { type: "Biopsy of filler granuloma or nodule (tissue)", articleIds: ["saththianathan2017", "bjarnsholt2009"] },
      { type: "Cultured clinical isolates", articleIds: ["rodriguez2013", "zeng2025"] },
      { type: "Environmental sample (clinic tap water) for source tracing", articleIds: ["rodriguez2013"] },
    ],
    sraSearches: [
      { label: "Soft-tissue filler, SRA", term: "soft tissue filler[All Fields]" },
      { label: "Dermal filler 16S, SRA", term: "dermal filler[All Fields] AND 16S[All Fields]" },
    ],
    evidenceNote: "Mostly case reports, an outbreak report and laboratory studies. Genus-level molecular detection is reported; species-level identification is reported for NTM only.",
  },
  {
    id: "botulinum-toxin",
    name: "Botulinum toxin injections",
    initialFocus: false,
    description: "Intramuscular or intradermal botulinum toxin for cosmetic indications.",
    reportedOrganisms: [
      { organismId: "mycobacterium-abscessus-complex", label: "Mycobacterium abscessus complex", note: "Botulinum toxin injection was among the two most frequent procedures (10 patients) in a retrospective NTM series.", articleIds: ["zeng2025"] },
      { label: "Non-tuberculous mycobacteria (unspeciated)", note: "Acid-fast bacilli in a biopsy of abscesses at injection sites; culture negative.", articleIds: ["saeblima2015"] },
    ],
    complications: [
      { text: "Abscesses with granulomatous inflammation at injection sites months after injection.", articleIds: ["saeblima2015"] },
      { text: "Cutaneous NTM infection after botulinum toxin injection within a retrospective cohort.", articleIds: ["zeng2025"] },
    ],
    molecularStudies: [{ articleId: "zeng2025", method: "PCR and sequencing of hsp65, 16S rRNA and rpoB from cultured isolates" }],
    sampleTypes: [
      { type: "Punch biopsy (tissue) and fine-needle aspirate", articleIds: ["saeblima2015"] },
      { type: "Cultured clinical isolates", articleIds: ["zeng2025"] },
    ],
    sraSearches: [{ label: "Botulinum toxin injection infection, SRA", term: "botulinum toxin[All Fields] AND (mycobacter*[All Fields] OR skin infection[All Fields])" }],
    evidenceNote: "Evidence in this library is limited to one case report and one retrospective series.",
  },
  {
    id: "mesotherapy",
    name: "Mesotherapy",
    initialFocus: false,
    description: "Multiple intradermal microinjections of pharmacological or homeopathic preparations.",
    reportedOrganisms: [
      { organismId: "mycobacterium-abscessus-complex", label: "Mycobacterium abscessus", note: "Facial nodules after mesotherapy by an uncertified aesthetician (case report).", articleIds: ["wongkitisophon2011", "zeng2025"] },
      { label: "Mycobacterium immunogenum", note: "Outbreak: 28 of 169 recipients at one clinic; hsp65 PRA identification. Not in the MICRION panel.", articleIds: ["palmero2009"] },
      { organismId: "mycobacterium-chelonae", label: "Mycobacterium chelonae", note: "Abscess outbreak associated with biomesotherapy; found in patient and environmental samples.", articleIds: ["ivan2013"] },
    ],
    complications: [
      { text: "Facial nodules and cutaneous abscesses after injection.", articleIds: ["wongkitisophon2011", "ivan2013"] },
      { text: "Clinic-level outbreak with skin infections in a minority of recipients.", articleIds: ["palmero2009"] },
    ],
    molecularStudies: [
      { articleId: "palmero2009", method: "hsp65 PCR-restriction analysis and ERIC-PCR" },
      { articleId: "zeng2025", method: "PCR and sequencing of hsp65, 16S rRNA and rpoB from cultured isolates" },
    ],
    sampleTypes: [
      { type: "Skin biopsy and tissue culture", articleIds: ["wongkitisophon2011"] },
      { type: "Patient and environmental samples", articleIds: ["ivan2013"] },
    ],
    sraSearches: [{ label: "Mesotherapy mycobacteria, SRA", term: "mesotherapy[All Fields] AND mycobacter*[All Fields]" }],
    evidenceNote: "Mostly outbreak reports and case reports, dominated by rapidly growing NTM; includes at least one organism (M. immunogenum) outside the panel.",
  },
  {
    id: "thread-lifts",
    name: "Thread lifts",
    initialFocus: false,
    description: "Insertion of absorbable or non-absorbable threads or barbed sutures for facial lifting.",
    reportedOrganisms: [
      { organismId: "mycobacterium-abscessus-complex", label: "Mycobacterium abscessus", note: "Cheek abscess after a thread facelift (case report); thread embedding listed in a retrospective NTM series.", articleIds: ["yau2015", "zeng2025"] },
    ],
    complications: [
      { text: "Pooled infection incidence of 2% across 26 studies (organisms not reported in the abstract).", articleIds: ["niu2021"] },
      { text: "Abscess formation after thread facelift.", articleIds: ["yau2015"] },
      { text: "Higher complication rates with early non-absorbable barbed sutures.", articleIds: ["tong2019"] },
    ],
    molecularStudies: [{ articleId: "zeng2025", method: "PCR and sequencing of hsp65, 16S rRNA and rpoB from cultured isolates" }],
    sampleTypes: [{ type: "Drained pus (culture)", articleIds: ["yau2015"] }, { type: "Cultured clinical isolates", articleIds: ["zeng2025"] }],
    sraSearches: [{ label: "Thread lift infection, SRA", term: "thread lift[All Fields] AND (mycobacter*[All Fields] OR infection[All Fields])" }],
    evidenceNote: "Organism-level evidence is limited to NTM case-level data; the meta-analysis does not report organisms.",
  },
  {
    id: "other-injectables",
    name: "Other injectable aesthetic procedures",
    initialFocus: false,
    description: "Injection lipolysis, autologous fat grafting, tattooing and related procedures, plus non-injectable cosmetic surgery where it informs NTM identification.",
    reportedOrganisms: [
      { organismId: "mycobacterium-abscessus-complex", label: "Mycobacterium abscessus complex", note: "Injection lipolysis (10 patients), fat grafting and tattooing appear in a retrospective NTM series; M. abscessus in cosmetic surgery tourists.", articleIds: ["zeng2025", "cusumano2017"] },
    ],
    complications: [
      { text: "Cutaneous NTM infection after injection lipolysis, fat grafting or tattooing.", articleIds: ["zeng2025"] },
      { text: "Rapidly growing mycobacterial infection after cosmetic surgery abroad (surgical, not injectable).", articleIds: ["cusumano2017"] },
    ],
    molecularStudies: [
      { articleId: "zeng2025", method: "PCR and sequencing of hsp65, 16S rRNA and rpoB from cultured isolates" },
      { articleId: "cusumano2017", method: "rpoB sequencing (three of four isolates)" },
    ],
    sampleTypes: [{ type: "Cultured clinical isolates", articleIds: ["zeng2025", "cusumano2017"] }],
    sraSearches: [{ label: "Cosmetic procedure NTM, SRA", term: "cosmetic[All Fields] AND mycobacter*[All Fields]" }],
    evidenceNote: "Heterogeneous category. Evidence is limited to the sources listed; an organism's absence here does not mean it is not reported elsewhere.",
  },
];

export const procedureById = (id: ProcedureId) => PROCEDURES.find((procedure) => procedure.id === id)!;
