import { Link, useNavigate } from "react-router";
import { resume } from "../motor/carteira.ts";
import { doAtivo } from "./areas.ts";
import { useCarteiras } from "./carteiras.ts";
import { type Cotacao, useCotacoes, useEstas } from "./Cotacoes.tsx";
import { favoritos } from "./favoritos.tsx";
import { EscolheAtivo } from "./Movimento.tsx";
import { Pagina, Painel } from "./Pagina.tsx";
import { Muda, POR_VEZ, preco } from "./ui.tsx";

/** Por onde se chega à página de um ativo: a busca ou um dos que já interessam à pessoa. */
export function Analise() {
  const irPara = useNavigate(), dados = useCarteiras(), meus = favoritos.use();
  const tem = dados && typeof dados === "object" ? [...new Set(dados.carteiras.flatMap((k) => resume(k.movimentacoes).posicoes.map((p) => p.codigo)))] : [], seus = useEstas(tem), estrelas = useEstas(Array.isArray(meus) ? meus : []), giro = useCotacoes("acao");
  return (
    <Pagina titulo="Análise de ativos" area="/mercado" frase="Preço, indicadores, resultado da empresa e proventos de cada investimento.">
      <section className="painel xl:col-span-3"><EscolheAtivo nome="Qual ativo você quer ver?" aoMudar={(a) => a && irPara(doAtivo(a.codigo))} /></section>
      <Lista titulo="Nas suas carteiras" ativos={seus.dados} />
      <Lista titulo="Seus favoritos" ativos={estrelas.dados} />
      <Lista titulo="Ações mais negociadas" ativos={giro.dados} />
    </Pagina>
  );
}

const Lista = ({ titulo, ativos }: { titulo: string; ativos?: Cotacao[] }) => !!ativos?.length && (
  <Painel titulo={titulo}>
    <ul className="mt-2 divide-y divide-linha">
      {ativos.slice(0, POR_VEZ).map((a) => <li key={a.codigo}><Link to={doAtivo(a.codigo)} className="flex min-h-11 items-center justify-between gap-3 py-2 leading-snug"><b className="min-w-0 truncate">{a.tipo === "tesouro" ? a.nome : a.codigo}</b><span className="shrink-0 tabular-nums">{preco(a.valor)} <span className="inline-block min-w-18 text-right"><Muda v={a.dia} /></span></span></Link></li>)}
    </ul>
  </Painel>
);
