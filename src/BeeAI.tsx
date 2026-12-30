import { Button } from "glisse";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type CSSProperties, type FormEvent, type KeyboardEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { hoje } from "../motor/carteira.ts";
import { acumulado12 } from "../motor/evolucao.ts";
import { AREAS } from "./areas.ts";
import { useEvolucao, useHistorico } from "./busca.ts";
import { abreCarteiras, type Carteira, useCarteiras } from "./carteiras.ts";
import { Opcoes } from "./Carteira.tsx";
import { Forma } from "./Colmeia.tsx";
import { useConta } from "./conta.ts";
import { useCotacoes } from "./Cotacoes.tsx";
import { buscaAtivos, citados, daCarteira } from "./fatos.ts";
import { loja } from "./loja.ts";
import { useMinhasNoticias } from "./Noticias.tsx";
import { Espera, Pagina, Painel } from "./Pagina.tsx";
import { usePrivado } from "./preferencias.ts";
import { useScore } from "./Score.tsx";
import { CAMPO, DeQuinze, Erro, Icone } from "./ui.tsx";

export const beeai = loja<{ ligada: boolean; restam: number; conversas: { id: number; titulo: string; em: number }[] }>("/api/beeai");

/** O rosto da agente: a cabeça da abelha da marca com um visor. */
export const Rosto = ({ className = "size-10", pensa }: { className?: string; pensa?: boolean }) => (
  <svg viewBox="0 0 48 48" aria-hidden className={`rosto shrink-0 ${pensa ? "pensa" : ""} ${className}`}>
    <g className="antenas"><g fill="none" stroke="#6e552d" strokeWidth={2.6} strokeLinecap="round"><path d="M18.500 13C17.500 9 15.500 7 12.500 6M29.500 13C30.500 9 32.500 7 35.500 6" /></g>
    <circle cx={12} cy={5.8} r={3} fill="#ffa300" stroke="#6e552d" strokeWidth={1.4} /><circle cx={36} cy={5.8} r={3} fill="#ffa300" stroke="#6e552d" strokeWidth={1.4} /></g>
    <path d="M21.300 11.300a5.400 5.400 0 0 1 5.400 0L38.300 18a5.400 5.400 0 0 1 2.700 4.700V35a5.400 5.400 0 0 1-2.700 4.700l-11.600 6.200a5.400 5.400 0 0 1-5.400 0L9.700 39.700A5.400 5.400 0 0 1 7 35V22.700A5.400 5.400 0 0 1 9.700 18z" fill="#ffa300" />
    <path d="M7 34.500 24 43.500 41 34.500V35a5.400 5.400 0 0 1-2.700 4.700l-11.600 6.200a5.400 5.400 0 0 1-5.400 0L9.700 39.700A5.400 5.400 0 0 1 7 35z" fill="#6e552d" />
    <rect x={11} y={20.500} width={26} height={13.500} rx={6.700} fill="#040b25" />
    <g className="olhos" fill="#ffa300"><rect x={16.800} y={24} width={4} height={6.500} rx={2} /><rect x={27.200} y={24} width={4} height={6.500} rx={2} /></g>
  </svg>
);

/** Enquanto a resposta não vem: o rosto procura, os favinhos se enchem e a frase acompanha a demora. */
export function Pensa({ frases = ["Lendo os números…", "Juntando as peças…", "Escrevendo a resposta…"] }: { frases?: string[] }) {
  const [vez, setVez] = useState(0);
  useEffect(() => { const t = setInterval(() => setVez((v) => Math.min(v + 1, frases.length - 1)), 4000); return () => clearInterval(t); }, [frases.length]);
  return <div className="flex items-center gap-3"><Rosto pensa className="size-12" /><div><p role="status" className="leading-snug">{frases[vez]}</p><span aria-hidden className="favinhos">{[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ "--i": i } as CSSProperties}><Forma de="favo" /></span>)}</span></div></div>;
}

/* ---------- O texto dela ---------- */

