import type { EChartsCoreOption, EChartsType } from "echarts/core";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useEscuro } from "./preferencias.ts";

const NOMES = ["fundo", "cartao", "tinta", "suave", "destaque", "linha", "ambar", "bronze", "noite", "branco", "ganho", "perda"] as const;
export type Cores = Record<(typeof NOMES)[number], string>;
/** As cores do tema em hexadecimal: o gráfico é desenhado num canvas, que não entende as variáveis nem as misturas do CSS. */
function cores() {
  const pincel = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!, prova = document.body.appendChild(document.createElement("i"));
  const lidas = NOMES.map((nome) => {
    prova.style.color = `var(--color-${nome})`;
    pincel.clearRect(0, 0, 1, 1);
    pincel.fillStyle = getComputedStyle(prova).color;
    pincel.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pincel.getImageData(0, 0, 1, 1).data;
    return [nome, `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`];
  });
  prova.remove();
  return Object.fromEntries(lidas) as Cores;
}

type Dica = { titulo: string; linhas: { cor?: string; nome: string; valor: string }[] };
/** O quadro que aparece ao passar o dedo ou o mouse. Montado com textContent: os nomes vêm de fora. */
export function dica({ titulo, linhas }: Dica) {
  const e = (tag: string, estilo: string, texto = "", ...dentro: Node[]) => { const n = document.createElement(tag); n.style.cssText = estilo; n.textContent = texto; n.append(...dentro); return n; };
  return e("div", "font:500 15px/1.4 inherit;white-space:nowrap", "", e("div", "opacity:.8;margin-bottom:4px", titulo), ...linhas.map((l) =>
    e("div", "display:flex;align-items:center;gap:8px", "", ...(l.cor ? [e("i", `width:14px;height:3px;border-radius:2px;background:${l.cor}`)] : []), e("span", "opacity:.8", l.nome), e("b", "margin-left:auto;padding-left:12px", l.valor))));
}
export const quadro = (cor: Cores) => ({ backgroundColor: cor.cartao, borderColor: cor.linha, textStyle: { color: cor.tinta, fontFamily: "inherit" }, padding: 12, extraCssText: "border-radius:16px;box-shadow:0 12px 28px -12px rgba(4,11,37,.5)", confine: true });

const MES = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
/** Eixos dos gráficos de linha no tempo: só o que ajuda a ler. */
export function noTempo(cor: Cores, datas: string[], valor: (v: number) => string) {
  const anos = (Date.parse(datas.at(-1)!) - Date.parse(datas[0])) / 3.156e10, letra = { color: cor.suave, fontSize: 13 };
  return {
    animationDuration: 600,
    grid: { left: 4, right: 12, top: 12, bottom: 4, containLabel: true },
    xAxis: { type: "category", data: datas, boundaryGap: false, axisLine: { lineStyle: { color: cor.linha } }, axisTick: { show: false }, axisLabel: { ...letra, hideOverlap: true, showMinLabel: false, showMaxLabel: false, interval: (i: number, d: string) => i > 0 && (anos > 3 ? d.slice(0, 4) !== datas[i - 1].slice(0, 4) : anos > 0.2 ? d.slice(0, 7) !== datas[i - 1].slice(0, 7) : true),
      formatter: (d: string) => (anos > 3 ? d.slice(0, 4) : anos > 0.2 ? `${MES.format(new Date(d)).replace(".", "")}${d.slice(5, 7) === "01" || anos > 1 ? ` ${d.slice(2, 4)}` : ""}` : d.slice(5).split("-").reverse().join("/")) } },
    yAxis: { type: "value", scale: true, splitNumber: 4, splitLine: { lineStyle: { color: cor.linha, opacity: 0.6 } }, axisLabel: { ...letra, formatter: valor } },
  };
}

/** Um gráfico do ECharts, que só é baixado aqui. `resumo` diz em palavras o que ele mostra, e `tabela` traz os mesmos números para quem não vê o desenho. */
export function Grafico({ opcao, resumo, className = "h-72", tabela }: { opcao: (cor: Cores) => EChartsCoreOption; resumo: string; className?: string; tabela?: { colunas: string[]; linhas: ReactNode[][] } }) {
  const lugar = useRef<HTMLDivElement>(null), escuro = useEscuro();
  const [grafico, setGrafico] = useState<EChartsType>();
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let aberto: EChartsType | undefined, vale = true;
    const vigia = new ResizeObserver(() => aberto?.resize());
    import("./echarts.ts").then(({ init }) => {
      if (!vale || !lugar.current) return;
      setGrafico((aberto = init(lugar.current)));
      vigia.observe(lugar.current);
    }, () => vale && setFalhou(true));
    return () => { vale = false; vigia.disconnect(); aberto?.dispose(); };
  }, []);
  useEffect(() => { if (grafico && !grafico.isDisposed()) grafico.setOption({ textStyle: { fontFamily: getComputedStyle(document.body).fontFamily }, animation: !matchMedia("(prefers-reduced-motion: reduce)").matches, ...opcao(cores()) }, { notMerge: true }); }, [grafico, opcao, escuro]);
  return (
    <figure>
      <div ref={lugar} role="img" aria-label={resumo} className={`w-full touch-pan-y ${className}`}>{falhou && <p className="pt-6 text-suave">Não deu para abrir o gráfico. Confira a internet e atualize a página.</p>}</div>
      {tabela && (
        <details className="mt-2 text-[0.9375rem]">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-suave underline underline-offset-4">Ver em tabela</summary>
          <Tabela {...tabela} />
        </details>
      )}
    </figure>
  );
}
export const Tabela = ({ colunas, linhas, className = "" }: { colunas: ReactNode[]; linhas: ReactNode[][]; className?: string }) => (
  <div className={`desliza relative max-h-96 overflow-auto ${className}`} tabIndex={0}>
    <table className="tabela">
      <thead><tr>{colunas.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
      <tbody>{linhas.map((l, i) => <tr key={i}>{l.map((v, j) => (j ? <td key={j}>{v}</td> : <th key={j} scope="row">{v}</th>))}</tr>)}</tbody>
    </table>
  </div>
);
