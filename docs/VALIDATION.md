# Validation status and reproducibility checklist

MICRION is a research software prototype. Its current automated tests assess implementation behaviour; they do not demonstrate diagnostic performance or clinical validity.

## Current checks

Run the following commands before publishing a change:

```bash
pnpm typecheck
pnpm test
pnpm build
```

The test suite covers the screening engine, sequence alignment, curated data integrity, public-data response parsing and evidence reporting.

## Before analysing a real dataset

- [ ] Record the source database and accession for every input dataset.
- [ ] Record the reference accession and retrieval date used for each organism.
- [ ] Preserve the original input files and record checksums.
- [ ] Record software version, parameters and date of analysis.
- [ ] Review read quality and filtering decisions.
- [ ] Inspect ambiguous assignments rather than treating them as confirmed species calls.
- [ ] Compare results with an independent method or reference analysis.
- [ ] Document organisms absent from the reference panel as an explicit limitation.
- [ ] Separate observed sequencing results from simulated benchmark output.
- [ ] Do not infer infection, causation or clinical significance from sequence matches alone.

## Validation work still required

A stronger research evaluation would require independent public datasets with suitable metadata, pre-specified analysis parameters, appropriate comparator methods, documented reference versions and transparent reporting of false-positive, false-negative and ambiguous results. Any clinical use would require a separate validation and regulatory assessment; this repository does not provide that.