const PAGINAS = new Map(AREAS.flatMap((a) => a.grupos.flatMap(([, f]) => f.flatMap(([nome, , , para]): [string, string][] => (para && (/ /.test(nome) || nome === "Comparador") ? [[nome, para]] : [])))));
const NOMES = new RegExp(`(${[...PAGINAS.keys()].join("|")})`);
const DINHEIRO = /(R\$\s?)-?\d[\d.]*(?:,\d+)?(?:\s?(?:mil|milhão|milhões|mi|bilhão|bilhões|bi)(?!\p{L}))?/gu, QUANTIDADE = /(?<![\p{L}\d.,])\d[\d.,]*(?=\s(?:ações|ação|cotas?|unidades?|papéis|a R\$|Bitcoin|Ethereum|\p{Lu}{4}\d{1,2}(?!\p{L})|\p{Lu}{3,5}(?!\p{L})))/gu;
/** No modo privacidade: sem o dinheiro e sem as quantidades, que com a cotação dariam o dinheiro. */
const useEsconde = () => { const privado = usePrivado(); return (t: string) => (privado ? t.replace(DINHEIRO, "$1••••").replace(QUANTIDADE, "••") : t); };
const comLinks = (t: string) => t.split(NOMES).map((p, i) => (PAGINAS.has(p) ? <Link key={i} to={PAGINAS.get(p)!} className="font-semibold underline underline-offset-4">{p}</Link> : p));
/** Só texto, em parágrafos e listas, com o nome das telas virando link. No modo privacidade, sem os valores. */
export function Texto({ children, publico }: { children: string; publico?: boolean }) {
  const esconde = useEsconde(), texto = publico ? children : esconde(children);
  return <>{texto.split(/\n{2,}/).map((bloco, i) => {
    const partes: (string | string[])[] = [];
    for (const l of bloco.split("\n")) if (l.startsWith("- ")) { const antes = partes.at(-1); if (Array.isArray(antes)) antes.push(l.slice(2)); else partes.push([l.slice(2)]); } else if (l) partes.push(l);
    return <div key={i} className="mt-3 first:mt-0">{partes.map((p, j) => (Array.isArray(p) ? <ul key={j} className="mt-1 list-disc pl-5">{p.map((l, k) => <li key={k} className="mt-1">{comLinks(l)}</li>)}</ul> : <p key={j}>{comLinks(p)}</p>))}</div>;
  })}</>;
}

const AVISO = "A BeeAI explica os números que o Beevest calculou. Ela pode errar e não recomenda investimentos.";

/** Uma explicação escrita na hora em que a pessoa pede. Enquanto os números são os mesmos, a que já foi escrita volta sozinha. `extra` é a explicação que só completa outra tela: sem a IA ligada, ela nem aparece. */
export function Explica({ qual, fatos, titulo = "Explicado pela BeeAI", botao = "Explicar com a BeeAI", className = "", extra }: { qual: "dia" | "semana" | "ativo" | "comparar" | "simulador" | "renda" | "riscos" | "filtros" | "noticias"; fatos?: string; titulo?: string; botao?: string; className?: string; extra?: boolean }) {
  const estado = beeai.use(), tem = estado && typeof estado === "object" ? estado : undefined, [veio, setVeio] = useState<{ fatos: string; texto?: string }>(), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(""), agora = useRef(fatos);
  agora.current = fatos;
  const ligada = !!tem?.ligada;
  useEffect(() => {
    setErro("");
    if (!fatos || !ligada || extra) return;
    beeai.grava<{ texto: string | null }>("/explica", "POST", { qual, fatos, guardado: true }).then((r) => { if (agora.current === fatos && r?.texto) setVeio({ fatos, texto: r.texto }); }, () => {});
  }, [fatos, qual, ligada, extra]);
  const texto = veio && veio.fatos === fatos ? veio.texto : undefined;
  if (extra && !ligada && !texto) return null;
  const pede = async () => {
    if (!fatos || ocupado) return;
    setOcupado(true); setErro("");
    try { const r = await beeai.grava<{ texto: string }>("/explica", "POST", { qual, fatos }, "A resposta não chegou. Confira a internet e tente de novo."); setVeio({ fatos, texto: r!.texto }); } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  };
  return (
    <section className={`painel ${className}`}>
      <div className="flex items-center gap-3">{!ocupado && <Rosto />}<h2>{titulo}</h2></div>
      <div aria-live="polite" className="mt-3 max-w-prose leading-snug">
        {ocupado ? <Pensa /> : texto ? <Texto publico={qual === "ativo" || qual === "comparar" || qual === "filtros"}>{texto}</Texto> : estado === "falhou" ? <Espera erro="Não deu para abrir a BeeAI. Confira a internet." refaz={beeai.abre} /> : tem && !ligada ? <p className="text-suave">A BeeAI ainda não foi ligada neste site. Os números desta página funcionam sem ela.</p> : <p className="text-suave">Ela lê os números desta página e conta o que eles dizem, em português simples.</p>}
      </div>
      <Erro>{erro}</Erro>
      {!texto && !ocupado && ligada && <Button size="lg" variant="filled" className="mt-4 self-start text-noite!" disabled={!fatos} onClick={pede}>{botao}</Button>}
      {texto && <p className="mt-auto pt-4 text-[0.9375rem] leading-snug text-suave">{AVISO}</p>}
    </section>
  );
}

