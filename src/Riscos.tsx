import { Link, Navigate } from "react-router";
import { avalia, hoje, nomeDe } from "../motor/carteira.ts";
import { ehTitulo } from "../motor/rendafixa.ts";
import { type Risco, riscos } from "../motor/riscos.ts";
import { doAtivo } from "./areas.ts";
import { Explica } from "./BeeAI.tsx";
import type { Carteira, Dados } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { Espera, Pagina, Painel } from "./Pagina.tsx";
import { usePrivado } from "./preferencias.ts";
import { semNada, useEscolha } from "./Resultados.tsx";
import { CLASSES } from "./Resumo.tsx";
import { useScore } from "./Score.tsx";
import { DeQuinze, Icone, type NomeDoIcone, preco } from "./ui.tsx";

export const Riscos = () => <ComCarteiras fora={<Navigate to="/beeai" replace />}>{(dados) => <Dentro {...dados} />}</ComCarteiras>;

const NIVEIS: Record<Risco["nivel"], [nome: string, icone: NomeDoIcone, cor: string]> = { alto: ["Forte", "alerta", "bg-noite text-ambar"], atencao: ["Atenção", "alerta", "bg-ambar text-noite"], aviso: ["Aviso", "sino", "border border-linha"] };

function Dentro(dados: Dados) {
  const { escolhidas, seletor } = useEscolha(dados), { nota, pronto, erro, refaz } = useScore(escolhidas, dados.ativos), privado = usePrivado(), titulo = "Radar de riscos", topo = seletor && <div className="mt-4">{seletor}</div>;
  if (!dados.carteiras.some((k) => k.movimentacoes.length)) return semNada(titulo);
  if (!nota) return <Pagina titulo={titulo} area="/beeai" topo={topo}><section className="painel xl:col-span-3">{pronto ? <p>Esta carteira está vazia agora.</p> : <Espera erro={erro} refaz={refaz} />}</section></Pagina>;
  // O mesmo papel em duas carteiras conta uma vez só.
  const itens = [...Map.groupBy(escolhidas.flatMap((k) => avalia(k.movimentacoes, dados.ativos).itens), (i) => i.codigo).values()].map((l) => ({ codigo: l[0].codigo, nome: nomeDe(l[0].ativo), tipo: l[0].ativo.tipo, valor: l.reduce((s, i) => s + i.valor, 0), data: l[0].ativo.data, vencimento: l[0].ativo.vencimento }));
  const titulosDe = (ks: Carteira[]) => ks.flatMap((k) => { const vale = avalia(k.movimentacoes, dados.ativos).itens; return k.titulos.filter((t) => !t.fim).map((t) => ({ codigo: t.codigo, nome: t.nome, tipo: t.tipo, valor: vale.find((i) => i.codigo === t.codigo)?.valor ?? 0, vencimento: t.vencimento })); });
  const titulos = titulosDe(escolhidas), doFgc = escolhidas.some((k) => k.simulada) ? titulos : titulosDe(dados.carteiras.filter((k) => !k.simulada)); // a garantia é por pessoa, não por carteira
  const monta = (reais: (v: number) => string) => riscos(nota, itens, titulos, hoje(), reais, CLASSES, doFgc), { achados, emOrdem } = monta(privado ? () => "R$ ••••" : (v) => preco(Math.round(v * 100) / 100)), abertos = monta((v) => preco(Math.round(v * 100) / 100)).achados;
  const fortes = achados.filter((r) => r.nivel === "alto").length;
  return (
    <Pagina titulo={titulo} area="/beeai" topo={<>
      <p className="mt-1 text-xl leading-snug font-semibold">{!achados.length ? "Nada fora dos limites" : `${achados.length === 1 ? "1 ponto pede" : `${achados.length} pontos pedem`} um olhar${fortes ? `, ${fortes === 1 ? "1 deles forte" : `${fortes} deles fortes`}` : ""}`}</p>{topo}</>}>
      <div className="coluna xl:col-span-2">
      <Painel titulo="O que foi encontrado">
        {achados.length ? <DeQuinze itens={achados} className="mt-2 divide-y divide-linha">{(r, i) => { const [nome, icone, cor] = NIVEIS[r.nivel]; return (
          <li key={i} className="py-4 leading-snug">
            <p className="flex flex-wrap items-center gap-2 text-[0.9375rem]"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${cor}`}><Icone nome={icone} className="size-4" />{nome}</span><span className="text-suave">{r.tema}</span></p>
            <h3 className="mt-2 text-lg font-semibold">{r.codigo ? <Link to={ehTitulo(r.codigo) ? `${doAtivo(r.codigo)}?carteira=${escolhidas.find((k) => k.titulos.some((t) => t.codigo === r.codigo))!.id}` : doAtivo(r.codigo)} className="hover:underline">{r.titulo}</Link> : r.titulo}</h3>
            <p className="mt-0.5 max-w-prose text-suave">{r.texto}</p>
          </li>
        ); }}</DeQuinze> : <p className="mt-2">Nenhum dos pontos conferidos passou do limite.</p>}
      </Painel>
      {emOrdem.length > 0 && <Painel titulo="Dentro dos limites"><ul className="mt-2 grid gap-2 md:grid-cols-2 md:gap-x-6">{emOrdem.map((t) => <li key={t} className="flex gap-2 leading-snug"><Icone nome="certo" className="mt-0.5 size-5 shrink-0 text-destaque" />{t}</li>)}</ul></Painel>}
      </div>
      <Explica qual="riscos" className="xl:self-start" titulo="Em outras palavras" fatos={[`Conferência de riscos da carteira. Limites escolhidos pelo Beevest.`, "Encontrado:", ...(abertos.length ? abertos.map((r) => `- ${NIVEIS[r.nivel][0]}. ${r.tema}: ${r.titulo}. ${r.texto}`) : ["- nada fora dos limites"]), "Dentro dos limites:", ...emOrdem.map((t) => `- ${t}`)].join("\n")} />
      <section className="painel xl:col-span-3"><p className="leading-snug text-suave">Os limites são do Beevest e servem para chamar a atenção. Passar de um deles pode ser uma escolha sua, e ficar dentro de todos não garante que nada vai dar errado.</p></section>
    </Pagina>
  );
}
