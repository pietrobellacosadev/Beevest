import { Button } from "glisse";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { COPOM, semPregao } from "../motor/calendario.ts";
import { avalia, hoje, nomeDe, resume } from "../motor/carteira.ts";
import { recebimentos, soma, somaMeses } from "../motor/evolucao.ts";
import { ehTitulo } from "../motor/rendafixa.ts";
import { doAtivo } from "./areas.ts";
import { leJson, useBusca, useHistorico } from "./busca.ts";
import { abreCarteiras, type Dados, useCarteiras } from "./carteiras.ts";
import { DE_QUE } from "./Dividendos.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { Dinheiro, Icone, MostraMais, type NomeDoIcone, POR_VEZ } from "./ui.tsx";

const TIPOS = [["tudo", "Tudo"], ["meu", "Seus investimentos"], ["economia", "Economia"], ["feriado", "Bolsa fechada"]] as const;
type Evento = { data: string; tipo: "meu" | "economia" | "feriado"; icone: NomeDoIcone; titulo: string; valor?: number; detalhe?: string; para?: string };

/** O que vai acontecer, do que a pessoa tem e da economia. */
function useEventos(anos: number[]) {
  const dados = useCarteiras(), tem = dados && typeof dados === "object" ? dados : undefined, reais = useMemo(() => tem?.carteiras.filter((k) => !k.simulada) ?? [], [tem]);
  const agenda = useBusca("agenda", leJson<{ data: string; titulo: string }[]>("/api/mercado/agenda")), historico = useHistorico(reais.flatMap((k) => k.movimentacoes.flatMap((m) => m.codigo ?? [])), Math.min(Number(hoje().slice(0, 4)), ...anos) - 1);
  const meus = useMemo(() => (tem ? dela({ ...tem, carteiras: reais }, historico.dados?.proventos ?? []) : []), [tem, reais, historico.dados]);
  const eventos: Evento[] = [
    ...meus,
    ...(agenda.dados ?? []).map((a) => ({ data: a.data, tipo: "economia" as const, icone: "grafico" as const, titulo: a.titulo, detalhe: "Divulgação do IBGE, às 9h" })),
    ...COPOM.map((data) => ({ data, tipo: "economia" as const, icone: "banco" as const, titulo: "Copom decide a Selic", detalhe: "O Banco Central anuncia depois das 18h30" })),
    ...anos.flatMap(semPregao).map(([data, titulo]) => ({ data, tipo: "feriado" as const, icone: "calendario" as const, titulo, detalhe: "A bolsa não abre" })),
  ];
  return { eventos, erro: agenda.erro || historico.erro || (dados === "falhou" ? "Não deu para abrir suas carteiras. Confira a internet." : ""), refaz: () => { if (dados === "falhou") abreCarteiras(); if (agenda.erro) agenda.refaz(); if (historico.erro) historico.refaz(); } };
}
function dela({ carteiras, ativos }: Dados, proventos: Parameters<typeof recebimentos>[1]): Evento[] {
  const contas = carteiras.map((k) => k.movimentacoes), dia = hoje(), nome = (c: string) => nomeDe(ativos[c]), tem = new Set(contas.flatMap((m) => resume(m).posicoes.map((p) => p.codigo)));
  return [
    ...recebimentos(contas, proventos, dia).filter((r) => r.pagamento).map((r): Evento => ({ data: r.pagamento!, tipo: "meu", icone: "moedas", titulo: `${DE_QUE[r.tipo] ?? r.tipo} de ${nome(r.codigo)}`, valor: r.total, detalhe: r.recebido ? "Caiu na conta" : "Cai na conta", para: "/carteira/dividendos" })),
    ...proventos.filter((p) => p.com >= dia && tem.has(p.codigo)).map((p): Evento => ({ data: p.com, tipo: "meu", icone: "moedas", titulo: `Data com de ${nome(p.codigo)}`, detalhe: "Quem tiver o papel no fim do dia recebe", para: doAtivo(p.codigo) })),
    ...contas.flatMap((movs) => avalia(movs, ativos).itens).filter((i) => i.ativo.vencimento).map((i): Evento => ({ data: i.ativo.vencimento!, tipo: "meu", icone: "cadeado", titulo: `Vence ${i.ativo.nome}`, valor: ehTitulo(i.codigo) ? i.custo : undefined, detalhe: ehTitulo(i.codigo) ? "Valor aplicado" : "Tesouro Direto", para: doAtivo(i.codigo) })),
  ];
}

