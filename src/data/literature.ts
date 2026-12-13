import type { ProcedureId } from "./procedures";

export type Methodology =
  | "Case report"
  | "Case series"
  | "Retrospective cohort"
  | "Outbreak report"
  | "Experimental model"
  | "Laboratory and clinical study"
  | "Review / meta-analysis"
  | "Guideline"
  | "Molecular method development";

export type InfectionType =
  | "NTM skin and soft-tissue infection"
  | "Biofilm-associated filler reaction"
  | "Procedure complications (general)"
  | "NTM disease (general)"
  | "Molecular identification / resistance marker";

export type Article = {
  id: string;
  title: string;
  /** Empty array = authors not recorded in this library; see the source link. */
  authors: string[];
  authorsNote?: string;
  journal: string;
  year: number;
  citation?: string;
  doi?: string;
  pmid?: string;
  url: string;
  /** "record" = a direct record page; "search" = a PubMed title search because no verified record URL is stored. */
  linkType: "record" | "search";
  procedures: ProcedureId[];
  /** Organism ids from organisms.ts that the article reports. */
  organisms: string[];
  /** Organisms reported but not in the MICRION panel. */
  otherOrganisms?: string[];
  infectionTypes: InfectionType[];
  methodology: Methodology;
  /** Evidence-based summary. Limited to what the source abstract/record states. */
  summary: string;
};

const pubmedSearch = (title: string) => `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(`"${title}"[Title]`)}`;
const doiUrl = (doi: string) => `https://doi.org/${doi}`;
const pubmed = (pmid: string) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;

/**
 * Curated literature. Each entry was checked against its PubMed, PMC, CDC or publisher record when the library
 * was compiled (2026-12-13). Summaries restate only what the abstract or record states. Fields that could not be
 * checked are omitted rather than guessed. This is a starting library, not a systematic review.
 */
export const LITERATURE_CHECKED_ON = "2026-12-13";

