import { useCallback, useMemo, useState } from "react";
import { Link, Navigate } from "react-router";
import { avalia, diaBr, hoje, nomeDe } from "../motor/carteira.ts";
import { type Recebimento, recebimentos, soma, somaMeses } from "../motor/evolucao.ts";
import { indicadores } from "../motor/indicadores.ts";
import { doAtivo } from "./areas.ts";
import { useEvolucao } from "./busca.ts";
import type { Dados } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { type Cores, dica, Grafico, quadro } from "./Grafico.tsx";
import { Espera, Fichas, Numero, Numeros, Pagina, Painel } from "./Pagina.tsx";
import { semNada, useEscolha } from "./Resultados.tsx";
import { DeQuinze, Dinheiro, MostraMais, POR_VEZ, porcento, preco, Quantos, tamanho, useReais } from "./ui.tsx";

export const Dividendos = () => <ComCarteiras fora={<Navigate to="/carteira" replace />}>{(dados) => <Dentro {...dados} />}</ComCarteiras>;

export const DE_QUE: Record<string, string> = { dividendo: "Dividendo", jcp: "JCP", rendimento: "Rendimento", amortizacao: "Devolução de capital" };
const quando = (r: Recebimento) => r.pagamento ?? r.com;

function Dentro(dados: Dados) {
  const { escolhidas, seletor } = useEscolha(dados), { historico, contas, erro, refaz } = useEvolucao(escolhidas), dia = hoje();
  const lista = useMemo(() => historico && recebimentos(contas, historico.proventos, dia), [historico, contas, dia]);
  if (!dados.carteiras.some((k) => k.movimentacoes.length)) return semNada("Dividendos");
  if (!lista) return <Pagina titulo="Dividendos" area="/carteira" topo={<div className="mt-4">{seletor}</div>}><section className="painel xl:col-span-3">{contas.flat().length ? <Espera erro={erro} refaz={refaz} /> : <p>Esta carteira ainda não tem movimentações.</p>}</section></Pagina>;
  const recebidos = lista.filter((r) => r.recebido).reverse(), virao = lista.filter((r) => !r.recebido), umAno = somaMeses(dia, -12), doAno = recebidos.filter((r) => quando(r) > umAno);
  const soma12 = doAno.reduce((s, r) => s + r.total, 0), soma = (l: Recebimento[]) => l.reduce((s, r) => s + r.total, 0);
  const itens = escolhidas.flatMap((k) => avalia(k.movimentacoes, dados.ativos).itens), tem = new Map<string, (typeof itens)[number]>();
  for (const i of itens) { const t = tem.get(i.codigo); tem.set(i.codigo, t ? { ...t, custo: t.custo + i.custo, quantidade: t.quantidade + i.quantidade } : i); }
  const porAtivo = [...Map.groupBy(doAno, (r) => r.codigo)].map(([codigo, l]) => ({ codigo, total: soma(l) })).sort((a, b) => b.total - a.total), maior = porAtivo[0]?.total ?? 1;
  return (
    <Pagina titulo="Dividendos" area="/carteira" topo={<>
      <p className={`mt-1 leading-tight font-bold tracking-tight ${tamanho(soma12)}`}><Dinheiro valor={soma12} /></p>
      <p className="mt-1">recebidos nos últimos 12 meses</p>
      <Numeros className="mt-4">
        <Numero nome="Média por mês"><Dinheiro valor={soma12 / 12} /></Numero>
        <Numero nome="Já anunciado, a receber"><Dinheiro valor={soma(virao)} /></Numero>
        <Numero nome="Desde o começo"><Dinheiro valor={soma(recebidos)} /></Numero>
      </Numeros>
      <div className="mt-4">{seletor}</div>
    </>}>
      <PorMes lista={lista} />
      <Painel titulo="A receber">
        {!virao.length && <p className="mt-2 leading-snug text-suave">Nada anunciado para o que você tem agora.</p>}
        <DeQuinze itens={virao} className="divide-y divide-linha">{(r, i) => <Linha key={i} r={r} dados={dados} />}</DeQuinze>
        {virao.length > 0 && <p className="mt-auto pt-3 text-[0.9375rem] leading-snug text-suave">Você já tem direito a estes valores: tinha os papéis na data com.</p>}
      </Painel>
      <Painel titulo="Quem mais paga">
        {!porAtivo.length && <p className="mt-2 leading-snug text-suave">Nenhum provento nos últimos 12 meses.</p>}
        <DeQuinze itens={porAtivo}>
          {(p) => (
            <li key={p.codigo} className="py-2">
              <div className="flex justify-between gap-3 leading-snug"><Link to={doAtivo(p.codigo)} className="font-semibold">{nomeDe(dados.ativos[p.codigo])}</Link><Dinheiro valor={p.total} /></div>
              <div aria-hidden className="mt-1 h-1.5 rounded-full bg-linha"><div className="h-full rounded-full bg-ambar" style={{ width: `${(p.total / maior) * 100}%` }} /></div>
              {(() => { const t = tem.get(p.codigo), { pago = 0, dy = 0 } = t ? indicadores(t.ativo, [], historico!) : {}; return t && !!dy && <p className="mt-1 text-[0.9375rem] leading-snug text-suave">Cada um pagou {t.custo > 0 && <>{porcento((pago * t.quantidade) / t.custo).replace("+", "")} do que você deu por ele, ou </>}{porcento(dy).replace("+", "")} do preço de hoje</p>; })()}
            </li>
          )}
        </DeQuinze>
      </Painel>
      <Recebidos lista={recebidos} dados={dados} />
    </Pagina>
  );
}

