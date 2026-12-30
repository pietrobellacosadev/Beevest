import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { numero as leNumero } from "../motor/carteira.ts";
import { type Campo, CAMPOS, type Filtros, type Lista, passa } from "../motor/radar.ts";
import { doAtivo } from "./areas.ts";
import { INDICADORES } from "./Ativo.tsx";
import { Explica } from "./BeeAI.tsx";
import { leJson, useBusca } from "./busca.ts";
import { CampoNumero } from "./campos.tsx";
import { type Cotacao, useCotacoes } from "./Cotacoes.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { CAMPO, ContaCurta, DeQuinze, numero, porcento, preco, taxa } from "./ui.tsx";

/** O que cada filtro limita: `ate` é o máximo e `de`, o mínimo. Fora os múltiplos, a pessoa escreve em %. */
const LIMITES: { campo: Campo | "giro"; lado: "ate" | "de"; exemplo: string; so?: "acao" }[] = [
  { campo: "pl", lado: "ate", exemplo: "10", so: "acao" }, { campo: "pvp", lado: "ate", exemplo: "1" }, { campo: "dy", lado: "de", exemplo: "6" }, { campo: "roe", lado: "de", exemplo: "15", so: "acao" },
  { campo: "margem", lado: "de", exemplo: "10", so: "acao" }, { campo: "cresceReceita", lado: "de", exemplo: "5", so: "acao" }, { campo: "cresceLucro", lado: "de", exemplo: "10", so: "acao" }, { campo: "giro", lado: "de", exemplo: "1" },
];
const NOME = (c: Campo | "giro") => (c === "giro" ? "Negocia por dia" : c === "cresceReceita" ? "Receita cresceu em um ano" : c === "cresceLucro" ? "Lucro cresceu em um ano" : INDICADORES.find(([chave]) => chave === c)![1]);
const unidade = (c: Campo | "giro") => (c === "giro" ? "R$ milhões" : /^p/.test(c) ? "" : "%"), escreve = (c: Campo, v: number) => (/^p/.test(c) ? numero(v) : /^cresce/.test(c) ? porcento(v) : taxa(v * 100));
const le = (t: string | null) => leNumero((t ?? "").trim().replace(/%$/, ""));

