import { Button, Slider } from "glisse";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router";
import { avalia, diaBr, nomeDe, resume } from "../motor/carteira.ts";
import { leitor } from "../motor/evolucao.ts";
import { useEvolucao } from "./busca.ts";
import type { Dados } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { Favo, Flor } from "./Colmeia.tsx";
import { TelaVazia } from "./Inicio.tsx";
import { Espera } from "./Pagina.tsx";
import { semNada, useEscolha } from "./Resultados.tsx";
import { CAMPO, Dinheiro, Icone, porcento, Resultado, tamanho } from "./ui.tsx";
import { Volta } from "./volta.tsx";
import { CampoData } from "./campos.tsx";

export const Replay = () => <ComCarteiras fora={<Navigate to="/carteira" replace />}>{(dados) => <Dentro {...dados} />}</ComCarteiras>;

/** Do começo ao fim em uns 15 segundos, qualquer que seja o tempo de carteira. */
const PASSO = 60, PASSOS = 250;
/** Onde cabe cada investimento. No computador, em volta da flor, começando pelos lados; no celular e no tablet, embaixo dela, três e dois por fileira. Daí em diante, fileiras inteiras. */
const EM_VOLTA = [[3, 2], [11, 2], [4, 1], [10, 1], [4, 3], [10, 3], [2, 1], [12, 1], [2, 3], [12, 3], [1, 2], [13, 2]];
const fileiras = (uma: number[], outra: number[]) => (i: number) => {
  const par = uma.length + outra.length, linha = i % par, y = 4 + 2 * Math.floor(i / par);
  return linha < uma.length ? [uma[linha], y] : [outra[linha - uma.length], y + 1];
};
const embaixo = fileiras([5, 7, 9], [6, 8]), sobra = fileiras([7, 5, 9, 3, 11, 1, 13], [6, 8, 4, 10, 2, 12]);
const lugar = (i: number) => {
  const [x, y] = EM_VOLTA[i] ?? sobra(i - EM_VOLTA.length), [cx, cy] = embaixo(i);
  return { "--x": x, "--y": y, "--cx": cx, "--cy": cy } as CSSProperties;
};

function Dentro(dados: Dados) {
  const { escolhidas, seletor } = useEscolha(dados), { pontos, historico, contas, erro, refaz } = useEvolucao(escolhidas);
  const [dia, setDia] = useState<string>(), [tocando, setTocando] = useState(false);
  const fim = Math.max(0, (pontos?.length ?? 1) - 1), i = dia && pontos ? Math.max(0, pontos.findLastIndex((p) => p.data <= dia)) : fim, parou = i >= fim;
  useEffect(() => {
    if (!tocando || !pontos) return;
    if (parou) return setTocando(false);
    const relogio = setTimeout(() => setDia(pontos[Math.min(fim, i + Math.max(1, Math.round(fim / PASSOS)))].data), PASSO);
    return () => clearTimeout(relogio);
  }, [tocando, pontos, parou, i, fim]);
  const precos = useMemo(() => historico && Object.fromEntries(Object.keys(dados.ativos).map((c) => [c, leitor(historico.series[c])])), [historico, dados.ativos]);
  // Cada ativo fica sempre no mesmo favo, pela ordem em que entrou na carteira.
  const ordem = useMemo(() => [...new Set(contas.flat().toSorted((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id - b.id)).flatMap((m) => m.codigo ?? []))], [contas]);
  if (!dados.carteiras.some((k) => k.movimentacoes.length)) return semNada("Replay");
  if (!pontos?.length || !precos) return <TelaVazia titulo="Replay">{pontos && !pontos.length ? <p>Esta carteira ainda não tem movimentações.</p> : <Espera erro={erro} refaz={refaz} />}<div className="mt-3">{seletor}</div></TelaVazia>;

  const { data } = pontos[i];
  const noDia = contas.map((movs) => {
    const ate = movs.filter((m) => m.data <= data), pago = new Map(resume(ate).posicoes.map((p) => [p.codigo, p.custo / p.quantidade])); // antes da primeira cotação, vale o que foi pago
    return avalia(ate, Object.fromEntries(Object.entries(dados.ativos).map(([c, a]) => [c, { ...a, valor: precos[c](data) ?? pago.get(c) ?? 0 }])));
  });
  const soma = (qual: "total" | "lucro" | "custo") => noDia.reduce((s, k) => s + k[qual], 0), total = soma("total");
  const itens = ordem.map((codigo) => ({ codigo, ...noDia.flatMap((k) => k.itens).filter((x) => x.codigo === codigo).reduce((s, x) => ({ valor: s.valor + x.valor, custo: s.custo + x.custo }), { valor: 0, custo: 0 }) }));
  return (
    <div className="malha colmeia inicio replay">
      <Flor>
        <h1 className="text-[min(1.125rem,var(--c)*0.17)]! leading-tight! font-semibold! tracking-normal!">Em {diaBr(data)}</h1>
        <p className={`my-1 leading-tight font-bold tracking-tight ${tamanho(total)}`}><Dinheiro valor={total} /></p>
        {soma("custo") > 0 && <p className="text-[min(1rem,3.7vw)]"><Resultado className="placa" lucro={soma("lucro")} custo={soma("custo")} /></p>}
      </Flor>
      <h2 className="sr-only">Investimentos nesse dia</h2>
      <ul className="contents">
        {itens.map(({ codigo, valor, custo }, n) => {
          const ativo = dados.ativos[codigo], tem = valor > 0.005, rende = custo > 0 ? valor / custo - 1 : 0;
          return (
            <Favo key={codigo} className={`casa quieto ${tem ? (n % 3 === 1 ? "bronze" : "") : "apagado"}`} style={lugar(n)}>
              <span className="line-clamp-2 px-[6%] text-[max(0.75rem,var(--c)*0.1)] max-[22rem]:px-[10%] max-[22rem]:text-[0.6875rem] leading-tight font-bold wrap-anywhere">{nomeDe(ativo).replace("Tesouro ", "")}</span>
              {tem ? <span className="text-[max(0.8125rem,var(--c)*0.09)] leading-snug font-normal"><Dinheiro curto valor={valor} />{custo > 0 && <span className="block">{rende > 0.0005 ? "▲ " : rende < -0.0005 ? "▼ " : ""}{porcento(rende)}</span>}</span> : <span className="sr-only">fora da carteira nesse dia</span>}
            </Favo>
          );
        })}
      </ul>
      <div className="controle">
        <div className="painel">
          <Button size="lg" variant="filled" className="shrink-0 text-noite!" aria-label={tocando ? "Pausar" : "Tocar"} icon={<Icone nome={tocando ? "pausa" : "toca"} />} disabled={!fim} onClick={() => { if (!tocando && parou) setDia(pontos[0].data); setTocando(!tocando); }} />
          <Slider aria-label="Dia" aria-valuetext={diaBr(data)} className="min-w-0 flex-1" min={0} max={fim} value={i} onValueChange={(v) => { setTocando(false); setDia(pontos[v].data); }} />
          <CampoData semRotulo nome="Ir para a data" min={pontos[0].data} max={pontos[fim].data} valor={data} ao={(d) => { setTocando(false); if (d >= pontos[0].data && d <= pontos[fim].data) setDia(d); }} campo={`${CAMPO} w-42! max-sm:w-37! max-sm:pl-2!`} />
        </div>
      </div>
      <div className="col-span-full flex w-[calc(100vw-2rem)] max-w-4xl flex-wrap items-center justify-between gap-3 justify-self-center pt-4">
        <Volta area="/carteira" nome="Carteiras" />
        {seletor}
      </div>
    </div>
  );
}
