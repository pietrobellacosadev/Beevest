import { type ReactNode, useCallback, useMemo, useState } from "react";
import { avalia, hoje, numero as le } from "../motor/carteira.ts";
import { acumulado12 } from "../motor/evolucao.ts";
import { aportePara, cresce, type Plano, quandoChega, semImposto } from "../motor/simula.ts";
import { Explica } from "./BeeAI.tsx";
import { useHistorico } from "./busca.ts";
import { abreCarteiras, type Carteira, useCarteiras } from "./carteiras.ts";
import { useCotacoes } from "./Cotacoes.tsx";
import { type Cores, dica, Grafico, quadro } from "./Grafico.tsx";
import { Espera, Fichas, Numero, Numeros, Pagina, Painel } from "./Pagina.tsx";
import { usePrivado } from "./preferencias.ts";
import { CAMPO, Dinheiro, escreve, preco, tamanho, taxa, useReais } from "./ui.tsx";

/** O que os simuladores usam de verdade: os juros de hoje, a inflação de 12 meses e o patrimônio da pessoa. */
export function useBase() {
  const juros = useCotacoes("indicadores"), ipca = useHistorico(["IPCA"], Number(hoje().slice(0, 4)) - 2), dados = useCarteiras(), tem = dados && typeof dados === "object" ? dados : undefined;
  const reais: Carteira[] = useMemo(() => tem?.carteiras.filter((k) => !k.simulada) ?? [], [tem]), patrimonio = useMemo(() => reais.reduce((s, k) => s + avalia(k.movimentacoes, tem!.ativos).total, 0), [reais, tem]);
  const de = (codigo: string) => juros.dados?.find((d) => d.codigo === codigo)?.valor, cdi = de("CDI"), poupanca = de("POUPANCA");
  return {
    pronto: juros.dados && ipca.dados && typeof dados === "object", erro: juros.erro || ipca.erro || (dados === "falhou" ? "Não deu para abrir suas carteiras. Confira a internet." : ""), refaz: () => { juros.refaz(); ipca.refaz(); if (dados === "falhou") abreCarteiras(); }, reais, dados: tem, patrimonio,
    cdi: cdi === undefined ? undefined : ((1 + cdi / 100) ** 252 - 1) * 100, poupanca: poupanca === undefined ? undefined : ((1 + poupanca / 100) ** 12 - 1) * 100, inflacao: acumulado12(ipca.dados?.series.IPCA).at(-1)?.[1],
  };
}
export const tempo = (meses: number) => { const a = Math.floor(meses / 12), m = meses % 12; return [a && `${a} ${a > 1 ? "anos" : "ano"}`, m && `${m} ${m > 1 ? "meses" : "mês"}`].filter(Boolean).join(" e ") || "agora"; };

/** Um campo de número escrito à brasileira. `valor` fica como texto: enquanto a pessoa digita, "1," ainda não é número. */
export function Campo({ nome, valor, ao, dica, patrimonio = 0, children }: { nome: string; valor: string; ao: (v: string) => void; dica?: string; /** Com ele, um botão preenche o campo com o total das carteiras de verdade, que some no modo privacidade. */ patrimonio?: number; children?: ReactNode }) {
  const privado = usePrivado(), meu = escreve(Math.round(patrimonio * 100) / 100), esconde = privado && patrimonio > 0 && valor === meu, errado = valor !== "" && lido(valor) === undefined;
  return (
    <div className="grid content-start gap-1">
      <label className="grid gap-1 font-semibold">{nome}<input inputMode="decimal" autoComplete="off" placeholder={esconde ? "••••" : dica} value={esconde ? "" : valor} aria-invalid={errado || undefined} onChange={(e) => ao(e.target.value)} className={CAMPO} /></label>
      {errado && <p role="alert" className="text-[0.9375rem] leading-snug">Escreva só o número, como 1.500 ou 12,5.</p>}
      {!privado && patrimonio > 0.005 && <button type="button" className="min-h-11 justify-self-start text-[0.9375rem] font-semibold text-destaque underline underline-offset-4" onClick={() => ao(meu)}>Usar meu patrimônio</button>}
      {children}
    </div>
  );
}
/** Aceita "12,5%" e, quando a pessoa põe um zero no fim de "1.000", entende 10.000, e não 1. Uma taxa colada de outro lugar, como 13.6475, tem mais que isso depois do ponto só por ter casas: em milhares o que vem depois termina em zeros. */
const lido = (texto: string) => le(texto.trim().replace(/%$/, "").replace(/^([1-9]\d{0,2})\.(\d{3}0+)$/, "$1$2"));
export const ate = (texto: string, maximo: number) => Math.min(maximo, lido(texto) ?? 0);
export const PASSOU = <p className="text-[0.9375rem] text-suave">A conta vai até 100% ao ano.</p>;

