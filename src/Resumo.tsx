import { useCallback, useMemo } from "react";
import { Link } from "react-router";
import { avalia, diaBr, hoje, nomeDe } from "../motor/carteira.ts";
import { noPregao, soma } from "../motor/evolucao.ts";
import { doAtivo } from "./areas.ts";
import { useEvolucao } from "./busca.ts";
import type { Dados } from "./carteiras.ts";
import { type Cores, dica, Grafico, noTempo, quadro } from "./Grafico.tsx";
import { Espera, Painel } from "./Pagina.tsx";
import { amostra, corta } from "./Resultados.tsx";
import { Dinheiro, porcento, Resultado, useReais } from "./ui.tsx";

export const CLASSES: Record<string, string> = { acao: "Ações", fii: "FIIs", fiagro: "Fiagros", etf: "ETFs", bdr: "BDRs", fundo: "Outros fundos", cripto: "Criptomoedas", tesouro: "Tesouro Direto", rendafixa: "Renda fixa", caixa: "Em dinheiro" };
/** O último pregão da bolsa. As criptomoedas têm preço em outros dias, e a renda fixa, até hoje: só mandam quando não há nada antes delas nesta ordem. */
export function ultimoPregao(itens: ReturnType<typeof avalia>["itens"]) {
  const daBolsa = itens.filter((i) => !/cripto|rendafixa/.test(i.ativo.tipo) && i.ativo.data >= soma(hoje(), -15)), criptos = itens.filter((i) => i.ativo.tipo === "cripto");
  return ([daBolsa, criptos, itens].find((l) => l.length) ?? []).reduce((d, i) => (i.ativo.data > d ? i.ativo.data : d), "");
}
const Mais = ({ para, children }: { para: string; children: string }) => <Link to={para} className="inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">{children}</Link>;

/** A visão geral, embaixo da colmeia do início, para quem já tem movimentações em carteiras de verdade. */
export function Resumo({ carteiras, ativos }: Dados) {
  const reais = useMemo(() => carteiras.filter((k) => !k.simulada && k.movimentacoes.length), [carteiras]);
  const { pontos, historico, erro, refaz } = useEvolucao(reais);
  if (!reais.length) return null;
  const contas = reais.map((k) => avalia(k.movimentacoes, ativos)), itens = contas.flatMap((k) => k.itens), total = contas.reduce((s, k) => s + k.total, 0);
  const classes = [...Map.groupBy([...itens.map((i) => ({ tipo: i.ativo.tipo, valor: i.valor })), { tipo: "caixa", valor: contas.reduce((s, k) => s + k.caixa, 0) }], (i) => i.tipo)]
    .map(([tipo, lista]) => ({ tipo, valor: lista.reduce((s, i) => s + i.valor, 0) })).filter((c) => c.valor > 0.005).sort((a, b) => b.valor - a.valor);
  const ultimo = ultimoPregao(itens);
  const mexeu = historico ? noPregao(reais.map((k) => k.movimentacoes), historico, ultimo) : [];
  return (
    <div className="painel-geral">
      <h2 className="sr-only">Visão geral</h2>
      <Painel titulo="Últimos 12 meses" lado={<Mais para="/carteira/resultados">Ver resultados</Mais>} className="md:col-span-2">
        {pontos ? <Linha {...corta(pontos, 12)} /> : <Espera erro={erro} refaz={refaz} />}
      </Painel>
      <Painel titulo="Como está dividido">
        <ul className="mt-3 grid gap-3">
          {classes.map((c) => (
            <li key={c.tipo}>
              <div className="flex flex-wrap justify-between gap-x-3 leading-snug"><span className="font-semibold">{CLASSES[c.tipo]}</span><span className="ml-auto shrink-0"><Dinheiro curto valor={c.valor} /> <b className="inline-block w-12 text-right tabular-nums">{Math.round((c.valor / total) * 100)}%</b></span></div>
              <div aria-hidden className="mt-1 h-2 rounded-full bg-linha"><div className="h-full rounded-full bg-ambar" style={{ width: `${(c.valor / total) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      </Painel>
      <Painel titulo="O que mais mexeu" lado={ultimo && <span className="text-suave">Pregão de {diaBr(ultimo).slice(0, 5)}</span>}>
        {!historico ? <Espera erro={erro} refaz={refaz} /> : !mexeu.length ? <p className="mt-3 text-suave">Ainda não há dois dias de preço para comparar.</p> : <>
          <p className="mt-1">No dia: <Resultado lucro={mexeu.reduce((s, m) => s + m.lucro, 0)} className="font-bold" /></p>
          <ul className="mt-2 divide-y divide-linha">
            {mexeu.slice(0, 5).map((m) => <li key={m.codigo} className="flex justify-between gap-3 py-2 leading-snug"><Link to={doAtivo(m.codigo)} className="min-w-0 truncate font-semibold">{nomeDe(ativos[m.codigo])}</Link><span className="shrink-0"><span className="text-suave">{porcento(m.muda, 2)}</span> <Resultado lucro={m.lucro} /></span></li>)}
          </ul>
          <p className="mt-auto pt-3 text-[0.9375rem] leading-snug text-suave">Só os preços, sem os proventos.</p>
        </>}
      </Painel>
    </div>
  );
}

function Linha({ pontos }: ReturnType<typeof corta>) {
  const reais = useReais();
  const opcao = useCallback((cor: Cores) => ({
    ...noTempo(cor, pontos.map((p) => p.data), (v) => reais(v, true)),
    tooltip: { trigger: "axis", ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: diaBr(pontos[i].data), linhas: [{ cor: cor.ambar, nome: "Patrimônio", valor: reais(pontos[i].valor) }] }) },
    series: [{ type: "line", data: pontos.map((p) => p.valor), showSymbol: false, color: cor.ambar, lineStyle: { width: 3 }, areaStyle: { color: cor.ambar, opacity: 0.12, origin: "start" } }],
  }), [pontos, reais]);
  return <Grafico opcao={opcao} className="mt-3 h-60" resumo={`Patrimônio de ${reais(pontos[0].valor)} em ${diaBr(pontos[0].data)} a ${reais(pontos.at(-1)!.valor)} em ${diaBr(pontos.at(-1)!.data)}.`} tabela={{ colunas: ["Data", "Patrimônio"], linhas: amostra(pontos).map((i) => [diaBr(pontos[i].data), reais(pontos[i].valor)]) }} />;
}
