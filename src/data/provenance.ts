/**
 * Every datum shown in MICRION carries exactly one of these four provenance labels.
 * The categories are never merged: a simulated benchmark is never presented as an observation,
 * and planned functionality is never presented as available.
 */
export type DataKind = "observed" | "reference" | "simulated" | "planned";

export const DATA_KIND_LABEL: Record<DataKind, string> = {
  observed: "Computationally analysed",
  reference: "Public reference data",
  simulated: "Simulated benchmark",
  planned: "Planned functionality",
};

export const DATA_KIND_DESCRIPTION: Record<DataKind, string> = {
  observed: "Computed from sequence data supplied by the user or retrieved from a public record. This is computational analysis, not a laboratory observation or clinical result.",
  reference: "Taken from an authoritative public source (NCBI RefSeq, SRA, ENA, PubMed) and linked to its record.",
  simulated: "Generated in software from a known truth to test the code. Says nothing about accuracy on real samples.",
  planned: "Not implemented. Shown only so the roadmap is visible. Produces no results.",
};
