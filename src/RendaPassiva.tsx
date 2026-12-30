import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router";
import { avalia, hoje, nomeDe } from "../motor/carteira.ts";
import { recebimentos, somaMeses } from "../motor/evolucao.ts";
import { indicadores } from "../motor/indicadores.ts";
import { acima, aoMes, cresce, quandoChega } from "../motor/simula.ts";
import { doAtivo } from "./areas.ts";
import { useEvolucao } from "./busca.ts";
import { Explica } from "./BeeAI.tsx";
import { type Cores, dica, Grafico, quadro } from "./Grafico.tsx";
import { Espera, Fichas, Numero, Numeros, Pagina, Painel } from "./Pagina.tsx";
import { ate, Campo, PASSOU, tempo, useBase } from "./Simulador.tsx";
import { DeQuinze, Dinheiro, preco, Quantos, tamanho, taxa, useReais } from "./ui.tsx";

export function RendaPassiva() {
  const base = useBase(), { historico, contas, erro, refaz } = useEvolucao(base.reais), dia = hoje();
  const [quero, setQuero] = useState("1.000,00"), [tenho, setTenho] = useState<string>(), [aporte, setAporte] = useState("300,00"), [escolha, setQual] = useState<"meus" | "juros" | "outra">(), [outra, setOutra] = useState("8");
  /** O que cada papel da pessoa pagou em 12 meses, por cota. */
  const pagam = useMemo(() => {
    if (!historico || !base.dados) return [];
    const itens = Map.groupBy(base.reais.flatMap((k) => avalia(k.movimentacoes, base.dados!.ativos).itens), (i) => i.codigo);
    return [...itens].flatMap(([codigo, l]) => { const { pago, dy } = indicadores(l[0].ativo, [], historico); return dy ? [{ codigo, nome: nomeDe(l[0].ativo), unidade: l[0].ativo.tipo === "acao" ? "ação" : "cota", pago, dy, tem: l.reduce((s, i) => s + i.quantidade, 0), valor: l.reduce((s, i) => s + i.valor, 0) }] : []; }).sort((a, b) => b.dy - a.dy);
  }, [historico, base.dados, base.reais]);
  const temMovs = base.reais.some((k) => k.movimentacoes.length);
  if (!base.pronto || (temMovs && !historico)) return <Pagina titulo="Renda passiva" area="/planejar"><section className="painel xl:col-span-3"><Espera erro={base.erro || erro} refaz={() => { base.refaz(); refaz(); }} /></section></Pagina>;
  const recebeu = historico ? recebimentos(contas, historico.proventos, dia).filter((r) => r.recebido && r.tipo !== "amortizacao" && (r.pagamento ?? r.com) > somaMeses(dia, -12)).reduce((s, r) => s + r.total, 0) : 0;
  const meus = pagam.length && base.patrimonio > 0 ? (pagam.reduce((s, p) => s + p.dy * p.valor, 0) / base.patrimonio) * 100 : undefined, // o que não paga nada também conta
     juros = base.cdi !== undefined && base.inflacao !== undefined ? acima(base.cdi, base.inflacao) : undefined;
  const opcoes = [...(meus ? [["meus", "O que minha carteira paga"] as const] : []), ...(juros && juros > 0 ? [["juros", "O CDI acima da inflação"] as const] : []), ["outra", "Outra taxa"] as const], qual = escolha ?? opcoes[0][0];
  const rende = qual === "meus" ? meus! : qual === "juros" ? juros! : ate(outra, 100), renda = ate(quero, 1e9), jaTem = ate(tenho ?? "0", 1e12), plano = { inicial: jaTem, aporte: ate(aporte, 1e9), taxa: rende };
  // Os proventos são a soma de 12 meses; os juros são compostos.
  const mes = qual === "meus" ? rende / 12 : aoMes(rende), precisa = rende ? renda / (mes / 100) : 0, agora = (jaTem * mes) / 100, chega = rende ? quandoChega(plano, precisa) : undefined;
  return (
    <Pagina titulo="Renda passiva" area="/planejar" topo={<div aria-live="polite">
      <p className="mt-1">Para receber <Dinheiro valor={renda} /> por mês, você precisa de</p>
      <p className={`leading-tight font-bold tracking-tight ${tamanho(precisa)}`}>{rende ? <Dinheiro valor={precisa} /> : "–"}</p>
      <Numeros className="mt-3">
        <Numero nome="Rendendo por ano">{taxa(rende)}</Numero>
        {jaTem > 0 && <Numero nome="O que você já tem renderia por mês"><Dinheiro valor={agora} /></Numero>}
        <Numero nome="Com os seus aportes, você chega">{chega === undefined ? "em mais de 100 anos" : chega ? `em ${tempo(chega)}` : "já chegou"}</Numero>
      </Numeros>
    </div>}>
      <Painel titulo="Seu plano">
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Campo dinheiro nome="Quero receber por mês" valor={quero} ao={setQuero} dica="1.000" />
          <Campo dinheiro nome="Já tenho" valor={tenho ?? ""} ao={setTenho} dica="0,00" patrimonio={base.patrimonio} />
          <Campo dinheiro nome="Coloco por mês" valor={aporte} ao={setAporte} dica="0,00" />
          <div className="grid content-start gap-3">
            <div><p aria-hidden className="mb-1 font-semibold">Quanto rende</p><Fichas nome="Quanto rende" valor={qual} opcoes={opcoes} aoMudar={setQual} /></div>
            {qual === "outra" ? <Campo nome="% ao ano" valor={outra} ao={setOutra}>{ate(outra, 1e9) > 100 && PASSOU}</Campo> : <p className="text-[0.9375rem] leading-snug text-suave">{qual === "meus" ? "Os proventos dos últimos 12 meses sobre tudo o que você tem, contando o que não paga nada." : "Assim o patrimônio mantém o poder de compra. Tudo aqui está no dinheiro de hoje, e a conta supõe que o aporte sobe junto com a inflação."}</p>}
          </div>
        </div>
      </Painel>
      <Painel titulo="A renda ao longo dos anos" className="xl:col-span-2">
        {rende > 0 && renda > 0 ? <Subida plano={plano} mes={mes} meta={renda} chega={chega} /> : <p className="py-6 text-suave">Diga quanto quer receber e quanto rende.</p>}
        <p className="mt-auto pt-3 text-[0.9375rem] leading-snug text-suave">A conta reaplica tudo o que cair até você chegar lá e não desconta imposto{qual === "juros" ? "" : " nem inflação"}. O que os papéis pagaram não garante o que vão pagar.</p>
      </Painel>
      <Explica extra qual="renda" className="xl:col-span-3" fatos={rende > 0 && renda > 0 ? [
        `Quer receber ${preco(renda)} por mês.`, `Rende ${taxa(rende)} ao ano (${opcoes.find(([t]) => t === qual)![1]}).`, `Patrimônio necessário: ${preco(precisa)}`, `Já tem: ${preco(jaTem)}, que renderia ${preco(agora)} por mês`, `Aporte por mês: ${preco(plano.aporte)}`,
        `Com os aportes, chega ${chega === undefined ? "em mais de 100 anos" : chega ? `em ${tempo(chega)}` : "já agora"}`, qual === "juros" ? "Os valores estão no dinheiro de hoje, e a conta supõe que o aporte sobe junto com a inflação." : "A inflação não foi descontada.", "A conta reaplica tudo o que rende até chegar lá e não desconta imposto.",
      ].join("\n") : undefined} />
      {temMovs && <Painel titulo="O que você já recebe" className="xl:col-span-3" lado={<Link to="/carteira/dividendos" className="inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">Ver dividendos</Link>}>
        <p className="mt-1 leading-snug">Nos últimos 12 meses caíram <b><Dinheiro valor={recebeu} /></b>, uma média de <b><Dinheiro valor={recebeu / 12} /></b> por mês, sem contar as devoluções de capital.</p>
        {pagam.length > 0 && <>
          <h3 className="mt-5 font-bold">Quanto cada papel seu precisaria, sozinho, para pagar <Dinheiro valor={renda} /> por mês</h3>
          <DeQuinze itens={pagam} className="divide-y divide-linha">{(p) => (
            <li key={p.codigo} className="flex flex-wrap items-center justify-between gap-x-4 py-2 leading-snug">
              <div className="min-w-0"><Link to={doAtivo(p.codigo)} className="font-semibold">{p.nome}</Link><p className="text-[0.9375rem] text-suave">pagou {preco(p.pago)} por {p.unidade}, {taxa(p.dy * 100, 1)} do preço</p></div>
              <p className="ml-auto text-right"><b><Quantos n={Math.ceil((renda * 12) / p.pago)} /></b> {p.unidade === "ação" ? "ações" : "cotas"}<span className="block text-[0.9375rem] text-suave">você tem <Quantos n={p.tem} /></span></p>
            </li>
          )}</DeQuinze>
        </>}
      </Painel>}
    </Pagina>
  );
}

