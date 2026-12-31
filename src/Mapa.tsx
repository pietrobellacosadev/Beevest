import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { diaBr } from "../motor/carteira.ts";
import { doAtivo } from "./areas.ts";
import { Forma } from "./Colmeia.tsx";
import { abreCarteiras, useCarteiras } from "./carteiras.ts";
import { type Cotacao, PRAZOS, type Prazo, TIPOS, useCotacoes } from "./Cotacoes.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { Mexeu } from "./Resumo.tsx";
import { porcento } from "./ui.tsx";

/** A variação que já pinta o favo com a cor mais forte. */
const FORTE: Record<Prazo, number> = { dia: 0.03, semana: 0.06, mes: 0.12, ano: 0.4 };
const QUANTOS = 60;

/** O que mais subiu e caiu, uma colmeia por tipo de ativo: do favo mais verde ao mais vermelho. */
export function Mapa() {
  const [endereco, setEndereco] = useSearchParams(), pedido = endereco.get("tipo"), tipo = TIPOS.find(([t]) => t === pedido && t !== "tesouro")?.[0] ?? "acao";
  const prazo = PRAZOS.find(([p]) => p === endereco.get("prazo"))?.[0] ?? "dia", { dados: vindos, erro, refaz, velho } = useCotacoes(tipo), dados = velho ? undefined : vindos;
  // Só entra o que teve pregão no último dia: um papel parado não subiu nem caiu.
  const ultimo = dados?.reduce((d, a) => (a.data > d ? a.data : d), "") ?? "";
  const carteiras = useCarteiras(), minhas = carteiras === "falhou" ? <Painel className="xl:order-last" titulo="O que mais mexeu"><Espera erro="Não deu para abrir suas carteiras. Confira a internet." refaz={abreCarteiras} /></Painel>
    : typeof carteiras === "object" && carteiras?.carteiras.some((k) => !k.simulada && k.movimentacoes.length) ? <Mexeu {...carteiras} /> : undefined;
  const lista = (dados ?? []).filter((a) => a.data === ultimo && a[prazo] !== null).slice(0, QUANTOS).sort((a, b) => b[prazo]! - a[prazo]!), sobem = lista.filter((a) => a[prazo]! > 0).length, caem = lista.filter((a) => a[prazo]! < 0).length;
  return (
    <Pagina titulo="Mapa de calor" area="/mercado" topo={<Fichas className="mt-4" nome="O que mostrar" valor={tipo} opcoes={TIPOS.filter(([t]) => t !== "tesouro")} aoMudar={(t) => setEndereco({ tipo: t, prazo }, { replace: true })} />}>
      {minhas}
      <section className={`painel ${minhas ? "xl:col-span-2" : "xl:col-span-3"}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2>{lista.length ? `${sobem} ${sobem === 1 ? "subiu" : "subiram"} e ${caem} ${caem === 1 ? "caiu" : "caíram"}` : "Do que mais subiu ao que mais caiu"}</h2>
          <Fichas nome="Variação" valor={prazo} opcoes={PRAZOS} aoMudar={(p) => setEndereco({ tipo, prazo: p }, { replace: true })} />
        </div>
        {!dados ? <Espera erro={erro} refaz={refaz} /> : !lista.length ? <p className="py-6 text-suave">Nenhum ativo tem variação calculada para este período.</p> : <>
          <p className="mt-3 mb-4 leading-snug text-suave">{lista.length === 1 ? "O mais negociado" : `Os ${lista.length} mais negociados`} do pregão de {diaBr(ultimo)}.</p>
          <Favos lista={lista} prazo={prazo} />
          <div aria-hidden className="mt-5 flex items-center gap-3 text-[0.9375rem] text-suave"><span>{porcento(-FORTE[prazo], 0)} ou menos</span><span className="regua" /><span>{porcento(FORTE[prazo], 0)} ou mais</span></div>
        </>}
      </section>
    </Pagina>
  );
}

function Favos({ lista, prazo }: { lista: Cotacao[]; prazo: Prazo }) {
  const lugar = useRef<HTMLUListElement>(null), [largura, setLargura] = useState(0);
  useEffect(() => {
    const vigia = new ResizeObserver(([e]) => setLargura(e.contentRect.width));
    vigia.observe(lugar.current!);
    return () => vigia.disconnect();
  }, []);
  const n = Math.max(3, Math.floor(largura / 80)), dupla = 2 * n - 1; // uma fileira cheia e a de baixo, que se encaixa nela com um a menos
  return (
    <ul ref={lugar} className="calor" style={{ "--n": n, "--c": `${largura / n}px` } as CSSProperties}>
      {largura > 0 && lista.map((a, i) => {
        const noPar = i % dupla, baixo = noPar >= n, v = a[prazo]!;
        return (
          <li key={a.codigo} title={a.nome} style={{ gridRow: Math.floor(i / dupla) * 2 + (baixo ? 2 : 1), gridColumn: `${baixo ? (noPar - n) * 2 + 2 : noPar * 2 + 1} / span 2`, "--quanto": Math.min(1, Math.abs(v) / FORTE[prazo]), "--cor": `var(--color-${v < 0 ? "perda" : "ganho"})` } as CSSProperties}>
            <Forma de="favo" /><Link to={doAtivo(a.codigo)}><b>{a.codigo}</b>{porcento(v)}</Link>
          </li>
        );
      })}
    </ul>
  );
}
