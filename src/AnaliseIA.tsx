import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { nomeDe } from "../motor/carteira.ts";
import { doAtivo } from "./areas.ts";
import { Explica } from "./BeeAI.tsx";
import { useEstas } from "./Cotacoes.tsx";
import { buscaAtivos } from "./fatos.ts";
import { EscolheAtivo } from "./Movimento.tsx";
import { Espera, Pagina } from "./Pagina.tsx";
import { useBusca } from "./busca.ts";

/** Escolhe um ativo e a BeeAI conta o que os números dele mostram. */
export function AnaliseIA({ tipo }: { tipo: "acao" | "fii" }) {
  const [busca, setBusca] = useSearchParams(), codigo = busca.get("ativo") ?? "", { dados, erro, refaz, velho } = useEstas(codigo ? [codigo] : []), a = velho ? undefined : dados?.find((x) => x.codigo === codigo);
  const fatos = useBusca(codigo && `fatos ${codigo}`, () => buscaAtivos([codigo])), [vez, setVez] = useState(0);
  useEffect(() => { setVez((v) => v + 1); }, [codigo]);
  const problema = erro || fatos.erro;
  return (
    <Pagina titulo={tipo === "fii" ? "Análise de FIIs" : "Análise de ações"} area="/beeai" frase={tipo === "fii" ? "Escolha um fundo e veja o que o preço, o patrimônio e os rendimentos dele mostram." : "Escolha uma ação e veja o que o preço, os indicadores e o resultado da empresa mostram."}>
      <section className="painel xl:col-span-3"><EscolheAtivo key={vez} nome={tipo === "fii" ? "Qual fundo?" : "Qual ação?"} ativo={a} aoMudar={(novo) => novo && setBusca({ ativo: novo.codigo }, { replace: true })} /></section>
      {codigo && (problema ? <section className="painel xl:col-span-3"><Espera erro={problema} refaz={() => { refaz(); fatos.refaz(); }} /></section>
        : !a || fatos.velho || fatos.dados === undefined ? <section className="painel xl:col-span-3">{dados && !velho && !a ? <p>Este ativo não está na lista do Beevest.</p> : <Espera />}</section> : <>
          <Explica key={codigo} qual="ativo" titulo={nomeDe(a)} fatos={fatos.dados} className="xl:col-span-2" />
          <section className="painel"><h2>Os números</h2><p className="mt-2 leading-snug text-suave">Preço, indicadores, resultado da empresa e proventos estão na página do ativo.</p><Link to={doAtivo(codigo)} className="mt-2 inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">Abrir {nomeDe(a)}</Link></section>
        </>)}
    </Pagina>
  );
}