/* ---------- A conversa ---------- */

type Fala = { minha: number; texto: string };
type Conversa = { dono: string; id?: number; falas: Fala[]; ocupado: boolean; erro: string; codigos: string[]; rascunho: string; /** Quem espera a resposta: se a pessoa trocou de conversa no meio, ela não entra nesta. */ pedido?: object };
const vazia = (dono = ""): Conversa => ({ dono, falas: [], ocupado: false, erro: "", codigos: [], rascunho: "" });
/** Uma conversa só, a mesma no botão flutuante e na página. */
let atual = vazia();
const ouvintes = new Set<() => void>(), muda = (novo: Partial<Conversa>) => { atual = { ...atual, ...novo }; ouvintes.forEach((f) => f()); };
const useAtual = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => atual);
const nova = () => muda({ ...vazia(atual.dono), id: undefined, pedido: undefined });
/** Uma conversa nova, com a pergunta já começada. */
export const comeca = (rascunho: string) => { nova(); muda({ rascunho }); };
async function abre(id: number) {
  muda({ ...vazia(atual.dono), pedido: undefined, id, ocupado: true });
  const falas = await beeai.pede<Fala[]>(`/conversas/${id}`).catch((e: Error) => e.message);
  if (atual.id !== id) return;
  if (typeof falas === "string") muda({ ocupado: false, erro: falas });
  else if (!falas.length) nova();
  else {
    // De que ativo se falava: "e o P/L dela?" continua a conversa de antes.
    let codigos: string[] = [];
    for (const f of falas.filter((f) => f.minha).slice(-4).reverse()) if (!codigos.length) codigos = await citados(f.texto).catch(() => []);
    if (atual.id === id) muda({ ocupado: false, falas, codigos });
  }
}

/** Os números da carteira, prontos para acompanhar uma pergunta. */
function useDaCarteira() {
  const dados = useCarteiras(), tem = dados && typeof dados === "object" ? dados : undefined, reais: Carteira[] = useMemo(() => tem?.carteiras.filter((k) => !k.simulada) ?? [], [tem]);
  const { historico, pontos, erro } = useEvolucao(reais), juros = useCotacoes("indicadores"), ipca = useHistorico(["IPCA"], Number(hoje().slice(0, 4)) - 2), { lista } = useMinhasNoticias(), { nota } = useScore(reais, tem?.ativos ?? {});
  const comMovs = reais.some((k) => k.movimentacoes.length), pronto = !!tem && (!comMovs || !!historico || !!erro) && (!!juros.dados || !!juros.erro);
  return useMemo(() => (dados === "falhou" ? "falhou" as const : pronto ? { dados: tem!, texto: daCarteira({ dados: tem!, historico, pontos, juros: juros.dados ?? [], inflacao: acumulado12(ipca.dados?.series.IPCA).at(-1)?.[1], nota, noticias: (lista ?? []).filter((n) => n.meus.length) }) } : undefined), [dados, pronto, tem, historico, pontos, juros.dados, ipca.dados, nota, lista]);
}

const IDEIAS = ["Como está a minha carteira?", "Onde estou mais concentrado?", "Quanto recebi de proventos em 12 meses?", "O que é P/VP?"];

