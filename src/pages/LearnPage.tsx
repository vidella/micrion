import { useState } from "react";
import { Icon } from "../components/Icon";

const specimenTypes = [
  ["nasal", "Nasal swab", "Upper airway surface sample"],
  ["nasopharyngeal", "Nasopharyngeal swab", "Deep upper-airway sample"],
  ["sinus", "Sinus aspirate", "Direct sinus fluid collection"],
  ["tissue", "Tissue", "Biopsy or surgical specimen"],
  ["blood", "Blood", "Whole blood or plasma"],
  ["respiratory", "Respiratory", "Sputum, BAL or tracheal aspirate"],
  ["other", "Other", "User-defined specimen"],
];

const evidenceReferences = [
  {
    method: "Conventional culture",
    title: "Microbiology of sinusitis and the predictive value of nasal culture",
    citation: "Benninger et al. · Otolaryngology–Head and Neck Surgery",
    href: "https://pubmed.ncbi.nlm.nih.gov/11112970/",
    note: "Discusses agreement and limitations between nasal and sinus cultures.",
  },
  {
    method: "16S rRNA sequencing",
    title: "The microbiome of chronic rhinosinusitis: culture, molecular diagnostics and diversity",
    citation: "Boase et al. · BMC Infectious Diseases",
    href: "https://pubmed.ncbi.nlm.nih.gov/23656607/",
    note: "Compares culture-dependent and culture-independent bacterial detection.",
  },
  {
    method: "Metagenomic sequencing",
    title: "Clinical metagenomic sequencing for diagnosis of meningitis and encephalitis",
    citation: "Wilson et al. · New England Journal of Medicine",
    href: "https://pubmed.ncbi.nlm.nih.gov/31189036/",
    note: "Prospective evaluation of broad, hypothesis-free pathogen detection.",
  },
  {
    method: "Targeted PCR",
    title: "Microbiological diagnosis of infections by molecular methods",
    citation: "Fredricks & Relman · Clinical Infectious Diseases",
    href: "https://pubmed.ncbi.nlm.nih.gov/10452648/",
    note: "Framework for interpreting molecular evidence of microbial causation.",
  },
];

