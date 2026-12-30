import { useCallback, useMemo, useState } from "react";
import { diaBr, hoje } from "../motor/carteira.ts";
import { acumulado12, pontosDe, somaMeses } from "../motor/evolucao.ts";
import { useHistorico } from "./busca.ts";
import { type Cotacao, useCotacoes } from "./Cotacoes.tsx";
import { type Cores, dica, Grafico, noTempo, quadro, Tabela } from "./Grafico.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { amostra } from "./Resultados.tsx";
import { Muda, porcento, preco, taxa } from "./ui.tsx";

const pontos = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
/** Os que têm gráfico. No IPCA e no IGP-M, o acumulado de 12 meses, que é o que se compara com a meta e com os juros. */
const LINHAS = [["SELIC", "Selic"], ["IPCA", "IPCA"], ["IGPM", "IGP-M"], ["USD", "Dólar"], ["EUR", "Euro"], ["IBOV", "Ibovespa"], ["IFIX", "IFIX"]] as const;
type Linha = (typeof LINHAS)[number][0];
const escreve = (qual: Linha, v: number) => (qual === "USD" || qual === "EUR" ? preco(v) : qual === "IBOV" || qual === "IFIX" ? `${pontos(v)} pontos` : taxa(v));
const TEMPOS = [["1", "1 ano"], ["5", "5 anos"], ["10", "10 anos"]] as const;
const FOCUS = [["IPCA", "IPCA", taxa], ["Selic", "Selic no fim do ano", taxa], ["Câmbio", "Dólar", preco], ["PIB Total", "Crescimento do PIB", taxa]] as const;

export function Indicadores() {
  const { dados, erro, refaz } = useCotacoes("indicadores"), historico = useHistorico(["SELIC", "IPCA", "IGPM", "USD", "EUR", "IBOV", "IFIX"], Number(hoje().slice(0, 4)) - 11);
  const [linha, setLinha] = useState<Linha>("SELIC"), [tempo, setTempo] = useState<(typeof TEMPOS)[number][0]>("5");
  const de = useMemo(() => new Map(dados?.map((d) => [d.codigo, d])), [dados]);
  const em12 = useMemo(() => Object.fromEntries((["IPCA", "IGPM"] as const).map((c) => [c, acumulado12(historico.dados?.series[c])])), [historico.dados]);
  if (!dados) return <Pagina titulo="Indicadores econômicos" area="/mercado"><section className="painel xl:col-span-3"><Espera erro={erro} refaz={refaz} /></section></Pagina>;
  const inicio = somaMeses(hoje(), -12 * +tempo), serie = (linha === "IPCA" || linha === "IGPM" ? em12[linha] : pontosDe(historico.dados?.series[linha])).filter(([d]) => d >= inicio);
  const focus = dados.filter((d) => d.tipo === "expectativa" && d.codigo.slice(-4) >= hoje().slice(0, 4)), anos = [...new Set(focus.map((d) => d.codigo.slice(-4)))].sort().slice(0, 4); // o banco guarda as de anos que já passaram
  return (
    <Pagina titulo="Indicadores econômicos" area="/mercado">
      <Painel className="h-full" titulo="Juros">
        <dl className="linhas mt-2">
          <Item nome="Selic" ajuda="A meta do Banco Central, que serve de base para os outros juros." a={de.get("SELIC")} mostra={(v) => `${taxa(v)} ao ano`} />
          <Item nome="CDI" ajuda="A taxa entre os bancos, que a maioria da renda fixa acompanha." a={de.get("CDI")} mostra={(v) => `${taxa(((1 + v / 100) ** 252 - 1) * 100)} ao ano`} />
          <Item nome="Poupança" ajuda="O que rende no mês um depósito feito na data deste dado." a={de.get("POUPANCA")} mostra={(v) => `${taxa(v)} no mês`} />
        </dl>
      </Painel>
      <Painel className="h-full" titulo="Inflação">
        <dl className="linhas mt-2">
          {([["IPCA", "A inflação oficial, medida pelo IBGE."], ["IGPM", "Usado em muitos contratos de aluguel, medido pela FGV."]] as const).map(([c, ajuda]) => (
            <Item key={c} nome={c === "IGPM" ? "IGP-M" : c} ajuda={ajuda} a={de.get(c)} mes mostra={(v) => <>{taxa(v)} no mês{em12[c].length > 0 && <span className="block">{taxa(em12[c].at(-1)![1])} em 12 meses</span>}</>} />
          ))}
        </dl>
      </Painel>
      <Painel className="h-full" titulo="Câmbio e bolsa">
        <dl className="linhas mt-2">
          {(["USD", "EUR", "IBOV", "IFIX"] as const).map((c) => <Item key={c} nome={LINHAS.find(([l]) => l === c)![1]} a={de.get(c)} mostra={(v) => <>{escreve(c, v)} <Muda v={de.get(c)!.dia} /></>} />)}
        </dl>
      </Painel>
      <Painel titulo="Histórico" className="xl:col-span-3" lado={<Fichas nome="Período" valor={tempo} opcoes={TEMPOS} aoMudar={setTempo} />}>
        <Fichas className="mt-3" nome="Indicador" valor={linha} opcoes={LINHAS} aoMudar={setLinha} />
        {serie.length > 1 ? <Historico qual={linha} serie={serie} /> : historico.dados ? <p className="py-6 text-suave">Ainda não há histórico deste indicador.</p> : <Espera erro={historico.erro} refaz={historico.refaz} />}
      </Painel>
      {focus.length > 0 && (
        <Painel titulo="O que o mercado espera" className="xl:col-span-3" lado={<span className="text-suave">Boletim Focus de {diaBr(focus.reduce((d, f) => (f.data > d ? f.data : d), ""))}</span>}>
          <Tabela className="mt-3" colunas={["", ...anos]} linhas={FOCUS.map(([chave, nome, mostra]) => [nome, ...anos.map((a) => { const e = de.get(`Focus ${chave} ${a}`); return e ? mostra(e.valor) : "–"; })])} />
          <p className="mt-3 text-[0.9375rem] leading-snug text-suave">É a mediana do que bancos e consultorias responderam ao Banco Central. É previsão, e costuma mudar toda semana.</p>
        </Painel>
      )}
    </Pagina>
  );
}