export function Conversa({ foca }: { foca?: boolean }) {
  const conta = useConta(), email = conta && typeof conta === "object" ? conta.email : "", estado = beeai.use(), tem = estado && typeof estado === "object" ? estado : undefined, carteira = useDaCarteira(), { pathname } = useLocation();
  const c = useAtual(), esconde = useEsconde(), fim = useRef<HTMLDivElement>(null), campo = useRef<HTMLTextAreaElement>(null), [espera, setEspera] = useState(false);
  useEffect(() => { if (email && atual.dono !== email) muda(atual.dono ? { ...vazia(email), id: undefined, pedido: undefined } : { dono: email }); /* sem dono, o rascunho é de quem acabou de abrir */ }, [email]);
  useEffect(() => { fim.current?.scrollTo({ top: fim.current.scrollHeight }); }, [c.falas, c.ocupado]);
  const envia = async (texto: string) => {
    const pergunta = texto.trim(), daTela = pathname.startsWith("/mercado/ativo/") ? [decodeURIComponent(pathname.slice(15))] : [];
    if (!pergunta || atual.ocupado) return;
    if (typeof carteira !== "object") { if (carteira === "falhou") abreCarteiras(); muda({ rascunho: pergunta, erro: "" }); setEspera(true); return; } // os números ainda estão chegando: a pergunta sai assim que der
    const antes = atual.falas, pedido = {}, esta = atual.id, aindaAqui = () => atual.pedido === pedido;
    muda({ falas: [...antes, { minha: 1, texto: pergunta }], ocupado: true, erro: "", rascunho: "", pedido });
    try {
      const achados = await citados(pergunta), codigos = achados.length ? achados : daTela.length ? daTela : atual.codigos, ativos = await buscaAtivos(codigos);
      const r = (await beeai.grava<{ conversa: number; resposta: string }>("/pergunta", "POST", { conversa: esta, pergunta, fatos: `${carteira.texto.slice(0, 11_000)}${ativos && `\n\nATIVOS CITADOS\n${ativos}`}`.slice(0, 15_900) }, "A resposta não chegou. Confira a internet e veja em Suas conversas se ela já está lá antes de perguntar de novo."))!;
      if (aindaAqui()) muda({ id: r.conversa, falas: [...atual.falas, { minha: 0, texto: r.resposta }], ocupado: false, codigos });
      else if (atual.id === r.conversa && !atual.ocupado) { const { rascunho } = atual; void abre(r.conversa); muda({ rascunho }); } // saiu e voltou antes de a resposta chegar
    } catch (e) {
      if (aindaAqui()) muda({ falas: antes, ocupado: false, erro: (e as Error).message, rascunho: pergunta });
    }
  };
  useEffect(() => {
    if (!espera || !carteira) return;
    setEspera(false);
    if (carteira === "falhou") muda({ erro: "Não deu para abrir suas carteiras. Confira a internet e tente de novo." }); else void envia(atual.rascunho);
  }, [espera, carteira]);
  const manda = (e: FormEvent) => { e.preventDefault(); if (foca) campo.current?.focus(); void envia(c.rascunho); }, tecla = (e: KeyboardEvent) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void envia(c.rascunho); } };
  if (!tem) return <Espera erro={estado === "falhou" ? "Não deu para abrir a BeeAI. Confira a internet." : ""} refaz={beeai.abre} />;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={fim} role="log" aria-label="Conversa" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]">
        {!c.falas.length && !c.ocupado && (
          <div className="grid min-h-full content-center justify-items-center gap-4 py-4 text-center max-md:gap-3 max-md:py-0">
            <Rosto className="size-12 md:size-20" />
            <p className="max-w-sm leading-snug text-balance">{tem.ligada ? "Oi! Eu leio os números da sua carteira e do mercado e explico para você. O que quer saber?" : "A BeeAI ainda não foi ligada neste site. As outras telas funcionam sem ela."}</p>
            {tem.ligada && <ul className="flex w-full flex-wrap justify-center gap-2">{IDEIAS.map((i) => <li key={i} className="max-md:nth-3:hidden"><button type="button" className="ficha" disabled={espera} onClick={() => { if (foca) campo.current?.focus(); void envia(i); }}>{i}</button></li>)}</ul>}
          </div>
        )}
        <ol className="grid gap-4 py-2 empty:hidden">
          {c.falas.map((f, i) => <li key={i} className={f.minha ? "fala minha" : "fala"}><span className="sr-only">{f.minha ? "Você: " : "BeeAI: "}</span>{f.minha ? <p className="whitespace-pre-wrap">{esconde(f.texto)}</p> : <><Rosto className="size-8" /><div className="min-w-0"><Texto>{f.texto}</Texto></div></>}</li>)}
          {c.ocupado && <li className="fala"><Pensa key={c.falas.length} frases={c.falas.length ? undefined : ["Abrindo a conversa…"]} /></li>}
        </ol>
      </div>
      <Erro>{c.erro}</Erro>
      {tem.ligada && <form onSubmit={manda} className="mt-3 flex items-end gap-2">
        <textarea ref={campo} autoFocus={foca} rows={1} maxLength={1000} aria-label="Sua pergunta" placeholder="Pergunte à BeeAI" value={c.rascunho} onChange={(e) => muda({ rascunho: e.target.value })} onKeyDown={tecla} className={`${CAMPO} max-h-32 resize-none py-3 leading-snug field-sizing-content`} />
        <Button type="submit" variant="filled" size="lg" className="size-12! shrink-0 text-noite!" aria-label="Enviar" loading={espera} disabled={c.ocupado || !c.rascunho.trim()} icon={<Icone nome="sobe" />} />
      </form>}
      {tem.ligada && <p className="mt-2 text-sm leading-snug text-suave">{AVISO} {tem.restam <= 10 && `Hoje você ainda pode fazer ${tem.restam === 1 ? "1 pergunta" : `${tem.restam} perguntas`}.`}</p>}
    </div>
  );
}

