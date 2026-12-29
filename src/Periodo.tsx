import { Link, Navigate } from "react-router";
import { avalia, diaBr, hoje, nomeDe } from "../motor/carteira.ts";
import { faltaRegistrar, recebimentos, soma } from "../motor/evolucao.ts";
import { noPeriodo } from "../motor/periodo.ts";
import { doAtivo } from "./areas.ts";
import { Explica } from "./BeeAI.tsx";
import { INDICES, useEvolucao } from "./busca.ts";
import type { Dados } from "./carteiras.ts";
import { ComCarteiras } from "./Carteiras.tsx";
import { doPeriodo } from "./fatos.ts";
import { ListaDeNoticias, useMinhasNoticias } from "./Noticias.tsx";
import { Espera, Numero, Numeros, Pagina, Painel } from "./Pagina.tsx";
import { FaltaRegistrar, semNada, useEscolha } from "./Resultados.tsx";
import { ultimoPregao } from "./Resumo.tsx";
import { DeQuinze, Dinheiro, porcento, Resultado, tamanho } from "./ui.tsx";

const TITULO = { dia: "Resumo diário", semana: "Relatório semanal" } as const;
export const Periodo = ({ qual }: { qual: keyof typeof TITULO }) => <ComCarteiras key={qual} fora={<Navigate to="/beeai" replace />}>{(dados) => <Dentro qual={qual} {...dados} />}</ComCarteiras>;

/** O que aconteceu no último pregão ou nos sete dias até ele. Os números valem sem a IA; ela só os conta em texto. */
function Dentro({ qual, ...dados }: { qual: keyof typeof TITULO } & Dados) {
  const { escolhidas, seletor } = useEscolha(dados), { contas, historico, pontos, erro, refaz } = useEvolucao(escolhidas), { lista, erro: semNoticias, refaz: refazNoticias } = useMinhasNoticias(escolhidas), titulo = TITULO[qual];
  if (!dados.carteiras.some((k) => k.movimentacoes.length)) return semNada(titulo);
  const avaliadas = contas.map((c) => avalia(c, dados.ativos)), total = avaliadas.reduce((s, k) => s + k.total, 0), tinha = [...new Set(contas.flat().flatMap((m) => m.codigo ?? []))].map((c) => ({ ativo: dados.ativos[c] })).filter((i) => i.ativo);
  const ultimo = ultimoPregao(avaliadas.flatMap((k) => k.itens)) || ultimoPregao(tinha); // quem vendeu tudo ainda vê o que aconteceu
  if (!historico || !pontos?.length || !ultimo) return <Pagina titulo={titulo} area="/beeai" topo={<div className="mt-4">{seletor}</div>}><section className="painel xl:col-span-3">{pontos && !erro ? <p>Não há investimentos com preço nesta carteira.</p> : <Espera erro={erro} refaz={refaz} />}</section></Pagina>;
  const semana = qual === "semana", r = noPeriodo(contas, historico, pontos, ultimo, semana ? 7 : 1, hoje());
  if (!r) return <Pagina titulo={titulo} area="/beeai" topo={<div className="mt-4">{seletor}</div>}><section className="painel xl:col-span-3"><p>Ainda não houve pregão desde a sua primeira compra. O resultado aparece depois do próximo fechamento da bolsa.</p></section></Pagina>;
  const virao = recebimentos(contas, historico.proventos, hoje()).filter((p) => !p.recebido);
  const noticias = lista?.filter((n) => n.meus.length && n.em > Date.parse(r.de) / 1000), nome = (c: string) => nomeDe(dados.ativos[c]);
  return (
    <Pagina titulo={titulo} area="/beeai" frase={semana ? `De ${diaBr(soma(r.de, 1))} a ${diaBr(r.ate)}` : `Pregão de ${diaBr(r.ate)}`} topo={<>
      <p className={`mt-2 leading-tight font-bold tracking-tight ${tamanho(total)}`}><Dinheiro valor={total} /></p>
      <p className="mt-1"><Resultado className="placa" lucro={r.lucro} /></p>
      <Numeros className="mt-4"><Numero nome="Sua carteira">{porcento(r.rendeu, 2)}</Numero>{r.indices.map((i) => <Numero key={i.codigo} nome={INDICES[i.codigo]}>{porcento(i.muda, 2)}</Numero>)}</Numeros>
      {seletor && <div className="mt-4">{seletor}</div>}
    </>}>
      <FaltaRegistrar escolhidas={escolhidas} historico={historico} />
      <div className="coluna xl:col-span-2">
      <Explica qual={qual} titulo={semana ? "A semana em poucas palavras" : "O dia em poucas palavras"} botao="Escrever o texto" fatos={(lista || semNoticias) && doPeriodo(semana, r, dados, total, virao, noticias, [...new Set(contas.flatMap((c) => faltaRegistrar(c, historico).map((e) => e.codigo)))])} />
      <Painel titulo={semana ? "Proventos da semana" : "Proventos do dia"}>
        {r.recebidos.length ? <DeQuinze itens={r.recebidos} className="divide-y divide-linha">{(p, i) => <li key={i} className="flex justify-between gap-3 py-2 leading-snug"><b>{nome(p.codigo)}</b><Dinheiro valor={p.total} /></li>}</DeQuinze> : <p className="mt-2 text-suave">Nada caiu na conta.</p>}
        {virao.length > 0 && <p className="mt-auto pt-3 leading-snug">Ainda vão cair <b><Dinheiro valor={virao.reduce((s, p) => s + p.total, 0)} /></b> já anunciados. <Link to="/carteira/dividendos" className="font-semibold text-destaque underline underline-offset-4">Ver datas</Link></p>}
      </Painel>
      </div>
      <Painel titulo="O que mais mexeu">
        {r.porPapel.length ? <DeQuinze itens={r.porPapel} className="divide-y divide-linha">{(p) => <li key={p.codigo} className="flex justify-between gap-3 py-2 leading-snug"><Link to={doAtivo(p.codigo)} className="min-w-0 truncate font-semibold">{nome(p.codigo)}</Link><span className="shrink-0"><span className="text-suave">{porcento(p.muda, 2)}</span> <Resultado lucro={p.lucro} /></span></li>}</DeQuinze> : <p className="mt-2 text-suave">Nenhum preço novo.</p>}
        <p className="mt-auto pt-3 text-[0.9375rem] leading-snug text-suave">Só os preços, sem os proventos.{!semana && r.de < soma(r.ate, -1) && r.porPapel.some((p) => dados.ativos[p.codigo]?.tipo === "cripto") && " As criptomoedas contam também os dias sem pregão."}</p>
      </Painel>
      <Painel titulo="Notícias dos seus ativos" className="xl:col-span-3">{!noticias ? <Espera erro={semNoticias} refaz={refazNoticias} /> : noticias.length ? <ListaDeNoticias itens={noticias} /> : <p className="mt-2 text-suave">Nenhuma manchete deste período cita os seus ativos.</p>}</Painel>
    </Pagina>
  );
}
