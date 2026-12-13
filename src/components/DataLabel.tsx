import { DATA_KIND_DESCRIPTION, DATA_KIND_LABEL, type DataKind } from "../data/provenance";

/** Provenance badge. Every analytical panel and data table carries exactly one. */
export default function DataLabel({ kind }: { kind: DataKind }) {
  return (
    <span className={`data-kind ${kind}`} title={DATA_KIND_DESCRIPTION[kind]}>
      {DATA_KIND_LABEL[kind]}
    </span>
  );
}