const TAXAS = [["cdi", "100% do CDI"], ["poupanca", "Poupança"], ["outra", "Outra taxa"]] as const;
const MAXIMO = 1e12;

export function Simulador() {
  const base = useBase();
  const [inicial, setInicial] = useState("1000"), [aporte, setAporte] = useState("300"), [anos, setAnos] = useState("10"), [qual, setQual] = useState<(typeof TAXAS)[number][0]>("cdi"), [outra, setOutra] = useState("10"), [real, setReal] = useState(false), [meta, setMeta] = useState("100000");
  const juros = qual === "outra" ? ate(outra, 100) : base[qual], meses = Math.round(ate(anos, 50) * 12);
  const plano: Plano = useMemo(() => ({ inicial: ate(inicial, MAXIMO), aporte: ate(aporte, MAXIMO), taxa: juros ?? 0, inflacao: real ? base.inflacao : 0 }), [inicial, aporte, juros, real, base.inflacao]), pontos = useMemo(() => cresce(plano, meses), [plano, meses]);
  if (!base.pronto) return <Pagina titulo="Simulador de investimentos" area="/planejar"><section className="painel xl:col-span-3"><Espera erro={base.erro} refaz={base.refaz} /></section></Pagina>;
  const fim = pontos.at(-1)!, alvo = ate(meta, MAXIMO), chega = quandoChega(plano, alvo), liquido = qual === "poupanca" ? fim.total : semImposto(plano, meses);
  return (
    <Pagina titulo="Simulador de investimentos" area="/planejar" topo={<div aria-live="polite">
      <p className="mt-1">Em {tempo(meses)}, você teria</p>
      <p className={`leading-tight font-bold tracking-tight ${tamanho(fim.total)}`}><Dinheiro valor={fim.total} /></p>
      <Numeros className="mt-3"><Numero nome="Saem do seu bolso"><Dinheiro valor={fim.aplicado} /></Numero><Numero nome="Os juros somam"><Dinheiro valor={fim.total - fim.aplicado} /></Numero><Numero nome={qual === "poupanca" ? "A poupança não paga imposto" : "Já sem o imposto de um CDB"}><Dinheiro valor={liquido} /></Numero></Numeros>
    </div>}>
      <Painel titulo="Seu plano">
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Campo nome="Começa com" valor={inicial} ao={setInicial} dica="0,00" patrimonio={base.patrimonio} />
          <Campo nome="Coloca por mês" valor={aporte} ao={setAporte} dica="0,00" />
          <Campo nome="Por quantos anos" valor={anos} ao={setAnos} dica="10">{ate(anos, 1e9) > 50 && <p className="text-[0.9375rem] text-suave">A conta vai até 50 anos.</p>}</Campo>
          <div className="grid content-start gap-3">
            <div><p aria-hidden className="mb-1 font-semibold">Quanto rende</p><Fichas nome="Quanto rende" valor={qual} opcoes={TAXAS.filter(([t]) => t === "outra" || base[t] !== undefined)} aoMudar={setQual} /></div>
            {qual === "outra" ? <Campo nome="% ao ano" valor={outra} ao={setOutra}>{ate(outra, 1e9) > 100 && PASSOU}</Campo> : <p className="text-[0.9375rem] leading-snug text-suave">{taxa(juros!)} ao ano, a taxa de agora.</p>}
          </div>
          {base.inflacao !== undefined && <label className="flex min-h-11 items-center gap-3 leading-snug"><input type="checkbox" className="size-5 shrink-0 accent-ambar" checked={real} onChange={(e) => setReal(e.target.checked)} />Descontar a inflação, de {taxa(base.inflacao)} ao ano</label>}
        </div>
      </Painel>
      <Painel titulo="Como o dinheiro cresce" className="xl:col-span-2">
        {meses > 0 ? <Crescimento pontos={pontos} /> : <p className="py-6 text-suave">Diga por quantos anos.</p>}
        <p className="mt-auto pt-3 text-[0.9375rem] leading-snug text-suave">{real ? "Valores no dinheiro de hoje, com o aporte subindo junto com a inflação. " : ""}É uma conta de juros compostos com a mesma taxa o tempo todo. Na vida real, os juros mudam.</p>
      </Painel>
      <Painel titulo="Uma meta" className="xl:col-span-3">
        <div className="mt-3 grid items-start gap-x-8 gap-y-4 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <Campo nome="Quero juntar" valor={meta} ao={setMeta} dica="100.000" />
          {alvo > 0 && <dl className="linhas" aria-live="polite">
            <div><dt>Com este plano, você chega</dt><dd>{chega === undefined ? "em mais de 100 anos" : chega === 0 ? "já chegou" : `em ${tempo(chega)}`}</dd></div>
            {meses > 0 && <div><dt>Para chegar em {tempo(meses)}, coloque por mês</dt><dd><Dinheiro valor={aportePara(plano, alvo, meses)} /></dd></div>}
          </dl>}
        </div>
        {qual !== "poupanca" && <p className="pt-3 text-[0.9375rem] leading-snug text-suave">O prazo e o aporte são antes do imposto de renda.</p>}
      </Painel>
      <Explica extra qual="simulador" className="xl:col-span-3" fatos={meses > 0 ? [
        `Simulação de ${tempo(meses)}, começando com ${preco(plano.inicial)} e colocando ${preco(plano.aporte)} por mês.`, `Rende ${taxa(plano.taxa)} ao ano (${TAXAS.find(([t]) => t === qual)![1]}).`, `Total no fim: ${preco(fim.total)}`, `Do bolso: ${preco(fim.aplicado)}`, `Juros: ${preco(fim.total - fim.aplicado)}`,
        qual === "poupanca" ? "A poupança não paga imposto de renda." : `Total no fim já sem o imposto de um CDB: ${preco(liquido)}`, real ? `Os valores estão no dinheiro de hoje: já descontam a inflação de ${taxa(base.inflacao!)} ao ano, e o aporte sobe junto com ela.` : "A inflação não foi descontada.",
        alvo > 0 && `Meta: ${preco(alvo)}. Com este plano, chega ${chega === undefined ? "em mais de 100 anos" : chega ? `em ${tempo(chega)}` : "já no começo"}. Para chegar em ${tempo(meses)}, o aporte por mês teria de ser ${preco(aportePara(plano, alvo, meses))}.`, "A conta usa a mesma taxa o tempo todo.",
      ].filter(Boolean).join("\n") : undefined} />
    </Pagina>
  );
}