export default function LearnPage() {
  const [specimen, setSpecimen] = useState("nasal");
  const [tests, setTests] = useState<string[]>(["culture"]);
  const [molecular, setMolecular] = useState<"pcr" | "16s" | "mgs">("16s");
  const [comparisonView, setComparisonView] = useState<"overview" | "detection" | "workflow">("overview");

  const selectedSpecimen = specimenTypes.find(([id]) => id === specimen)?.[1] ?? "Nasal swab";
  const molecularDetails = {
    pcr: {
      name: "Targeted PCR",
      detects: "Selected organism-specific DNA or RNA targets",
      gap: "Only organisms included in the ordered panel",
      turnaround: "4–24 hours",
      result: "Target not detected",
      breadth: 28,
    },
    "16s": {
      name: "16S rRNA sequencing",
      detects: "Broad bacterial community, including difficult-to-culture bacteria",
      gap: "Limited species resolution; does not directly detect fungi or viruses",
      turnaround: "2–4 days",
      result: "Mixed bacterial profile",
      breadth: 72,
    },
    mgs: {
      name: "Metagenomic sequencing",
      detects: "Bacterial, fungal, viral, and parasitic nucleic acid",
      gap: "Host background, contamination, cost, and complex interpretation",
      turnaround: "2–7 days",
      result: "Broad microbial profile",
      breadth: 94,
    },
  }[molecular];

  function toggleTest(id: string) {
    setTests((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  }

  return (
    <>
          <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div><p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0f5d66]">Education · Teaching illustration</p><h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#0b2239] sm:text-[28px]">Diagnostic Gap Explorer</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-[#556673]">A conceptual teaching aid on why conventional testing can stay negative and what molecular methods can and cannot add. It is a fabricated example set in an upper-airway (sinus) context, not an aesthetic-procedure case, and it is kept separate from MICRION's analytical modules.</p></div>
            <span className="data-kind simulated" title="Fabricated for teaching. Not computed from any data.">Fabricated teaching example</span>
          </div>

          <div className="synthetic-banner mb-6">
            <Icon name="warning" size={18} />
            <div><strong>Illustrative teaching example — not a patient record, not output of the screening tool</strong><p>All specimen details, test results, organisms, and comparisons below are fabricated. This explorer cannot establish a diagnosis and provides no treatment recommendation.</p></div>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-6">
              <section className="panel">
                <div className="panel-heading"><div><h2>1. Specimen context</h2><p>Select a specimen to update sampling limitations and interpretation context.</p></div><span className="label-badge">Required context</span></div>
                <div className="grid grid-cols-2 gap-3 p-5 md:grid-cols-4 xl:grid-cols-7">
                  {specimenTypes.map(([id, name, detail]) => (
                    <button key={id} onClick={() => setSpecimen(id)} className={`specimen-card ${specimen === id ? "active" : ""}`}>
                      <span><Icon name={id === "blood" ? "activity" : id === "tissue" ? "layers" : "beaker"} size={17} /></span><strong>{name}</strong><small>{detail}</small>
                    </button>
                  ))}
                </div>
                <div className="context-strip"><Icon name="help" size={16} /><p><strong>{selectedSpecimen} context:</strong> {specimen === "nasal" ? "Surface sampling is convenient but may not represent organisms in deeper sinus compartments and commonly includes resident nasal microbiota." : specimen === "nasopharyngeal" ? "Collection depth and technique affect yield; upper-airway colonisation may not represent lower-respiratory disease." : specimen === "sinus" ? "Direct aspirates may better represent the affected compartment, but low volume and prior antimicrobial exposure can reduce yield." : specimen === "blood" ? "Microbial nucleic acid may be transient or below detection limits; skin flora can be introduced during collection." : specimen === "respiratory" ? "Sputum quality, oral contamination, collection method, and lower-airway relevance must be assessed before interpretation." : "Interpretation depends on collection depth, sterility, transport, and an appropriate control specimen."}</p></div>
              </section>

              <section className="panel">
                <div className="panel-heading"><div><h2>2. Conventional testing history</h2><p>Mark methods already performed in this synthetic investigation.</p></div><span className="label-badge">{tests.length} recorded</span></div>
                <div className="grid gap-3 p-5 md:grid-cols-3">
                  {[
                    ["culture", "Culture", "No growth after 72 hours", "Aerobic and anaerobic plates"],
                    ["microscopy", "Microscopy", "No organisms observed", "Gram stain; low cellularity"],
                    ["targeted", "Targeted PCR", "Common panel negative", "8 bacterial and viral targets"],
                  ].map(([id, name, result, detail]) => {
                    const active = tests.includes(id);
                    return <button key={id} onClick={() => toggleTest(id)} className={`history-card ${active ? "active" : ""}`}><span className={`checkbox ${active ? "checked" : ""}`}>{active && <Icon name="check" size={13} />}</span><div><strong>{name}</strong><small>{detail}</small><em>{active ? result : "Not recorded"}</em></div></button>;
                  })}
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading"><div><h2>3. Why might testing be negative?</h2><p>Plausible analytical explanations, not conclusions about this case.</p></div><span className="confidence-pill medium">Multiple factors possible</span></div>
                <div className="grid gap-px bg-[#e4e9ea] sm:grid-cols-2">
                  {[
                    ["Sampling limitations", "A nasal swab may capture surface microbiota rather than organisms within a deeper or focal infection.", "High relevance"],
                    ["Prior antibiotics", "Antimicrobial exposure can reduce organism viability while microbial nucleic acid may remain detectable.", "Context needed"],
                    ["Low microbial abundance", "The causative signal may fall below culture, microscopy, or assay detection thresholds.", "Moderate relevance"],
                    ["Difficult-to-culture organisms", "Fastidious, anaerobic, intracellular, or non-viable organisms may not grow under routine conditions.", "High relevance"],
                  ].map(([title, text, relevance], index) => <article className="reason-card" key={title}><span>0{index + 1}</span><div><h3>{title}</h3><p>{text}</p><small>{relevance}</small></div></article>)}
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading"><div><h2>4. Molecular testing alternatives</h2><p>Compare complementary detection strategies.</p></div><span className="label-badge">Educational options</span></div>
                <div className="grid border-b border-[#e4e9ea] md:grid-cols-3">
                  {[
                    ["pcr", "Targeted PCR", "Focused", "High sensitivity for predefined targets"],
                    ["16s", "16S sequencing", "Bacteria-wide", "Community-level bacterial profiling"],
                    ["mgs", "Metagenomic sequencing", "Broad", "Hypothesis-free nucleic acid detection"],
                  ].map(([id, name, scope, detail]) => <button key={id} onClick={() => setMolecular(id as typeof molecular)} className={`molecular-card ${molecular === id ? "active" : ""}`}><span>{scope}</span><strong>{name}</strong><small>{detail}</small></button>)}
                </div>
                <div className="p-5">
                  <div className="mb-4 flex flex-wrap gap-1 rounded-lg bg-[#f1f5f5] p-1">
                    {([["overview", "Side-by-side"], ["detection", "Detection breadth"], ["workflow", "Workflow"]]) .map(([id, label]) => <button key={id} onClick={() => setComparisonView(id as typeof comparisonView)} className={`comparison-toggle ${comparisonView === id ? "active" : ""}`}>{label}</button>)}
                  </div>
                  {comparisonView === "overview" && (
                    <div className="comparison-table">
                      <div className="comparison-head"><span>Dimension</span><strong>Conventional culture</strong><strong>{molecularDetails.name}</strong></div>
                      {[
                        ["Detects", "Viable organisms able to grow under selected conditions", molecularDetails.detects],
                        ["Key limitation", "Fastidious organisms, prior antibiotics, media and atmosphere selection", molecularDetails.gap],
                        ["Example output", "No growth", molecularDetails.result],
                        ["Typical turnaround", "2–5 days", molecularDetails.turnaround],
                      ].map(([label, culture, sequencing]) => <div className="comparison-line" key={label}><span>{label}</span><p>{culture}</p><p>{sequencing}</p></div>)}
                    </div>
                  )}
                  {comparisonView === "detection" && (
                    <div className="detection-view">
                      <div><div className="flex justify-between"><strong>Conventional culture</strong><small>Viable, culturable organisms</small></div><span><i style={{ width: "38%" }} /></span></div>
                      <div><div className="flex justify-between"><strong>{molecularDetails.name}</strong><small>Nucleic-acid detection breadth</small></div><span><i className="molecular" style={{ width: `${molecularDetails.breadth}%` }} /></span></div>
                      <p>Bar lengths are conceptual illustrations, not measured sensitivity estimates. Detection breadth does not equal diagnostic accuracy.</p>
                    </div>
                  )}
                  {comparisonView === "workflow" && (
                    <div className="workflow-view">
                      {["Specimen & controls", "Extraction / inoculation", molecular === "pcr" ? "Target amplification" : molecular === "16s" ? "16S amplification" : "Library preparation", molecular === "pcr" ? "Target detection" : "Sequence classification", "Contextual interpretation"].map((item, index) => <div key={item}><span>{index + 1}</span><strong>{item}</strong>{index < 4 && <Icon name="chevron" size={14} />}</div>)}
                    </div>
                  )}
                </div>
                <div className="warning-note neutral"><Icon name="help" size={17} /><p>Molecular methods complement rather than universally replace culture. Culture can support susceptibility testing and demonstrate viability; sequencing may detect non-viable organisms or background DNA.</p></div>
              </section>

              <section className="panel">
                <div className="panel-heading"><div><h2>5. Nasal microbiota &amp; contamination assessment</h2><p>Synthetic signals separated by ecological and control evidence.</p></div><span className="confidence-pill medium">Interpret with controls</span></div>
                <div className="grid gap-4 p-5 md:grid-cols-2">
                  <div className="microbiota-column normal"><div className="column-title"><span><Icon name="layers" size={16} /></span><div><strong>Expected nasal microbiota</strong><small>Common residents or background signals</small></div></div>
                    {[["Corynebacterium accolens", "18.4%", "Common nasal commensal"], ["Dolosigranulum pigrum", "12.1%", "Frequently observed resident"], ["Cutibacterium acnes", "4.8%", "Skin-associated; also in blank control"]].map(([name, abundance, reason]) => <div className="organism-row" key={name}><div><strong>{name}</strong><small>{reason}</small></div><span>{abundance}</span></div>)}
                  </div>
                  <div className="microbiota-column review"><div className="column-title"><span><Icon name="search" size={16} /></span><div><strong>Signals for expert review</strong><small>Not diagnoses or confirmed pathogens</small></div></div>
                    {[["Staphylococcus aureus", "2.7%", "Above synthetic control; colonisation remains possible"], ["Moraxella catarrhalis", "1.3%", "Low abundance with partial marker agreement"], ["Aspergillus fumigatus", "0.2%", "Sparse reads; environmental contamination possible"]].map(([name, abundance, reason]) => <div className="organism-row" key={name}><div><strong>{name}</strong><small>{reason}</small></div><span>{abundance}</span></div>)}
                  </div>
                </div>
                <div className="warning-note"><Icon name="warning" size={17} /><p><strong>Presence is not causation.</strong> Normal microbiota can be associated with disease in some contexts, while potential pathogens may represent colonisation or contamination. Clinical and laboratory correlation is essential.</p></div>
              </section>

              <section className="panel scroll-mt-6" id="evidence-library">
                <div className="panel-heading"><div><h2>6. Evidence library</h2><p>Selected publications supporting the concepts described above.</p></div><Icon name="book" size={18} /></div>
                <div className="divide-y divide-[#e5eaeb]">
                  {evidenceReferences.map((reference) => <a key={reference.title} className="evidence-reference" href={reference.href} target="_blank" rel="noreferrer"><span>{reference.method}</span><div><strong>{reference.title}</strong><small>{reference.citation}</small><p>{reference.note}</p></div><Icon name="link" size={15} /></a>)}
                </div>
              </section>
            </div>

            <aside className="space-y-6">
              <section className="panel sticky-card">
                <div className="panel-heading compact"><div><h2>Investigation context</h2><p>Synthetic case summary</p></div><Icon name="file" size={18} /></div>
                <dl className="case-summary">
                  <div><dt>Specimen</dt><dd>{selectedSpecimen}</dd></div>
                  <div><dt>Prior testing</dt><dd>{tests.length ? tests.map((item) => item === "targeted" ? "PCR" : item[0].toUpperCase() + item.slice(1)).join(", ") : "None recorded"}</dd></div>
                  <div><dt>Comparison method</dt><dd>{molecularDetails.name}</dd></div>
                  <div><dt>Demonstration status</dt><dd className="text-[#8a6928]">Educational only</dd></div>
                </dl>
                <div className="border-t border-[#e4e9ea] bg-[#fafbfb] p-4"><p className="text-[10px] leading-5 text-[#68787d]">Use collection context, negative controls, microbial abundance, genome coverage, and orthogonal evidence together. No single signal establishes causation.</p></div>
              </section>
              <section className="rounded-xl border border-[#204c52] bg-[#173f45] p-5 text-white shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold"><Icon name="warning" size={16} /> Guardrails</div>
                <ul className="guardrail-list"><li>No patient diagnosis</li><li>No treatment recommendations</li><li>No real laboratory results</li><li>Expert interpretation required</li></ul>
              </section>
            </aside>
          </div>
    </>
  );
}
