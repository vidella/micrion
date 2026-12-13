import type { ProcedureId } from "./procedures";

export type OrganismGroup = "Nontuberculous mycobacteria" | "Other priority bacteria" | "Secondary panel";

/**
 * documented: species-level reports in human aesthetic-procedure complications are curated in the library.
 * limited:    only genus-level human data or species-level experimental-model data are curated.
 * coverage:   included for research coverage; no procedure-specific citation curated in MICRION.
 */
export type AssociationTier = "documented" | "limited" | "coverage";

export const ASSOCIATION_LABEL: Record<AssociationTier, string> = {
  documented: "Documented association",
  limited: "Limited evidence",
  coverage: "Research coverage only",
};

export type Organism = {
  id: string;
  /** Name used for the panel, for Reference.organism and in reports. */
  name: string;
  /** Names tried, in order, when resolving a RefSeq 16S record from NCBI. The first is the panel name. */
  searchNames: string[];
  group: OrganismGroup;
  priority: boolean;
  taxonomy: { phylum?: string; class?: string; order?: string; family?: string; genus: string };
  taxonomyNote?: string;
  context: string;
  association: { tier: AssociationTier; summary: string; procedures: ProcedureId[]; articleIds: string[] };
  /** Honest note on what 16S can and cannot separate for this organism. */
  resolutionNote?: string;
};

const NTM_RESOLUTION =
  "16S rRNA alone cannot reliably separate closely related rapidly growing mycobacteria. Species and subspecies assignment normally needs additional markers (hsp65, rpoB; see Methods). MICRION reports such reads as ambiguous.";

