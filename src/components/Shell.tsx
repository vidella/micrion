import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import Logo from "./Logo";

export type View = "dashboard" | "database" | "analysis" | "comparison" | "public" | "library" | "methods" | "teaching";

const items: { id: View; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "Research Dashboard", icon: "grid" },
  { id: "database", label: "Pathogen Database", icon: "database" },
  { id: "analysis", label: "Sequence Analysis", icon: "beaker" },
  { id: "comparison", label: "Genomic Comparison", icon: "tree" },
  { id: "public", label: "Public Sequencing Data", icon: "layers" },
  { id: "library", label: "Research Library", icon: "archive" },
  { id: "methods", label: "Methods & Validation", icon: "book" },
];

export default function Shell({ view, setView, children }: { view: View; setView: (view: View) => void; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f4f7f9] text-[#18232d]">
      <header className="top-bar">
        <div className="mx-auto flex h-16 max-w-[1560px] items-center justify-between px-5 lg:px-8">
          <button className="flex items-center gap-3 text-left" onClick={() => setView("dashboard")} aria-label="MICRION home">
            <Logo />
            <div>
              <div className="text-[17px] font-semibold tracking-[0.12em]">MICRION</div>
              <div className="text-[10px] font-medium uppercase tracking-[0.13em] text-[#9db4c8]">Microbial Genomics for Aesthetic-Procedure Research</div>
            </div>
          </button>
          <span className="hidden items-center gap-2 rounded border border-[#3b5a78] bg-[#12304d] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#c9d9e8] sm:flex">
            <Icon name="warning" size={13} /> Research &amp; education only · not diagnostic
          </span>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-[#1d3b57] px-3 py-2 lg:hidden" aria-label="Sections">
          {items.map((item) => (
            <button key={item.id} onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined} className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium ${view === item.id ? "bg-[#1b4a66] text-white" : "text-[#b9c9d8]"}`}>{item.label}</button>
          ))}
        </nav>
      </header>
      <div className="mx-auto flex max-w-[1560px]">
        <aside className="sidebar hidden min-h-[calc(100vh-64px)] w-[244px] shrink-0 px-3 py-6 lg:block">
          <nav className="space-y-1 text-sm" aria-label="Sections">
            <p className="side-label px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em]">Research modules</p>
            {items.map((item) => (
              <button key={item.id} onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined} className={`nav-item w-full ${view === item.id ? "active" : ""}`}><Icon name={item.icon} /> {item.label}</button>
            ))}
            <p className="side-label px-3 pb-2 pt-5 text-[10px] font-semibold uppercase tracking-[0.14em]">Education</p>
            <button onClick={() => setView("teaching")} aria-current={view === "teaching" ? "page" : undefined} className={`nav-item w-full ${view === "teaching" ? "active" : ""}`}><Icon name="help" /> Teaching illustration</button>
          </nav>
          <div className="side-note mt-8 rounded-lg p-4">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-[#dbe6f0]"><Icon name="warning" size={15} /> Scope</div>
            <p className="text-[10px] leading-5">MICRION screens sequence data against public reference sequences. It cannot diagnose infection, establish causation or recommend treatment.</p>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-5 py-7 lg:px-9 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