const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const Item = ({ nome, ajuda, a, mes, mostra }: { nome: string; ajuda?: string; a?: Cotacao; mes?: boolean; mostra: (v: number) => React.ReactNode }) => a && (
  <div><dt className="font-bold">{nome}</dt><dd className="text-right">{mostra(a.valor)}</dd><dd className="w-full text-[0.875rem] font-normal text-suave">{ajuda} {mes ? `Dado de ${MES.format(new Date(a.data))}.` : `Em ${diaBr(a.data)}.`}</dd></div>
);

function Historico({ qual, serie }: { qual: Linha; serie: [string, number][] }) {
  const nome = LINHAS.find(([l]) => l === qual)![1] + (qual === "IPCA" || qual === "IGPM" ? " em 12 meses" : "");
  const opcao = useCallback((cor: Cores) => ({
    ...noTempo(cor, serie.map(([d]) => d), (v) => (qual === "USD" || qual === "EUR" ? preco(v) : qual === "IBOV" || qual === "IFIX" ? pontos(v) : taxa(v, 0))),
    tooltip: { trigger: "axis", ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: diaBr(serie[i][0]), linhas: [{ cor: cor.ambar, nome, valor: escreve(qual, serie[i][1]) }] }) },
    series: [{ type: "line", data: serie.map(([, v]) => v), showSymbol: false, step: qual === "SELIC" ? "end" : false, color: cor.ambar, lineStyle: { width: 3 } }],
  }), [qual, serie, nome]);
  const muda = serie.at(-1)![1] / serie[0][1] - 1;
  return <Grafico className="mt-3 h-72" opcao={opcao} resumo={`${nome}: de ${escreve(qual, serie[0][1])} em ${diaBr(serie[0][0])} a ${escreve(qual, serie.at(-1)![1])} em ${diaBr(serie.at(-1)![0])}${/USD|EUR|IBOV|IFIX/.test(qual) ? `, ${porcento(muda)}` : ""}.`}
    tabela={{ colunas: ["Data", nome], linhas: amostra(serie.map(([data]) => ({ data }))).map((i) => [diaBr(serie[i][0]), escreve(qual, serie[i][1])]) }} />;
}