export const ORGANISMS: Organism[] = [
  {
    id: "mycobacterium-abscessus-complex",
    name: "Mycobacterium abscessus complex",
    searchNames: ["Mycobacterium abscessus", "Mycobacteroides abscessus"],
    group: "Nontuberculous mycobacteria",
    priority: true,
    taxonomy: { phylum: "Actinomycetota", class: "Actinomycetes", order: "Mycobacteriales", family: "Mycobacteriaceae", genus: "Mycobacterium" },
    taxonomyNote:
      "Rapidly growing NTM. The complex includes the subspecies abscessus, massiliense and bolletii. Some taxonomic schemes place the species in the genus Mycobacteroides; MICRION searches both names. The reference retrieved is a single RefSeq 16S record and does not represent the whole complex.",
    context: "Cutaneous and soft-tissue infection after injections, surgery and trauma; also pulmonary disease. Inherent and inducible antibiotic resistance makes species-level identification clinically relevant.",
    association: {
      tier: "documented",
      summary: "Reported after mesotherapy, thread procedures, botulinum toxin and other injections and cosmetic surgery, as case reports, a case series and a retrospective cohort.",
      procedures: ["mesotherapy", "thread-lifts", "botulinum-toxin", "dermal-fillers", "other-injectables"],
      articleIds: ["zeng2025", "wongkitisophon2011", "yau2015", "cusumano2017", "nash2009", "adekambi2003"],
    },
    resolutionNote: NTM_RESOLUTION,
  },
  {
    id: "mycobacterium-chelonae",
    name: "Mycobacterium chelonae",
    searchNames: ["Mycobacterium chelonae", "Mycobacteroides chelonae"],
    group: "Nontuberculous mycobacteria",
    priority: true,
    taxonomy: { phylum: "Actinomycetota", class: "Actinomycetes", order: "Mycobacteriales", family: "Mycobacteriaceae", genus: "Mycobacterium" },
    taxonomyNote: "Rapidly growing NTM, closely related to the M. abscessus complex. Some taxonomic schemes use the genus Mycobacteroides; MICRION searches both names.",
    context: "Cutaneous infection after injections and surgery; environmental organism found in water systems.",
    association: {
      tier: "documented",
      summary: "Reported in facial infections after dermal filler injection (with a water-source link) and in an outbreak associated with biomesotherapy.",
      procedures: ["dermal-fillers", "mesotherapy"],
      articleIds: ["rodriguez2013", "ivan2013", "nash2009", "adekambi2003"],
    },
    resolutionNote: NTM_RESOLUTION,
  },
  {
    id: "mycobacterium-fortuitum",
    name: "Mycobacterium fortuitum",
    searchNames: ["Mycobacterium fortuitum", "Mycolicibacterium fortuitum"],
    group: "Nontuberculous mycobacteria",
    priority: true,
    taxonomy: { phylum: "Actinomycetota", class: "Actinomycetes", order: "Mycobacteriales", family: "Mycobacteriaceae", genus: "Mycobacterium" },
    taxonomyNote: "Rapidly growing NTM. Some taxonomic schemes use the genus Mycolicibacterium; MICRION searches both names.",
    context: "Rapidly growing NTM that can cause cutaneous and soft-tissue infection.",
    association: {
      tier: "coverage",
      summary: "Included as a priority organism of the NTM research focus. No procedure-specific citation has been verified and curated in this library yet; curation is pending. The absence of a citation here is not evidence of absence.",
      procedures: [],
      articleIds: ["adekambi2003"],
    },
    resolutionNote: NTM_RESOLUTION,
  },
  {
    id: "staphylococcus-aureus",
    name: "Staphylococcus aureus",
    searchNames: ["Staphylococcus aureus"],
    group: "Other priority bacteria",
    priority: true,
    taxonomy: { phylum: "Bacillota", class: "Bacilli", order: "Bacillales", family: "Staphylococcaceae", genus: "Staphylococcus" },
    context: "Skin and soft-tissue, bloodstream and bone infections; MRSA is a major hospital problem.",
    association: {
      tier: "limited",
      summary: "Staphylococcus was detected at genus level in chronic filler granulomas, and S. epidermidis (not S. aureus) formed biofilm on fillers in vitro. S. aureus itself is not resolved in the curated sources. Included for bacterial skin and soft-tissue infection coverage.",
      procedures: ["dermal-fillers"],
      articleIds: ["saththianathan2017"],
    },
    resolutionNote: "16S can usually place reads in the genus Staphylococcus but separates some staphylococcal species poorly.",
  },
  {
    id: "streptococcus-pyogenes",
    name: "Streptococcus pyogenes",
    searchNames: ["Streptococcus pyogenes"],
    group: "Other priority bacteria",
    priority: true,
    taxonomy: { phylum: "Bacillota", class: "Bacilli", order: "Lactobacillales", family: "Streptococcaceae", genus: "Streptococcus" },
    context: "Pharyngitis, skin and soft-tissue infections, post-infectious sequelae.",
    association: {
      tier: "coverage",
      summary: "Included as a priority organism for bacterial skin and soft-tissue infection coverage. No procedure-specific citation has been curated in this library yet.",
      procedures: [],
      articleIds: [],
    },
    resolutionNote: "16S poorly separates many Streptococcus species; ambiguous reads are expected against S. pneumoniae.",
  },
  {
    id: "pseudomonas-aeruginosa",
    name: "Pseudomonas aeruginosa",
    searchNames: ["Pseudomonas aeruginosa"],
    group: "Other priority bacteria",
    priority: true,
    taxonomy: { phylum: "Pseudomonadota", class: "Gammaproteobacteria", order: "Pseudomonadales", family: "Pseudomonadaceae", genus: "Pseudomonas" },
    context: "Hospital infections, burn and wound infections, lung infection in cystic fibrosis; strong biofilm former.",
    association: {
      tier: "limited",
      summary: "Pseudomonas was a predominant genus in chronic filler granulomas (genus level, human samples), and P. aeruginosa was cultured from filler gels in a mouse model (experimental).",
      procedures: ["dermal-fillers"],
      articleIds: ["saththianathan2017", "alhede2014"],
    },
  },
  {
    id: "cutibacterium-acnes",
    name: "Cutibacterium acnes",
    searchNames: ["Cutibacterium acnes", "Propionibacterium acnes"],
    group: "Other priority bacteria",
    priority: true,
    taxonomy: { phylum: "Actinomycetota", class: "Actinomycetes", order: "Propionibacteriales", family: "Propionibacteriaceae", genus: "Cutibacterium" },
    taxonomyNote: "Formerly Propionibacterium acnes; older literature uses the former name.",
    context: "Common skin commensal of sebaceous sites that is also recognised in implant- and device-associated infection. Detection of its DNA can reflect skin flora or contamination.",
    association: {
      tier: "limited",
      summary: "Propionibacterium (the former genus name) was a predominant genus in chronic filler granulomas, and P. acnes was cultured from filler gels in a mouse model (experimental). Because it is a skin commensal, a detection needs particularly careful interpretation.",
      procedures: ["dermal-fillers"],
      articleIds: ["saththianathan2017", "alhede2014"],
    },
  },
  {
    id: "streptococcus-pneumoniae",
    name: "Streptococcus pneumoniae",
    searchNames: ["Streptococcus pneumoniae"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Bacillota", class: "Bacilli", order: "Lactobacillales", family: "Streptococcaceae", genus: "Streptococcus" },
    context: "Pneumonia, meningitis, middle-ear infection.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
  },
  {
    id: "enterococcus-faecalis",
    name: "Enterococcus faecalis",
    searchNames: ["Enterococcus faecalis"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Bacillota", class: "Bacilli", order: "Lactobacillales", family: "Enterococcaceae", genus: "Enterococcus" },
    context: "Urinary tract infection, endocarditis, hospital-acquired infection.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
  },
  {
    id: "escherichia-coli",
    name: "Escherichia coli",
    searchNames: ["Escherichia coli"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Pseudomonadota", class: "Gammaproteobacteria", order: "Enterobacterales", family: "Enterobacteriaceae", genus: "Escherichia" },
    context: "Urinary tract infection, gastroenteritis, sepsis.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
    resolutionNote: "16S cannot separate Escherichia from Shigella, and separates some Enterobacterales poorly.",
  },
  {
    id: "klebsiella-pneumoniae",
    name: "Klebsiella pneumoniae",
    searchNames: ["Klebsiella pneumoniae"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Pseudomonadota", class: "Gammaproteobacteria", order: "Enterobacterales", family: "Enterobacteriaceae", genus: "Klebsiella" },
    context: "Pneumonia, urinary tract and bloodstream infection; carbapenem resistance is a concern.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
    resolutionNote: "16S separates some Enterobacterales poorly.",
  },
  {
    id: "salmonella-enterica",
    name: "Salmonella enterica",
    searchNames: ["Salmonella enterica"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Pseudomonadota", class: "Gammaproteobacteria", order: "Enterobacterales", family: "Enterobacteriaceae", genus: "Salmonella" },
    context: "Gastroenteritis and typhoid fever.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
    resolutionNote: "16S separates some Enterobacterales poorly.",
  },
  {
    id: "acinetobacter-baumannii",
    name: "Acinetobacter baumannii",
    searchNames: ["Acinetobacter baumannii"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Pseudomonadota", class: "Gammaproteobacteria", family: "Moraxellaceae", genus: "Acinetobacter" },
    context: "Ventilator-associated pneumonia and wound infections in hospitals.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
  },
  {
    id: "haemophilus-influenzae",
    name: "Haemophilus influenzae",
    searchNames: ["Haemophilus influenzae"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Pseudomonadota", class: "Gammaproteobacteria", family: "Pasteurellaceae", genus: "Haemophilus" },
    context: "Respiratory infections, meningitis (mostly in unvaccinated children).",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
  },
  {
    id: "neisseria-meningitidis",
    name: "Neisseria meningitidis",
    searchNames: ["Neisseria meningitidis"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Pseudomonadota", family: "Neisseriaceae", genus: "Neisseria" },
    context: "Bacterial meningitis and septicaemia.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
  },
  {
    id: "mycobacterium-tuberculosis",
    name: "Mycobacterium tuberculosis",
    searchNames: ["Mycobacterium tuberculosis"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Actinomycetota", class: "Actinomycetes", order: "Mycobacteriales", family: "Mycobacteriaceae", genus: "Mycobacterium" },
    context: "Tuberculosis. Not a nontuberculous mycobacterium; retained as an out-group for the NTM references.",
    association: { tier: "coverage", summary: "Retained from the original panel. Not an NTM; no aesthetic-procedure association curated.", procedures: [], articleIds: [] },
    resolutionNote: "16S cannot separate members of the M. tuberculosis complex.",
  },
  {
    id: "clostridioides-difficile",
    name: "Clostridioides difficile",
    searchNames: ["Clostridioides difficile", "Clostridium difficile"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Bacillota", class: "Clostridia", family: "Peptostreptococcaceae", genus: "Clostridioides" },
    context: "Antibiotic-associated colitis.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
  },
  {
    id: "vibrio-cholerae",
    name: "Vibrio cholerae",
    searchNames: ["Vibrio cholerae"],
    group: "Secondary panel",
    priority: false,
    taxonomy: { phylum: "Pseudomonadota", class: "Gammaproteobacteria", order: "Vibrionales", family: "Vibrionaceae", genus: "Vibrio" },
    context: "Cholera.",
    association: { tier: "coverage", summary: "Retained from the original panel for broader coverage. No aesthetic-procedure association curated.", procedures: [], articleIds: [] },
  },
];

export const organismById = (id: string) => ORGANISMS.find((organism) => organism.id === id);
export const organismByName = (name: string) => ORGANISMS.find((organism) => organism.name === name);
export const PRIORITY_ORGANISMS = ORGANISMS.filter((organism) => organism.priority);
export const SECONDARY_ORGANISMS = ORGANISMS.filter((organism) => !organism.priority);

/** RefSeq targeted-loci 16S query used to resolve each reference. The accession is never hard-coded. */
export function refseqTerm(searchName: string) {
  return `"${searchName}"[Organism] AND 16S ribosomal RNA[Title] AND refseq[filter] AND 1200:1700[SLEN]`;
}
export const nuccoreSearchUrl = (searchName: string) => `https://www.ncbi.nlm.nih.gov/nuccore/?term=${encodeURIComponent(refseqTerm(searchName))}`;
export const taxonomySearchUrl = (searchName: string) => `https://www.ncbi.nlm.nih.gov/taxonomy/?term=${encodeURIComponent(searchName)}`;
