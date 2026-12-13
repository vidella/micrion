import { Fragment } from "react";

/**
 * Block-wise alignment viewer. `reference` row index decides which row mismatches are highlighted against;
 * the consensus line marks columns that are identical and gap-free in every row.
 */
export default function AlignmentView({ names, rows, reference = 0, blockSize = 60 }: { names: string[]; rows: string[]; reference?: number; blockSize?: number }) {
  const length = rows[0]?.length ?? 0;
  const blocks: number[] = [];
  for (let start = 0; start < length; start += blockSize) blocks.push(start);
  return (
    <div className="aln" role="img" aria-label="Sequence alignment">
      {blocks.map((start) => {
        const end = Math.min(length, start + blockSize);
        let conservation = "";
        for (let c = start; c < end; c += 1) {
          const first = rows[0][c];
          conservation += first !== "-" && rows.every((row) => row[c] === first) ? "*" : " ";
        }
        return (
          <div key={start} className="mb-3">
            <div className="row"><span className="name pos">{start + 1}</span></div>
            {rows.map((row, index) => (
              <div className="row" key={names[index]}>
                <span className="name" title={names[index]}>{names[index]}</span>
                <span>{renderRuns(row.slice(start, end), rows[reference].slice(start, end), index === reference)}</span>
              </div>
            ))}
            <div className="row"><span className="name" /><span className="cons">{conservation}</span></div>
          </div>
        );
      })}
    </div>
  );
}

function renderRuns(segment: string, reference: string, isReference: boolean) {
  const parts: { cls: string; text: string }[] = [];
  for (let i = 0; i < segment.length; i += 1) {
    const ch = segment[i];
    const cls = ch === "-" ? "gap" : !isReference && ch !== reference[i] ? "diff" : "";
    const last = parts[parts.length - 1];
    if (last && last.cls === cls) last.text += ch;
    else parts.push({ cls, text: ch });
  }
  return parts.map((part, index) => <Fragment key={index}>{part.cls ? <span className={part.cls}>{part.text}</span> : part.text}</Fragment>);
}
