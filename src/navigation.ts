import type { View } from "./components/Shell";
import type { ProcedureId } from "./data/procedures";

export type Preset = { organism?: string; procedure?: ProcedureId; nonce: number };
export type Navigate = (view: View, preset?: Omit<Preset, "nonce">) => void;