/** Os papéis que passam nos limites que a pessoa escolheu. Os filtros ficam no endereço: dá para guardar ou mandar para alguém. */
export function Oportunidades() {
  const [busca, setBusca] = useSearchParams(), tipo = busca.get("tipo") === "fii" ? "fii" : "acao", cotacoes = useCotacoes(tipo), radar = useBusca<Lista>(`radar ${tipo}`, leJson(`/api/mercado/radar?tipo=${tipo}`));
  const campos = LIMITES.filter((l) => !l.so || l.so === tipo), usados = campos.flatMap((l) => { const v = le(busca.get(l.campo)); return v === undefined ? [] : [{ ...l, v }]; }), chave = `${tipo} ${usados.map((u) => `${u.campo}${u.v}`)}`;
  const pronto = cotacoes.dados && !cotacoes.velho && radar.dados && !radar.velho;
  const { lista, falta } = useMemo(() => {
    if (!pronto) return { lista: [], falta: 0 };
    const filtros: Filtros = {}, giro = usados.find((u) => u.campo === "giro")?.v ?? 0;
    for (const u of usados) if (u.campo !== "giro") filtros[u.campo] = { [u.lado === "ate" ? "max" : "min"]: /^p/.test(u.campo) ? u.v : u.v / 100 };
    const vistos = cotacoes.dados!.filter((a) => (a.volume ?? 0) >= giro * 1e6).map((a) => ({ a, valores: radar.dados![a.codigo] ?? [], da: passa(radar.dados![a.codigo] ?? [], filtros) }));
    return { lista: vistos.filter((x) => x.da === "sim").sort((x, y) => (y.a.volume ?? 0) - (x.a.volume ?? 0)), falta: vistos.filter((x) => x.da === "falta").length };
  }, [pronto, cotacoes.dados, radar.dados, chave]);
  const muda = (nome: string, v: string) => { const novo = new URLSearchParams(busca); if (v) novo.set(nome, v); else novo.delete(nome); setBusca(novo, { replace: true }); };
  const mostra = CAMPOS.filter((c) => campos.some((l) => l.campo === c)), quais = tipo === "fii" ? "FIIs" : "ações", regras = usados.map((u) => `${NOME(u.campo)} ${u.lado === "ate" ? "até" : "a partir de"} ${unidade(u.campo) === "%" ? taxa(u.v) : u.campo === "giro" ? preco(u.v * 1e6) : numero(u.v)}`);
  const linha = ({ a, valores }: { a: Cotacao; valores: (number | null)[] }) => mostra.flatMap((c) => { const v = valores[CAMPOS.indexOf(c)]; return v == null ? [] : [[c, escreve(c, v)] as const]; });
  return (
    <Pagina titulo="Radar de oportunidades" area="/beeai" frase="Você escolhe os limites, e o radar mostra quem passa neles. Passar no filtro não quer dizer que o investimento é bom." topo={<Fichas className="mt-4" nome="O que procurar" valor={tipo} opcoes={[["acao", "Ações"], ["fii", "FIIs"]]} aoMudar={(v) => setBusca({ tipo: v }, { replace: true })} />}>
      <Painel titulo="Seus filtros" className="xl:self-start" lado={usados.length > 0 && <button type="button" onClick={() => setBusca({ tipo }, { replace: true })} className="min-h-11 font-semibold underline underline-offset-4">Limpar</button>}>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-1">
          {campos.map(({ campo, lado, exemplo }) => (
            <label key={campo} className="grid content-between gap-1 font-semibold"><span>{NOME(campo)} <span className="inline-block font-normal text-suave">{lado === "ate" ? "até" : "a partir de"}{unidade(campo) && `, em ${unidade(campo)}`}</span></span>
              <CampoNumero placeholder={`Ex.: ${exemplo}`} valor={busca.get(campo) ?? ""} ao={(t) => muda(campo, t)} aria-invalid={!!busca.get(campo)?.trim() && le(busca.get(campo)) === undefined || undefined} className={CAMPO} /></label>
          ))}
        </div>
      </Painel>
      <div className="coluna xl:col-span-2">
        <Painel titulo={usados.length ? "Quem passa" : `Todas as opções`} lado={pronto && <span role="status" className="text-suave">{lista.length === 1 ? `1 ${tipo === "fii" ? "FII" : "ação"}` : `${lista.length} ${quais}`}</span>}>
          {!pronto ? <Espera erro={cotacoes.erro || radar.erro} refaz={() => { cotacoes.refaz(); radar.refaz(); }} /> : <>
            {usados.length === 0 && <p className="mt-1 leading-snug text-suave">Preencha um filtro para a lista diminuir. A ordem é da mais negociada para a menos.</p>}
            {lista.length ? <DeQuinze key={chave} itens={lista} className="mt-2 divide-y divide-linha">{(x) => (
              <li key={x.a.codigo} className="py-3">
                <div className="flex justify-between gap-3 leading-snug"><Link to={doAtivo(x.a.codigo)} className="min-w-0"><b className="text-lg">{x.a.codigo}</b> <span className="block line-clamp-2 text-[0.9375rem] text-suave">{x.a.nome}</span></Link><span className="shrink-0 text-right"><b className="tabular-nums">{preco(x.a.valor)}</b>{!!x.a.volume && <small className="block text-suave">gira <ContaCurta valor={x.a.volume} /></small>}</span></div>
                <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-0.5 text-[0.9375rem]">{linha(x).map(([c, v]) => <div key={c} className="flex gap-1.5"><dt className="text-suave">{NOME(c)}</dt><dd className={`tabular-nums ${usados.some((u) => u.campo === c) ? "font-bold" : ""}`}>{v}</dd></div>)}</dl>
              </li>
            )}</DeQuinze> : <p className="py-6 leading-snug">Ninguém passa em todos estes filtros. Afrouxe um deles.</p>}
            <p className="mt-3 text-[0.9375rem] leading-snug text-suave">{falta > 0 && `${falta === 1 ? "1 ficou" : `${falta} ficaram`} de fora por falta de algum destes dados. `}Quem teve prejuízo ou tem patrimônio negativo não passa em “até” de P/L e P/VP.</p>
          </>}
        </Painel>
        {usados.length > 0 && <Explica extra qual="filtros" titulo="O que estes filtros procuram" fatos={pronto && lista.length ? [`Procura entre ${quais} da B3. Filtros: ${regras.join("; ")}.`, `Passam ${lista.length} de ${cotacoes.dados!.length}.`, "Os mais negociados entre os que passam:", ...lista.slice(0, 10).map((x) => `- ${x.a.codigo}, ${x.a.nome}: preço ${preco(x.a.valor)}, ${linha(x).map(([c, v]) => `${NOME(c)} ${v}`).join(", ")}`)].join("\n") : undefined} />}
      </div>
    </Pagina>
  );
}
