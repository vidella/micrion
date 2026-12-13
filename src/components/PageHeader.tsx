import type { ReactNode } from "react";

export default function PageHeader({ eyebrow, title, children, aside }: { eyebrow: string; title: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div className="max-w-3xl">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0f5d66]">{eyebrow}</p>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#0b2239] sm:text-[28px]">{title}</h1>
        {children && <p className="mt-2 text-sm leading-6 text-[#556673]">{children}</p>}
      </div>
      {aside}
    </div>
  );
}