function Subida({ plano, mes, meta, chega }: { plano: { inicial: number; aporte: number; taxa: number }; mes: number; meta: number; chega?: number }) {
  const reais = useReais(), anos = Math.min(50, Math.max(5, Math.ceil((chega ?? 600) / 12) + 1)), { inicial, aporte, taxa: rende } = plano;
  const barras = useMemo(() => cresce({ inicial, aporte, taxa: rende }, anos * 12).filter((_, i) => i % 12 === 0).map((p) => (p.total * mes) / 100), [inicial, aporte, rende, mes, anos]);
  const opcao = useCallback((cor: Cores) => ({
    animationDuration: 600,
    grid: { left: 4, right: 4, top: 24, bottom: 4, containLabel: true },
    xAxis: { type: "category", data: barras.map((_, i) => (i ? `${i}` : "hoje")), axisLine: { lineStyle: { color: cor.linha } }, axisTick: { show: false }, axisLabel: { color: cor.suave, fontSize: 13, hideOverlap: true } },
    yAxis: { type: "value", splitNumber: 4, max: (v: { max: number }) => Math.max(v.max, meta * 1.1), splitLine: { lineStyle: { color: cor.linha, opacity: 0.6 } }, axisLabel: { color: cor.suave, fontSize: 13, showMaxLabel: false, formatter: (v: number) => reais(v, true) } },
    tooltip: { trigger: "axis", axisPointer: { type: "none" }, ...quadro(cor), formatter: ([{ dataIndex: i }]: { dataIndex: number }[]) => dica({ titulo: i ? `Daqui a ${tempo(i * 12)}` : "Hoje", linhas: [{ cor: cor.ambar, nome: "Renda por mês", valor: reais(barras[i]) }] }) },
    series: [{ type: "bar", barMaxWidth: 28, data: barras, itemStyle: { color: cor.ambar, borderRadius: [4, 4, 0, 0] }, markLine: { silent: true, symbol: "none", data: [{ yAxis: meta }], lineStyle: { color: cor.tinta, width: 2, type: [8, 5] }, label: { position: "insideStartTop", formatter: "O que você quer", color: cor.tinta, fontSize: 13, textBorderColor: cor.cartao, textBorderWidth: 3 } } }],
  }), [barras, meta, reais]);
  return <Grafico opcao={opcao} className="mt-2 h-72" resumo={`Renda por mês de ${reais(barras[0])} hoje a ${reais(barras.at(-1)!)} em ${tempo((barras.length - 1) * 12)}.`} tabela={{ colunas: ["Daqui a", "Renda por mês"], linhas: barras.map((v, i) => [i ? tempo(i * 12) : "Hoje", reais(v)]) }} />;
}
