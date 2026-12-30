import { useMemo } from "react";
import { Link } from "react-router";
import { type Ativo, avalia, diaBr, hoje, nomeDe } from "../motor/carteira.ts";
import { noPregao, soma } from "../motor/evolucao.ts";
import { doAtivo } from "./areas.ts";
import { useEvolucao } from "./busca.ts";
import type { Dados } from "./carteiras.ts";
import { Espera, Painel } from "./Pagina.tsx";
import { porcento, Resultado } from "./ui.tsx";

export const CLASSES: Record<string, string> = { acao: "Ações", fii: "FIIs", fiagro: "Fiagros", etf: "ETFs", bdr: "BDRs", fundo: "Outros fundos", cripto: "Criptomoedas", tesouro: "Tesouro Direto", rendafixa: "Renda fixa", caixa: "Em dinheiro" };
/** O último pregão da bolsa. As criptomoedas têm preço em outros dias, e a renda fixa, até hoje: só mandam quando não há nada antes delas nesta ordem. */
export function ultimoPregao(itens: { ativo: Ativo }[]) {
  const daBolsa = itens.filter((i) => !/cripto|rendafixa/.test(i.ativo.tipo) && i.ativo.data >= soma(hoje(), -15)), criptos = itens.filter((i) => i.ativo.tipo === "cripto");
  return ([daBolsa, criptos, itens].find((l) => l.length) ?? []).reduce((d, i) => (i.ativo.data > d ? i.ativo.data : d), "");
}

/** A visão geral, embaixo da colmeia do início, para quem já tem movimentações em carteiras de verdade. */
export function Resumo({ carteiras, ativos }: Dados) {
  const reais = useMemo(() => carteiras.filter((k) => !k.simulada && k.movimentacoes.length), [carteiras]);
  const { historico, erro, refaz } = useEvolucao(reais);
  if (!reais.length) return null;
  const contas = reais.map((k) => avalia(k.movimentacoes, ativos)), itens = contas.flatMap((k) => k.itens);
  const ultimo = ultimoPregao(itens);
  const mexeu = historico ? noPregao(reais.map((k) => k.movimentacoes), historico, ultimo) : [];
  return (
    <div className="painel-geral">
      <h2 className="sr-only">Visão geral</h2>
      <Painel titulo="O que mais mexeu" lado={ultimo && <span className="text-suave">Pregão de {diaBr(ultimo).slice(0, 5)}</span>}>
        {!historico ? <Espera erro={erro} refaz={refaz} /> : !mexeu.length ? <p className="mt-3 text-suave">Ainda não há dois dias de preço para comparar.</p> : <>
          <p className="mt-1">No dia: <Resultado lucro={mexeu.reduce((s, m) => s + m.lucro, 0)} className="font-bold" /></p>
          <ul className="mt-2 divide-y divide-linha">
            {mexeu.slice(0, 5).map((m) => <li key={m.codigo} className="flex justify-between gap-3 py-2 leading-snug"><Link to={doAtivo(m.codigo)} className="min-w-0 font-semibold wrap-break-word">{nomeDe(ativos[m.codigo])}</Link><span className="shrink-0"><span className="text-suave">{porcento(m.muda, 2)}</span> <Resultado lucro={m.lucro} /></span></li>)}
          </ul>
          <p className="mt-auto pt-3 text-[0.9375rem] leading-snug text-suave">Só os preços, sem os proventos.</p>
        </>}
        <Link to="/carteira/resultados" className="mt-2 inline-flex min-h-11 items-center self-start font-semibold text-destaque underline underline-offset-4">Ver os resultados</Link>
      </Painel>
    </div>
  );
}