export const ARTICLES: Article[] = [
  {
    id: "rodriguez2013",
    title: "Mycobacterium chelonae facial infections following injection of dermal filler",
    authors: ["Rodriguez JM", "Xie YL", "Winthrop KL", "Schafer S", "Sehdev P", "Solomon J", "Jensen B", "Toney NC", "Lewis PF"],
    journal: "Aesthetic Surgery Journal",
    year: 2013,
    citation: "33(2):265–269",
    doi: "10.1177/1090820X12471944",
    pmid: "23335647",
    url: pubmed("23335647"),
    linkType: "record",
    procedures: ["dermal-fillers"],
    organisms: ["mycobacterium-chelonae"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Outbreak report",
    summary:
      "Three facial M. chelonae infections after dermal filler injection at one plastic surgery clinic. Pulsed-field gel electrophoresis matched M. chelonae from the clinic's tap water to the patient wound isolates; non-sterile ice applied to skin before injection was identified as a possible source. The authors describe it as the first report of cutaneous M. chelonae infection after dermal filler injection.",
  },
  {
    id: "zeng2025",
    title: "Cutaneous nontuberculous mycobacteria infections following cosmetic procedures: a retrospective study",
    authors: ["Zeng R", "Xiong J", "Gao W", "Peng J", "Shi Y", "Zhang W", "et al."],
    journal: "Infection and Drug Resistance",
    year: 2025,
    citation: "18:2301–2309",
    doi: "10.2147/IDR.S517138",
    pmid: "40353203",
    url: pubmed("40353203"),
    linkType: "record",
    procedures: ["botulinum-toxin", "mesotherapy", "thread-lifts", "dermal-fillers", "other-injectables"],
    organisms: ["mycobacterium-abscessus-complex"],
    otherOrganisms: ["Other rapidly growing NTM species (not itemised in the abstract record reviewed)"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Retrospective cohort",
    summary:
      "Retrospective review of 28 women with cutaneous NTM infection after cosmetic procedures (hospital records, January 2018 to December 2023). Mycobacterium abscessus complex accounted for 75% of isolates. Botulinum toxin injection and injection lipolysis were the most frequent procedures (10 patients each); thread embedding, mesotherapy, hyaluronic acid injection, autologous fat grafting and tattooing were also reported. Species were confirmed by PCR and sequencing of hsp65, 16S rRNA and rpoB.",
  },
  {
    id: "saeblima2015",
    title: "Mycobacterial infection after cosmetic procedure with botulinum toxin A",
    authors: ["Saeb-Lima M", "Solis-Arreola GV", "Fernandez-Flores A", "et al."],
    authorsNote: "Author list as shown on the source page; the page's author line was truncated.",
    journal: "Journal of Clinical and Diagnostic Research",
    year: 2015,
    citation: "9(4):WD01–WD02",
    doi: "10.7860/JCDR/2015/11741.5756",
    pmid: "26023629",
    url: pubmed("26023629"),
    linkType: "record",
    procedures: ["botulinum-toxin"],
    organisms: [],
    otherOrganisms: ["Non-tuberculous mycobacteria (acid-fast bacilli; not identified to species)"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Case report",
    summary:
      "A 45-year-old woman developed abscesses at botulinum toxin A injection sites five months after cosmetic injection. Punch biopsy showed epithelioid granulomas with abscesses and acid-fast bacilli on Ziehl-Neelsen and Fite-Faraco stains; a fine-needle aspirate sent for culture was negative for common bacteria and mycobacteria.",
  },
  {
    id: "wongkitisophon2011",
    title: "Cutaneous Mycobacterium abscessus infection associated with mesotherapy injection",
    authors: ["Wongkitisophon P", "Rattanakaemakorn P", "Tanrattanakorn S", "Vachiramon V"],
    journal: "Case Reports in Dermatology",
    year: 2011,
    citation: "3(1):37–41",
    doi: "10.1159/000324766",
    pmid: "21487459",
    url: pubmed("21487459"),
    linkType: "record",
    procedures: ["mesotherapy"],
    organisms: ["mycobacterium-abscessus-complex"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Case report",
    summary:
      "A 44-year-old woman developed facial nodules after mesotherapy given by an uncertified aesthetician. Skin biopsy showed dense inflammation; tissue culture grew the organism and was used for susceptibility testing, while Gram, fungal and acid-fast stains were negative.",
  },
  {
    id: "palmero2009",
    title: "Mesotherapy-associated outbreak caused by Mycobacterium immunogenum",
    authors: [],
    authorsNote: "Authors were not captured when this entry was compiled; the source record lists D. J. Palmero as correspondence contact.",
    journal: "Emerging Infectious Diseases",
    year: 2009,
    citation: "15(2)",
    url: "https://wwwnc.cdc.gov/eid/article/15/2/08-1125_article",
    linkType: "record",
    procedures: ["mesotherapy"],
    organisms: [],
    otherOrganisms: ["Mycobacterium immunogenum"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Outbreak report",
    summary:
      "Skin infections in 28 of 169 people who received mesotherapy at one aesthetic clinic in Buenos Aires, Argentina (September 2006 to May 2007). Three patient isolates were identified as a strain compatible with M. immunogenum by PCR-restriction analysis of the hsp65 gene, supported by biochemical tests and ERIC-PCR.",
  },
  {
    id: "ivan2013",
    title: "Mycobacterium chelonae abscesses associated with biomesotherapy, Australia, 2008",
    authors: ["Ivan M", "Dancer C", "Koehler AP", "Hobby M", "Lease C"],
    journal: "Emerging Infectious Diseases",
    year: 2013,
    citation: "19(9):1493–1495",
    url: "https://stacks.cdc.gov/view/cdc/20876",
    linkType: "record",
    procedures: ["mesotherapy"],
    organisms: ["mycobacterium-chelonae"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Outbreak report",
    summary:
      "Outbreak of skin abscesses in Adelaide, Australia, linked to biomesotherapy (an alternative therapy). M. chelonae was found in 8 patient samples and 3 environmental samples. The record reports samples rather than a confirmed case count.",
  },
  {
    id: "cusumano2017",
    title: "Rapidly growing Mycobacterium infections after cosmetic surgery in medical tourists: the Bronx experience and a review of the literature",
    authors: ["Cusumano LR", "Tran V", "Tlamsa A", "Chung P", "Grossberg R", "Weston G", "Sarwar UN"],
    journal: "International Journal of Infectious Diseases",
    year: 2017,
    citation: "63:1–6",
    doi: "10.1016/j.ijid.2017.07.022",
    url: doiUrl("10.1016/j.ijid.2017.07.022"),
    linkType: "record",
    procedures: ["other-injectables"],
    organisms: ["mycobacterium-abscessus-complex"],
    otherOrganisms: ["M. chelonae/abscessus complex (one case, not resolved further)"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Case series",
    summary:
      "Four women with rapidly growing mycobacterial infection after cosmetic surgery in the Dominican Republic. Isolates were identified as M. abscessus (three cases) or M. chelonae/abscessus complex (one case) by rpoB sequencing (three cases) or HPLC (one case). Surgical, not injectable, procedures: included here for NTM identification context.",
  },
  {
    id: "yau2015",
    title: "Mycobacterium abscessus abscess post-thread facial rejuvenation procedure",
    authors: ["Yau B", "Lang C", "Sawhney R"],
    journal: "Eplasty",
    year: 2015,
    citation: "15:ic19",
    pmid: "25987942",
    url: pubmed("25987942"),
    linkType: "record",
    procedures: ["thread-lifts"],
    organisms: ["mycobacterium-abscessus-complex"],
    infectionTypes: ["NTM skin and soft-tissue infection"],
    methodology: "Case report",
    summary:
      "Right cheek abscess (8 x 6 cm) after a thread facelift performed in Thailand. M. abscessus was identified by culture of 30 mL of drained pus.",
  },
  {
    id: "tong2019",
    title: "Thread-lifts: a double-edged suture? A comprehensive review of the literature",
    authors: ["Tong LX", "Rieder EA"],
    journal: "Dermatologic Surgery",
    year: 2019,
    citation: "45(7):931–940",
    doi: "10.1097/DSS.0000000000001921",
    pmid: "30893160",
    url: pubmed("30893160"),
    linkType: "record",
    procedures: ["thread-lifts"],
    organisms: [],
    infectionTypes: ["Procedure complications (general)"],
    methodology: "Review / meta-analysis",
    summary:
      "Comprehensive review of thread-lift techniques. The abstract states that early studies using non-absorbable barbed sutures described high revision and complication rates, and that newer absorbable-suture techniques have fewer adverse events although long-term efficacy remains unclear. The abstract does not discuss infection organisms.",
  },
  {
    id: "niu2021",
    title: "A meta-analysis and systematic review of the incidences of complications following facial thread-lifting",
    authors: ["Niu Z", "Zhang K", "Yao W", "Li Y", "Jiang W", "Zhang Q", "Troulis MJ", "August M", "Chen Y", "Han Y"],
    journal: "Aesthetic Plastic Surgery",
    year: 2021,
    citation: "45(5):2148–2158",
    doi: "10.1007/s00266-021-02256-w",
    pmid: "33821308",
    url: pubmed("33821308"),
    linkType: "record",
    procedures: ["thread-lifts"],
    organisms: [],
    infectionTypes: ["Procedure complications (general)"],
    methodology: "Review / meta-analysis",
    summary:
      "Meta-analysis of 26 studies. Pooled incidence of infection was 2%, with a higher infection rate in patients over 50 (5.9% versus 0.7%). Swelling (35%), dimpling (10%), paresthesia (6%), thread visibility (4%) and thread extrusion (2%) were also pooled. Causative organisms are not reported in the abstract.",
  },
  {
    id: "alhede2014",
    title: "Bacterial biofilm formation and treatment in soft tissue fillers",
    authors: ["Alhede M", "Er Ö", "Eickhardt S", "Kragh K", "Alhede M", "Christensen LD", "Poulsen SS", "Givskov M", "Christensen LH", "Høiby N", "Tvede M", "Bjarnsholt T"],
    journal: "Pathogens and Disease",
    year: 2014,
    citation: "70(3):339–346",
    doi: "10.1111/2049-632X.12139",
    pmid: "24482426",
    url: pubmed("24482426"),
    linkType: "record",
    procedures: ["dermal-fillers"],
    organisms: ["pseudomonas-aeruginosa", "cutibacterium-acnes"],
    otherOrganisms: ["Staphylococcus epidermidis"],
    infectionTypes: ["Biofilm-associated filler reaction"],
    methodology: "Experimental model",
    summary:
      "Mouse model with three fillers (hyaluronic acid gel, calcium hydroxyapatite microspheres, polyacrylamide hydrogel). P. aeruginosa, S. epidermidis and P. acnes (the earlier name of C. acnes) could be cultured from all three gels. Infection persisted most in the permanent gel and not at all in the temporary gel at 7 days. Experimental animal data, not human clinical data.",
  },
  {
    id: "bjarnsholt2009",
    title: "Detection of bacteria by fluorescence in situ hybridization in culture-negative soft tissue filler lesions",
    authors: ["Bjarnsholt T", "Tolker-Nielsen T", "Givskov M", "Janssen M", "Christensen LH"],
    journal: "Dermatologic Surgery",
    year: 2009,
    citation: "35(Suppl 2):1620–1624",
    pmid: "19709133",
    url: pubmed("19709133"),
    linkType: "record",
    procedures: ["dermal-fillers"],
    organisms: [],
    otherOrganisms: ["Bacteria detected by Gram stain and FISH; species not named in the abstract"],
    infectionTypes: ["Biofilm-associated filler reaction"],
    methodology: "Laboratory and clinical study",
    summary:
      "Biopsies from culture-negative, long-lasting nodules after polyacrylamide gel filler injection. Gram stain and fluorescence in situ hybridization detected bacteria in seven of eight patients, in the gel and surrounding tissue, tending to form aggregates. The authors interpret this as support for bacterial infection in a biofilm-like environment as a cause of late culture-negative reactions.",
  },
  {
    id: "saththianathan2017",
    title: "The role of bacterial biofilm in adverse soft-tissue filler reactions: a combined laboratory and clinical study",
    authors: ["Saththianathan M", "Johani K", "Taylor A", "Hu H", "Vickery K", "Callan P", "Deva AK"],
    journal: "Plastic and Reconstructive Surgery",
    year: 2017,
    citation: "139(3):613–621",
    pmid: "28234833",
    url: pubmed("28234833"),
    linkType: "record",
    procedures: ["dermal-fillers"],
    organisms: [],
    otherOrganisms: ["Genus-level: Pseudomonas, Staphylococcus, Propionibacterium (microbiome analysis)", "Staphylococcus epidermidis (in vitro biofilm)"],
    infectionTypes: ["Biofilm-associated filler reaction"],
    methodology: "Laboratory and clinical study",
    summary:
      "Hyaluronic acid, polyacrylamide and poly-L-lactic acid fillers supported S. epidermidis biofilm growth in vitro, and multiple needle passes through a contaminated surface increased filler contamination about 10,000-fold. Six samples from five patients with chronic granulomas after filler injection all showed bacterial biofilm; microbiome analysis found a predominance of Pseudomonas, Staphylococcus and Propionibacterium at genus level.",
  },
  {
    id: "alijotas2013",
    title: "Late-onset inflammatory adverse reactions related to soft tissue filler injections",
    authors: ["Alijotas-Reig J", "Fernández-Figueras MT", "Puig L"],
    journal: "Clinical Reviews in Allergy & Immunology",
    year: 2013,
    citation: "45(1)",
    doi: "10.1007/s12016-012-8348-5",
    url: doiUrl("10.1007/s12016-012-8348-5"),
    linkType: "record",
    procedures: ["dermal-fillers"],
    organisms: [],
    infectionTypes: ["Biofilm-associated filler reaction"],
    methodology: "Review / meta-analysis",
    summary:
      "Review of late-onset inflammatory adverse reactions to soft-tissue fillers. Cited here as background on the clinical entity; MICRION has not extracted organism-level data from this review.",
  },
  {
    id: "nash2009",
    title: "A novel gene, erm(41), confers inducible macrolide resistance to clinical isolates of Mycobacterium abscessus but is absent from Mycobacterium chelonae",
    authors: ["Nash KA", "Brown-Elliott BA", "Wallace RJ Jr"],
    journal: "Antimicrobial Agents and Chemotherapy",
    year: 2009,
    citation: "53(4):1367–1376",
    doi: "10.1128/AAC.01275-08",
    pmid: "19171799",
    url: pubmed("19171799"),
    linkType: "record",
    procedures: [],
    organisms: ["mycobacterium-abscessus-complex", "mycobacterium-chelonae"],
    infectionTypes: ["Molecular identification / resistance marker"],
    methodology: "Molecular method development",
    summary:
      "erm(41) was present in all 10 M. abscessus isolates tested and conferred inducible resistance in seven of them; no evidence of erm(41) was found in M. chelonae. Basis for treating erm(41) as a relevant marker in M. abscessus (planned in MICRION, not implemented).",
  },
  {
    id: "adekambi2003",
    title: "rpoB-based identification of nonpigmented and late-pigmenting rapidly growing mycobacteria",
    authors: ["Adékambi T", "Colson P", "Drancourt M"],
    journal: "Journal of Clinical Microbiology",
    year: 2003,
    citation: "41(12):5699–5708",
    doi: "10.1128/JCM.41.12.5699-5708.2003",
    pmid: "14662964",
    url: pubmed("14662964"),
    linkType: "record",
    procedures: [],
    organisms: ["mycobacterium-abscessus-complex", "mycobacterium-chelonae", "mycobacterium-fortuitum"],
    infectionTypes: ["Molecular identification / resistance marker"],
    methodology: "Molecular method development",
    summary:
      "Sequencing a 723-bp variable region of rpoB in 20 type strains gave 83.9–97% interspecies similarity and 0–1.7% intraspecific divergence. Of 63 clinical isolates, 59 (94%) matched a reference species at under 2% partial rpoB divergence. Supports rpoB as a candidate marker for rapidly growing mycobacteria (planned in MICRION).",
  },
  {
    id: "telenti1993",
    title: "Rapid identification of mycobacteria to the species level by polymerase chain reaction and restriction enzyme analysis",
    authors: ["Telenti A", "Marchesi F", "Balz M", "Bally F", "Böttger EC", "Bodmer T"],
    journal: "Journal of Clinical Microbiology",
    year: 1993,
    citation: "31(2):175–178",
    url: pubmedSearch("Rapid identification of mycobacteria to the species level by polymerase chain reaction and restriction enzyme analysis"),
    linkType: "search",
    procedures: [],
    organisms: [],
    infectionTypes: ["Molecular identification / resistance marker"],
    methodology: "Molecular method development",
    summary:
      "Describes species-level identification of mycobacteria by PCR and restriction analysis of a hsp65 gene fragment. Cited as the origin of hsp65-based mycobacterial identification; MICRION does not implement restriction analysis. Record link is a PubMed title search because a verified record URL is not stored.",
  },
  {
    id: "griffith2007",
    title: "An official ATS/IDSA statement: diagnosis, treatment, and prevention of nontuberculous mycobacterial diseases",
    authors: ["Griffith DE", "Aksamit T", "Brown-Elliott BA", "et al."],
    journal: "American Journal of Respiratory and Critical Care Medicine",
    year: 2007,
    citation: "175(4):367–416",
    pmid: "17277290",
    url: pubmed("17277290"),
    linkType: "record",
    procedures: [],
    organisms: ["mycobacterium-abscessus-complex", "mycobacterium-chelonae", "mycobacterium-fortuitum"],
    infectionTypes: ["NTM disease (general)"],
    methodology: "Guideline",
    summary:
      "Society guideline on NTM disease covering diagnostic criteria, laboratory methods and management. Listed as background reading only. MICRION provides no treatment recommendations and does not reproduce guideline treatment content.",
  },
];

export const articleById = (id: string) => ARTICLES.find((article) => article.id === id);
export const articlesFor = (ids: string[]) => ids.map(articleById).filter((article): article is Article => Boolean(article));