const Linha = ({ r, dados }: { r: Recebimento; dados: Dados }) => (
  <li className="py-2 leading-snug">
    <p className="flex flex-wrap justify-between gap-x-3"><span className="font-semibold"><Link to={doAtivo(r.codigo)}>{nomeDe(dados.ativos[r.codigo])}</Link> <span className="font-normal text-suave">{DE_QUE[r.tipo] ?? r.tipo}</span></span><b><Dinheiro valor={r.total} /></b></p>
    <p className="text-[0.9375rem] text-suave">{r.pagamento ? diaBr(r.pagamento) : `data com ${diaBr(r.com)}, pagamento a definir`} · <Quantos n={r.quantidade} /> × {preco(r.valor)}</p>
  </li>
);

function Recebidos({ lista, dados }: { lista: Recebimento[]; dados: Dados }) {
  const [quantos, setQuantos] = useState(POR_VEZ);
  return (
    <Painel titulo="Já recebidos" className="xl:col-span-2">
      {!lista.length && <p className="mt-2 text-suave">Nenhum ainda.</p>}
      <ul className="mt-2 divide-y divide-linha">{lista.slice(0, quantos).map((r, i) => <Linha key={i} r={r} dados={dados} />)}</ul>
      <MostraMais vistos={quantos} total={lista.length} ao={setQuantos} />
      <p className="mt-auto pt-3 text-[0.9375rem] leading-snug text-suave">Valores por papel da lista da B3, antes do imposto dos JCP. Os antigos vêm sem a data do pagamento e aparecem na data com. BDRs, ETFs e fundos fora dessa lista não aparecem.</p>
    </Painel>
  );
}

const VISOES = [["mes", "Por mês"], ["ano", "Por ano"]] as const;
const MES = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" });
/** As barras do que já caiu e, mais claras e tracejadas, as do que ainda vem. */
function PorMes({ lista }: { lista: Recebimento[] }) {
  const reais = useReais(), [visao, setVisao] = useState<"mes" | "ano">("mes");
  const barras = useMemo(() => {
    const tamanhoDaChave = visao === "mes" ? 7 : 4, porChave = Map.groupBy(lista, (r) => quando(r).slice(0, tamanhoDaChave)), dia = hoje(), chaves: string[] = [];
    if (visao === "mes") for (let i = -11; i <= 3; i++) chaves.push(somaMeses(soma(dia.slice(0, 7) + "-01", 14), i).slice(0, 7));
    else for (let a = Math.min(...[...porChave.keys()].map(Number), +dia.slice(0, 4)); a <= +dia.slice(0, 4) + 1; a++) chaves.push(String(a));
    const total = (c: string, recebido: boolean) => (porChave.get(c) ?? []).filter((r) => r.recebido === recebido).reduce((s, r) => s + r.total, 0);
    const todas = chaves.map((c) => ({ nome: visao === "ano" ? c : MES.format(new Date(`${c}-15`)).replace(". de ", " "), caiu: total(c, true), vem: total(c, false) }));
    const fim = todas.findLastIndex((b) => b.caiu || b.vem); // os meses adiante só entram se houver algo neles
    return todas.filter((_, i) => i < (visao === "mes" ? 12 : todas.length - 1) || i <= fim);
  }, [lista, visao]);
  const opcao = useCallback((cor: Cores) => ({
    animationDuration: 600,
    grid: { left: 4, right: 4, top: 12, bottom: 4, containLabel: true },
    xAxis: { type: "category", data: barras.map((b) => b.nome), axisLine: { lineStyle: { color: cor.linha } }, axisTick: { show: false }, axisLabel: { color: cor.suave, fontSize: 13, hideOverlap: true } },
    yAxis: { type: "value", splitNumber: 4, splitLine: { lineStyle: { color: cor.linha, opacity: 0.6 } }, axisLabel: { color: cor.suave, fontSize: 13, formatter: (v: number) => reais(v, true) } },
    tooltip: { trigger: "axis", axisPointer: { type: "none" }, ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: barras[i].nome, linhas: [{ cor: cor.ambar, nome: "Recebido", valor: reais(barras[i].caiu) }, ...(barras[i].vem ? [{ cor: cor.suave, nome: "A receber", valor: reais(barras[i].vem) }] : [])] }) },
    series: [
      { type: "bar", name: "Recebido", stack: "t", barMaxWidth: 28, data: barras.map((b) => ({ value: b.caiu, itemStyle: { borderRadius: b.vem ? 0 : [4, 4, 0, 0] } })), itemStyle: { color: cor.ambar } },
      { type: "bar", name: "A receber", stack: "t", barMaxWidth: 28, data: barras.map((b) => b.vem || null), itemStyle: { color: "transparent", borderColor: cor.suave, borderWidth: 1.5, borderType: "dashed", borderRadius: [4, 4, 0, 0] } },
    ],
  }), [barras, reais]);
  return (
    <Painel titulo="Ao longo do tempo" className="xl:col-span-2" lado={<Fichas nome="Agrupar" valor={visao} opcoes={VISOES} aoMudar={setVisao} />}>
      <ul className="legenda mt-3"><li><span aria-hidden className="size-3 rounded-sm bg-ambar" />Recebido</li><li><span aria-hidden className="size-3 rounded-sm border-2 border-dashed border-suave" />A receber</li></ul>
      <Grafico opcao={opcao} className="mt-2 h-72" resumo={`Proventos: ${barras.map((b) => `${b.nome} ${reais(b.caiu + b.vem)}`).join(", ")}.`} tabela={{ colunas: [visao === "mes" ? "Mês" : "Ano", "Recebido", "A receber"], linhas: barras.toReversed().map((b) => [b.nome, reais(b.caiu), reais(b.vem)]) }} />
    </Painel>
  );
}