function Crescimento({ pontos }: { pontos: ReturnType<typeof cresce> }) {
  const reais = useReais(), meses = pontos.length - 1;
  // Até dois anos, uma barra por mês; daí em diante, uma por ano e a do fim, se ele não fecha o ano.
  const barras = useMemo(() => pontos.map((p, i) => ({ ...p, i })).filter(({ i }) => i > 0 && (meses <= 24 || i % 12 === 0 || i === meses)).map((p) => ({ ...p, nome: meses <= 24 ? `${p.i}º mês` : tempo(p.i) })), [pontos, meses]);
  const opcao = useCallback((cor: Cores) => ({
    animationDuration: 600,
    grid: { left: 4, right: 4, top: 12, bottom: 4, containLabel: true },
    xAxis: { type: "category", data: barras.map((b) => (meses <= 24 ? `${b.i}` : `${Math.round((b.i / 12) * 10) / 10}`.replace(".", ","))), name: "", axisLine: { lineStyle: { color: cor.linha } }, axisTick: { show: false }, axisLabel: { color: cor.suave, fontSize: 13, hideOverlap: true } },
    yAxis: { type: "value", splitNumber: 4, splitLine: { lineStyle: { color: cor.linha, opacity: 0.6 } }, axisLabel: { color: cor.suave, fontSize: 13, formatter: (v: number) => reais(v, true) } },
    tooltip: { trigger: "axis", axisPointer: { type: "none" }, ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: barras[i].nome, linhas: [{ nome: "Total", valor: reais(barras[i].total) }, { cor: cor.ambar, nome: "Juros", valor: reais(barras[i].total - barras[i].aplicado) }, { cor: cor.suave, nome: "Do seu bolso", valor: reais(barras[i].aplicado) }] }) },
    series: [
      { type: "bar", name: "Do seu bolso", stack: "t", barMaxWidth: 28, data: barras.map((b) => b.aplicado), itemStyle: { color: cor.suave } },
      { type: "bar", name: "Juros", stack: "t", barMaxWidth: 28, data: barras.map((b) => b.total - b.aplicado || null), itemStyle: { color: cor.ambar, borderRadius: [4, 4, 0, 0] } },
    ],
  }), [barras, meses, reais]);
  return <>
    <ul className="legenda mt-3"><li><span aria-hidden className="size-3 rounded-sm bg-ambar" />Juros</li><li><span aria-hidden className="size-3 rounded-sm bg-suave" />Do seu bolso</li><li className="ml-auto text-suave">{meses <= 24 ? "por mês" : "por ano"}</li></ul>
    <Grafico opcao={opcao} className="mt-2 h-72" resumo={`Em ${tempo(meses)}, ${reais(pontos.at(-1)!.total)}, sendo ${reais(pontos.at(-1)!.aplicado)} do seu bolso.`} tabela={{ colunas: ["Quando", "Do seu bolso", "Juros", "Total"], linhas: barras.map((b) => [b.nome, reais(b.aplicado), reais(b.total - b.aplicado), reais(b.total)]) }} />
  </>;
}
