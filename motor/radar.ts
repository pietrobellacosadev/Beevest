import type { Historico } from "./evolucao.ts";
import { type Balanco, indicadores, type Papel } from "./indicadores.ts";

/** O que dá para filtrar, na ordem em que fica guardado. */
export const CAMPOS = ["pl", "pvp", "dy", "roe", "margem", "cresceReceita", "cresceLucro"] as const;
export type Campo = (typeof CAMPOS)[number];
export type Lista = Record<string, (number | null)[]>;

/** Quatro algarismos bastam para filtrar, e a lista fica pequena. */
const curto = (v: number | null) => (v === null || !Number.isFinite(v) ? null : Number(v.toPrecision(4)));
export function lista(papeis: Papel[], balancosDe: (codigo: string) => Balanco[], historico: Historico): Lista {
  // Cada papel recebe só o que é dele: procurar o mercado inteiro a cada um levaria minutos.
  const proventos = Map.groupBy(historico.proventos, (p) => p.codigo), eventos = Map.groupBy(historico.eventos, (e) => e.codigo);
  return Object.fromEntries(papeis.map((p) => {
    const i = indicadores(p, balancosDe(p.codigo), { series: historico.series, proventos: proventos.get(p.codigo) ?? [], eventos: eventos.get(p.codigo) ?? [] });
    return [p.codigo, CAMPOS.map((c) => curto(i[c]))];
  }));
}

/** `minimo` e `maximo` por indicador. Quem não tem o dado não passa, e quem tem prejuízo ou patrimônio negativo não conta como barato. */
export type Filtros = Partial<Record<Campo, { min?: number; max?: number }>>;
export function passa(valores: (number | null)[], filtros: Filtros): "sim" | "nao" | "falta" {
  let falta = false;
  for (const [campo, { min, max }] of Object.entries(filtros) as [Campo, { min?: number; max?: number }][]) {
    if (min === undefined && max === undefined) continue;
    const v = valores[CAMPOS.indexOf(campo)];
    if (v == null) falta = true;
    else if ((min !== undefined && v < min) || (max !== undefined && v > max) || (max !== undefined && v <= 0 && /^p/.test(campo))) return "nao";
  }
  return falta ? "falta" : "sim";
}
