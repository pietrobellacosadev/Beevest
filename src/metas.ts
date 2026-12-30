import type { Cofrinho } from "../motor/simula.ts";
import { loja } from "./loja.ts";

/** `prazo` é o mês, como 2028-12. Sem `carteira`, valem todas as de verdade; no cofrinho, ela é onde os depósitos entram. */
export type Meta = { id: number; nome: string; valor: number; prazo: string; carteira: number | null; cofrinho: Cofrinho | null };
export const metas = loja<Meta[]>("/api/metas");
