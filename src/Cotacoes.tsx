import { SearchField } from "glisse";
import { Lista } from "./campos.tsx";
import { useDeferredValue, useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { diaBr, hoje } from "../motor/carteira.ts";
import { doAtivo } from "./areas.ts";
import { leJson, useBusca } from "./busca.ts";
import { Estrela, favoritos } from "./favoritos.tsx";
import { Espera, Fichas, Pagina } from "./Pagina.tsx";
import { ContaCurta, MostraMais, Muda, POR_VEZ, preco, taxaDe } from "./ui.tsx";

export type Cotacao = { codigo: string; tipo: string; nome: string; valor: number; data: string; volume: number | null; vencimento: string | null; taxa: number | null; dia: number | null; semana: number | null; mes: number | null; ano: number | null };
export const TIPOS = [["acao", "Ações"], ["fii", "FIIs"], ["etf", "ETFs"], ["bdr", "BDRs"], ["cripto", "Cripto"], ["tesouro", "Tesouro"]] as const;
export const PRAZOS = [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"], ["ano", "12 meses"]] as const;
export type Prazo = (typeof PRAZOS)[number][0];
export const useCotacoes = (tipo: string) => useBusca<Cotacao[]>(tipo && `cotacoes ${tipo}`, leJson(`/api/mercado/cotacoes?tipo=${tipo}`));
export const useEstas = (codigos: string[]) => { const lista = [...codigos].sort().join("|"); return useBusca<Cotacao[]>(lista && `estas ${lista}`, leJson(`/api/mercado/cotacoes?codigos=${encodeURIComponent(lista)}`)); };

const ORDENS = [["volume", "Mais negociados"], ["sobe", "Maiores altas"], ["cai", "Maiores baixas"], ["nome", "Ordem alfabética"]] as const;
const simples = (t: string) => t.normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase();

export function Cotacoes() {
  // As escolhas ficam no endereço: quem abre um ativo e volta encontra a lista como deixou.
  const [endereco, setEndereco] = useSearchParams(), tipo = endereco.get("tipo") ?? "acao", meus = favoritos.use();
  const prazo = PRAZOS.find(([p]) => p === endereco.get("prazo"))?.[0] ?? "dia", ordem = ORDENS.find(([o]) => o === endereco.get("ordem"))?.[0] ?? "volume", texto = endereco.get("nome") ?? "", quantos = Number(endereco.get("quantos")) || POR_VEZ;
  const soMeus = tipo === "favoritos", doTipo = useCotacoes(soMeus ? "" : tipo), asMinhas = useEstas(soMeus && Array.isArray(meus) ? meus : []), { dados, erro, refaz, velho } = soMeus ? asMinhas : doTipo;
  const busca = simples(useDeferredValue(texto));
  const lista = useMemo(() => {
    const achados = (dados ?? []).filter((a) => !busca || simples(a.codigo + a.nome).includes(busca)), v = (a: Cotacao, falta: number) => a[prazo] ?? falta;
    if (ordem === "nome") return achados.sort((a, b) => a.codigo.localeCompare(b.codigo));
    return ordem === "volume" ? achados.sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0)) : achados.filter((a) => a[prazo] !== null).sort((a, b) => (ordem === "sobe" ? v(b, 0) - v(a, 0) : v(a, 0) - v(b, 0)));
  }, [dados, busca, ordem, prazo]);
  const muda = (qual: "tipo" | "prazo" | "ordem" | "nome" | "quantos", valor: string) => {
    const novo = new URLSearchParams(endereco);
    if (qual === "tipo" || qual === "nome") novo.delete("quantos");
    if (valor) novo.set(qual, valor); else novo.delete(qual);
    setEndereco(novo, { replace: true });
  };
  return (
    <Pagina titulo="Cotações" area="/mercado" topo={<Fichas className="mt-4" nome="O que mostrar" valor={tipo} opcoes={[...TIPOS, ["favoritos", "Favoritos"]]} aoMudar={(v) => muda("tipo", v)} />}>
      <section className="painel xl:col-span-3">
        <h2 className="sr-only">Lista de ativos</h2>
        <div className="flex flex-wrap items-center gap-3">
          <SearchField size="lg" aria-label="Filtrar pelo nome ou código" placeholder="Nome ou código" value={texto} onValueChange={(v) => muda("nome", v)} className="w-full sm:w-64" />
          <Lista nome="Ordem" valor={ordem} ao={(v) => muda("ordem", v)} itens={ORDENS.map(([value, label]) => ({ value, label }))} className="pilula" />
          <Fichas nome="Variação" valor={prazo} opcoes={PRAZOS} aoMudar={(v) => muda("prazo", v)} className="lg:ml-auto" />
        </div>
        {soMeus && Array.isArray(meus) && !meus.length ? <p className="py-8 leading-snug">Você ainda não tem favoritos. Toque na estrela de um ativo, em qualquer lista, para guardá-lo aqui.</p>
          : soMeus && meus === "falhou" ? <Espera erro="Não deu para abrir seus favoritos. Confira a internet." refaz={favoritos.abre} />
          : !dados ? <Espera erro={erro} refaz={refaz} />
          : !lista.length ? <p className="py-8">{texto ? `Nada encontrado com “${texto}”.` : "Nenhum ativo tem variação calculada para este período."}</p> : (
            <div className={`mt-4 transition-opacity ${velho ? "opacity-50" : ""}`}>
              <table className="cotacoes">
                <thead><tr><th className="w-11"><span className="sr-only">Favorito</span></th><th scope="col">Ativo</th><th scope="col">Preço</th>{PRAZOS.map(([p, nome]) => <th key={p} scope="col" className="muda">{nome}</th>)}<th scope="col" className="giro">Negociado</th></tr></thead>
                <tbody>
                  {lista.slice(0, quantos).map((a) => (
                    <tr key={a.codigo}>
                      <td><Estrela codigo={a.codigo} meus={meus} /></td>
                      <th scope="row"><Link to={doAtivo(a.codigo)} className="block"><span className={a.tipo === "tesouro" ? "block" : "block truncate"}>{a.tipo === "tesouro" ? a.nome.replace("Tesouro ", "") : a.codigo}</span><small className={a.tipo === "tesouro" ? "block" : "line-clamp-2 leading-tight"}>{a.tipo === "tesouro" ? taxaDe(a.nome, a.taxa) : a.nome}</small></Link></th>
                      <td>{preco(a.valor)}{a.dia === null && <small className="block text-suave">em {diaBr(a.data).slice(0, a.data.slice(0, 4) === hoje().slice(0, 4) ? 5 : 10)}</small>}<small className="block lg:hidden"><Muda v={a[prazo]} /></small></td>
                      {PRAZOS.map(([p]) => <td key={p} className="muda"><Muda v={a[p]} /></td>)}
                      <td className="giro">{a.volume ? <ContaCurta valor={a.volume} /> : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <MostraMais vistos={quantos} total={lista.length} ao={(n) => muda("quantos", String(n))} />
              <p className="mt-3 text-[0.9375rem] leading-snug text-suave">Preços de fechamento, sem os dividendos. A variação já desconta desdobramentos e grupamentos. BDR ou ETF que passou por um fica sem ela, e quem não teve negócio no último pregão, sem a do dia.</p>
            </div>
          )}
      </section>
    </Pagina>
  );
}