const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }), DIA = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
export function Calendario() {
  const [endereco, setEndereco] = useSearchParams(), pedido = endereco.get("mes") ?? "", dia = hoje(), mes = /^20\d\d-(0[1-9]|1[0-2])$/.test(pedido) ? pedido : dia.slice(0, 7);
  const [tipo, setTipo] = useState<(typeof TIPOS)[number][0]>("tudo"), [escolhido, setEscolhido] = useState(""), [quantos, setQuantos] = useState(POR_VEZ);
  const primeiro = `${mes}-01`, comeca = soma(primeiro, -new Date(primeiro).getUTCDay()), depois = somaMeses(primeiro, 1), dias: string[] = [];
  for (let d = comeca; d < depois || new Date(d).getUTCDay(); d = soma(d, 1)) dias.push(d);
  const { eventos, erro, refaz } = useEventos([...new Set([+mes.slice(0, 4), +dias.at(-1)!.slice(0, 4), +dias[0].slice(0, 4)])]);
  const porDia = Map.groupBy(eventos.filter((e) => tipo === "tudo" || e.tipo === tipo), (e) => e.data), vai = (meses: number) => { setEscolhido(""); setQuantos(POR_VEZ); setEndereco({ mes: somaMeses(primeiro, meses).slice(0, 7) }, { replace: true }); };
  const mostra = (escolhido ? [escolhido] : dias.filter((d) => d.startsWith(mes) && (mes !== dia.slice(0, 7) || d >= dia))).flatMap((d) => porDia.get(d) ?? []);
  return (
    <Pagina titulo="Calendário financeiro" area="/planejar" topo={<Fichas className="mt-4" nome="O que mostrar" valor={tipo} opcoes={TIPOS} aoMudar={setTipo} />}>
      <section className="painel xl:col-span-2">
        <div className="flex items-center justify-between gap-2">
          <Button size="lg" aria-label="Mês anterior" icon={<Icone nome="volta" />} onClick={() => vai(-1)} />
          <h2 aria-live="polite" className="text-center">{maiuscula(MES.format(new Date(primeiro)))}</h2>
          <Button size="lg" aria-label="Próximo mês" icon={<Icone nome="volta" className="size-5 rotate-180" />} onClick={() => vai(1)} />
        </div>
        <div aria-hidden className="mt-4 grid grid-cols-7 text-center text-[0.9375rem] font-semibold text-suave">{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <span key={d}>{d}</span>)}</div>
        <ol className="mes">
          {dias.map((d) => {
            const deles = porDia.get(d) ?? [], fora = !d.startsWith(mes);
            return (
              <li key={d}>
                <button type="button" aria-pressed={escolhido === d} aria-current={d === dia ? "date" : undefined} aria-label={`${DIA.format(new Date(d))}, ${deles.length === 1 ? "1 evento" : `${deles.length || "nenhum"} evento${deles.length ? "s" : ""}`}`} className={fora ? "fora" : ""} onClick={() => setEscolhido(escolhido === d ? "" : d)}>
                  <b>{+d.slice(8)}</b>
                  <span className="pontos lg:hidden">{deles.slice(0, 3).map((e, i) => <i key={i} className={e.tipo} />)}</span>
                  <span className="grid w-full gap-1 max-lg:hidden">{deles.slice(0, deles.length > 2 ? 1 : 2).map((e, i) => <small key={i} className={e.tipo}>{e.titulo}</small>)}{deles.length > 2 && <small>e mais {deles.length - 1}</small>}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <ul className="legenda mt-4">{TIPOS.slice(1).map(([t, nome]) => <li key={t}><i aria-hidden className={`ponto ${t}`} />{nome}</li>)}</ul>
        {mes !== dia.slice(0, 7) && <button type="button" className="mt-2 min-h-11 self-start font-semibold text-destaque underline underline-offset-4" onClick={() => { setEscolhido(""); setEndereco({}, { replace: true }); }}>Voltar para hoje</button>}
      </section>
      <Painel titulo={escolhido ? maiuscula(DIA.format(new Date(escolhido))) : mes === dia.slice(0, 7) ? "Daqui até o fim do mês" : "Neste mês"} lado={escolhido && <button type="button" className="min-h-11 font-semibold text-destaque underline underline-offset-4" onClick={() => setEscolhido("")}>Ver o mês</button>}>
        {erro && <Espera erro={erro} refaz={refaz} />}
        {!mostra.length && <p className="mt-2 leading-snug text-suave">Nada marcado {escolhido ? "neste dia" : "neste período"}.</p>}
        <div className="mt-1">
          {[...Map.groupBy(mostra.slice(0, quantos), (e) => e.data)].map(([d, deles]) => (
            <section key={d} className="py-3">
              {!escolhido && <h3 className={`text-[0.9375rem] font-semibold ${d === dia ? "text-destaque" : "text-suave"}`}>{d === dia ? "Hoje" : maiuscula(DIA.format(new Date(d)))}</h3>}
              <ul>
                {deles.map((e, i) => (
                  <li key={i} className="flex items-start gap-3 py-2 leading-snug">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ambar/15 text-destaque"><Icone nome={e.icone} /></span>
                    <div className="min-w-0 flex-1"><p className="flex flex-wrap justify-between gap-x-3 font-semibold"><span>{e.para ? <Link to={e.para}>{e.titulo}</Link> : e.titulo}</span>{e.valor !== undefined && <Dinheiro valor={e.valor} />}</p><p className="text-[0.9375rem] text-suave">{e.detalhe}</p></div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <MostraMais vistos={quantos} total={mostra.length} ao={setQuantos} />
      </Painel>
    </Pagina>
  );
}