const QUANDO = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });
export function PaginaDaConversa() {
  const estado = beeai.use(), lista = estado && typeof estado === "object" ? estado.conversas : [], c = useAtual(), esconde = useEsconde(), [busca, setBusca] = useSearchParams(), pedida = Number(busca.get("c")) || undefined;
  useEffect(() => { if (pedida && pedida !== atual.id) void abre(pedida); }, [pedida]);
  const vai = (id?: number) => { if (id) void abre(id); else nova(); if (pedida) setBusca({}, { replace: true }); };
  const exclui = (id: number) => void beeai.grava(`/conversas/${id}`, "DELETE").then(() => { if (atual.id === id) vai(); }, (e: Error) => alert(e.message));
  return (
    <Pagina titulo="Conversa com a BeeAI" area="/beeai">
      <section aria-label="Conversa" className="painel conversa xl:col-span-2"><Conversa /></section>
      <div className="coluna">
        <Painel titulo="Suas conversas" lado={<Button size="lg" icon={<Icone nome="mais" />} onClick={() => vai()}>Nova</Button>}>
          {lista.length ? <DeQuinze itens={lista} className="divide-y divide-linha">{(k) => (
            <li key={k.id} className="flex items-center gap-2 py-1">
              <button type="button" aria-current={k.id === c.id || undefined} onClick={() => vai(k.id)} className="min-h-11 min-w-0 flex-1 text-left leading-snug aria-current:font-bold aria-current:text-destaque"><span className="line-clamp-2">{esconde(k.titulo)}</span><span className="text-[0.9375rem] font-normal text-suave">{QUANDO.format(k.em * 1000)}</span></button>
              <Opcoes nome={`conversa ${esconde(k.titulo)}`} itens={[{ label: "Excluir", icon: <Icone nome="lixeira" />, onSelect: () => exclui(k.id) }]} />
            </li>
          )}</DeQuinze> : <p className="mt-2 leading-snug text-suave">As conversas ficam guardadas aqui.</p>}
        </Painel>
        <Painel titulo="Seus dados"><p className="mt-2 text-[0.9375rem] leading-snug text-suave">Quando você pergunta, os números da sua carteira vão para a IA da Cloudflare responder. Seu nome, seu e-mail e os nomes das carteiras não vão.</p></Painel>
      </div>
    </Pagina>
  );
}

/** O botão no canto da tela, só na janela larga: a mesma conversa, sem sair da página. */
export function Flutuante() {
  const conta = useConta(), { pathname } = useLocation(), [aberto, setAberto] = useState(false), botao = useRef<HTMLButtonElement>(null), c = useAtual();
  const some = !conta || typeof conta !== "object" || pathname.startsWith("/beeai/conversa");
  useEffect(() => { if (some) setAberto(false); }, [some]);
  if (some) return null;
  const fecha = () => { setAberto(false); botao.current?.focus(); };
  return (
    <div className="fixed right-6 bottom-6 z-30 max-lg:hidden" onKeyDown={(e) => { if (e.key === "Escape" && aberto) fecha(); }}>
      <AnimatePresence>
        {aberto && <m.div role="dialog" aria-label="Conversa com a BeeAI" initial={{ opacity: 0, scale: 0.85, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 16, transition: { duration: 0.18 } }} transition={{ type: "spring", stiffness: 320, damping: 30 }} className="flutuante">
          <div className="-mx-5 -mt-5 mb-2 flex items-center gap-2 bg-ambar px-4 py-2 text-noite"><h2 className="flex-1 text-lg!">BeeAI</h2>
            {c.falas.length > 0 && <button type="button" onClick={(e) => { nova(); e.currentTarget.closest("[role=dialog]")?.querySelector("textarea")?.focus(); }} className="min-h-11 px-2 font-semibold underline-offset-4 hover:underline">Nova</button>}
            <Link to={`/beeai/conversa${c.id ? `?c=${c.id}` : ""}`} className="inline-flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline">Ver em tela cheia</Link>
            <button type="button" aria-label="Fechar a conversa" onClick={fecha} className="grid size-11 place-items-center"><Icone nome="fecha" /></button></div>
          <Conversa foca />
        </m.div>}
      </AnimatePresence>
      <button ref={botao} type="button" aria-label={aberto ? "Fechar a BeeAI" : "Perguntar à BeeAI"} title="BeeAI" aria-expanded={aberto} onClick={() => (aberto ? fecha() : setAberto(true))} className="ml-auto grid size-16 place-items-center rounded-full border-2 border-ambar bg-noite shadow-lg transition-transform hover:scale-105"><Rosto className="size-11" /></button>
    </div>
  );
}
