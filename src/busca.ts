import { useEffect, useMemo, useState } from "react";
import type { Movimentacao } from "../motor/carteira.ts";
import { hoje } from "../motor/carteira.ts";
import { evolucao, type Historico } from "../motor/evolucao.ts";
import { ehTitulo } from "../motor/rendafixa.ts";
import type { Carteira } from "./carteiras.ts";
import { pede } from "./conta.ts";

const VALE = 5 * 60_000;
const guardados = new Map<string, { em: number; vem: Promise<unknown>; dados?: unknown }>();
/** Busca dados do mercado e guarda por cinco minutos. Enquanto a busca nova não chega, `dados` continua com a anterior e `velho` avisa. Sem chave, não busca nada. */
export function useBusca<T>(chave: string, busca: () => Promise<T>) {
  const [estado, setEstado] = useState<{ chave: string; dados?: T; erro: string }>(() => ({ chave, dados: guardados.get(chave)?.dados as T | undefined, erro: "" }));
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (!chave) return;
    let vale = true, tem = guardados.get(chave);
    if (!tem || Date.now() - tem.em > VALE) {
      const novo: { em: number; vem: Promise<unknown>; dados?: unknown } = { em: Date.now(), vem: busca().then((dados) => (novo.dados = dados)) };
      guardados.set(chave, (tem = novo));
    }
    tem.vem.then((dados) => { if (vale) setEstado({ chave, dados: dados as T, erro: "" }); }, (e: Error) => {
      guardados.delete(chave);
      if (vale) setEstado({ chave, erro: e.message });
    });
    return () => { vale = false; };
  }, [chave, vez]);
  return { dados: chave ? estado.dados : undefined, erro: estado.chave === chave ? estado.erro : "", velho: estado.chave !== chave, refaz: () => { setEstado((e) => ({ ...e, erro: "" })); setVez((v) => v + 1); } };
}
export const leJson = <T>(url: string) => () => pede(url).then((r) => r.json() as Promise<T>);

export async function buscaHistorico(codigos: string[], desde: number): Promise<Historico> {
  const partes = await Promise.all(Array.from({ length: Math.ceil(codigos.length / 40) }, (_, i) => leJson<Historico>(`/api/mercado/historico?${new URLSearchParams({ codigos: codigos.slice(i * 40, i * 40 + 40).join("|"), desde: String(desde) })}`)()));
  return { series: Object.assign({}, ...partes.map((p) => p.series)), proventos: partes.flatMap((p) => p.proventos), eventos: partes.flatMap((p) => p.eventos) };
}
export function useHistorico(codigos: string[], desde: number) {
  const lista = [...new Set(codigos)].filter((c) => !ehTitulo(c)).sort(); // o dos títulos é calculado aqui mesmo
  return useBusca(lista.length ? `historico ${desde} ${lista.join("|")}` : "", () => buscaHistorico(lista, desde));
}

export const INDICES = { CDI: "CDI", IBOV: "Ibovespa", IPCA: "IPCA" } as const;
/** O patrimônio dia a dia das carteiras, com os preços, os proventos e os índices do período. */
export function useEvolucao(carteiras: Carteira[]) {
  const contas = useMemo(() => carteiras.map((k) => k.movimentacoes), [carteiras]);
  const movs: Movimentacao[] = contas.flat(), inicio = movs.reduce((menor, m) => (m.data < menor ? m.data : menor), hoje());
  // Um ano a mais: a primeira compra pode ter sido antes do primeiro pregão do ano dela.
  const busca = useHistorico(movs.length ? [...movs.flatMap((m) => m.codigo ?? []), ...Object.keys(INDICES)] : [], Number(inicio.slice(0, 4)) - 1);
  // Os preços de outra escolha não servem para esta.
  const veio = busca.velho ? undefined : busca.dados, historico = useMemo(() => veio && { ...veio, series: { ...veio.series, ...Object.fromEntries(carteiras.flatMap((k) => k.titulos.map((t) => [t.codigo, t.serie]))) } }, [veio, carteiras]);
  const vazia = !movs.length, pontos = useMemo(() => (vazia ? [] : historico && evolucao(contas, historico, hoje())), [historico, contas, vazia]);
  return { ...busca, contas, historico, pontos };
}
