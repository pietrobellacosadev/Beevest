import { Button } from "glisse";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { centavos, quantos } from "../motor/carteira.ts";
import { usePrivado } from "./preferencias.ts";

const TRACOS = {
  inicio: "M3 9.500 10 3.500l7 6V17h-4.500v-4.500h-5V17H3z",
  carteira: "M3 6.500h12.500a1.500 1.500 0 0 1 1.500 1.500v7a1.500 1.500 0 0 1-1.500 1.500H4.500A1.500 1.500 0 0 1 3 15zM3 6.500 13 3.500v3M13.500 11.500h.01",
  mercado: "M3 17h14M4 13l4-4 3 2.500L16.500 5M13 5h3.500v3.500",
  planejar: "M4 5h12v12H4zM4 8.500h12M7.500 3v3M12.500 3v3M8 12.500l1.500 1.500 3-3",
  beeai: "M9 5.600a2 2 0 0 1 2 0l4.500 2.600a2 2 0 0 1 1 1.700v4a2 2 0 0 1-1 1.700L11 18a2 2 0 0 1-2 0l-4.500-2.400a2 2 0 0 1-1-1.700v-4a2 2 0 0 1 1-1.700zM7.700 6 6 2.500H4.800M12.300 6 14 2.500h1.200M7.500 9.300h5a2.300 2.300 0 0 1 0 4.600h-5a2.300 2.300 0 0 1 0-4.600zM8 11.300v.6M12 11.300v.6",
  olho: "M2 10s3-5.500 8-5.500S18 10 18 10s-3 5.500-8 5.500S2 10 2 10zM10 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z",
  olhoFechado: "M3 3l14 14M8 4.700a8 8 0 0 1 2-.2c5 0 8 5.500 8 5.500a14 14 0 0 1-2.300 2.900M12.900 14.900a7.400 7.400 0 0 1-2.900.6C5 15.500 2 10 2 10a14 14 0 0 1 3.200-3.700M8.400 8.400a2.300 2.300 0 0 0 3.200 3.200",
  pessoa: "M10 9.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM3.500 17c.5-3 3.200-4.700 6.500-4.700s6 1.700 6.500 4.700",
  mais: "M10 4v12M4 10h12",
  fecha: "M5 5l10 10M15 5 5 15",
  certo: "M4.500 10.500l4 4 7.500-9",
  toca: "M6.500 4v12l9-6z",
  pausa: "M7 4.500v11M13 4.500v11",
  volta: "M12 4.500 6.500 10l5.500 5.500",
  abre: "M5.500 8l4.500 4.500L14.500 8",
  lapis: "M4 16l.8-3.500L13.500 3.800l2.700 2.700-8.700 8.700zM11.800 5.500l2.700 2.700",
  camera: "M3 6.500h3l1.500-2.500h5L14 6.500h3v9.500H3zM10 13.800a2.700 2.700 0 1 0 0-5.400 2.700 2.700 0 0 0 0 5.400z",
  carta: "M3 5h14v10.500H3zM3 5.500l7 5.500 7-5.500",
  sair: "M8 3.500H3.500v13H8M13 6.500l3.500 3.500-3.500 3.500M16 10H7.500",
  lixeira: "M3.500 5.500h13M7.500 5.500V3.500h5v2M5 5.500l.7 11.500h8.600L15 5.500M8.300 8.500v5.500M11.700 8.500v5.500",
  lua: "M16.500 11.800A7 7 0 0 1 8.200 3.500a7 7 0 1 0 8.300 8.300z",
  sol: "M10 13.300a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM10 2v1.500M10 16.500V18M2 10h1.500M16.500 10H18M4.300 4.300l1.100 1.100M14.600 14.600l1.100 1.100M4.300 15.700l1.100-1.100M14.600 5.400l1.100-1.100",
  baixar: "M10 3v9.500M6 9l4 4 4-4M4 16.500h12",
  trocas: "M4 7h12l-3-3M16 13H4l3 3",
  porcento: "M5 15 15 5M6.500 8.200a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400zM13.500 15.200a1.700 1.700 0 1 0 0-3.400 1.700 1.700 0 0 0 0 3.400z",
  moedas: "M3 6c0-1.400 2.200-2.500 5-2.500S13 4.600 13 6 10.800 8.500 8 8.500 3 7.400 3 6zM3 6v4c0 1.300 1.900 2.300 4.400 2.500M3 10v4c0 1.300 1.900 2.300 4.400 2.500M13.500 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z",
  cadeado: "M4.500 9h11v8h-11zM7 9V6.500a3 3 0 0 1 6 0V9M10 12.200v1.800",
  grafico: "M3 3v14h14M6 13l3-4 3 2 4.500-6",
  replay: "M4 10a6 6 0 1 0 2-4.500M6 2.500v3.200h3.200M8.700 7.700v4.600l3.800-2.300z",
  medidor: "M3 14.500a7 7 0 0 1 14 0M10 14.500l3-5M3 14.500h1.500M15.500 14.500H17",
  frasco: "M7.500 3h5M8.500 3v5L4 15.500A1 1 0 0 0 4.900 17h10.200a1 1 0 0 0 .9-1.500L11.500 8V3M6.200 12.500h7.600",
  velas: "M6 3v2M6 12v3M4 5h4v7H4zM14 5v3M14 14v3M12 8h4v6h-4z",
  mapa: "M3 3h14v14H3zM11 3v14M11 8h6M3 11h8",
  banco: "M3 8l7-4.500L17 8zM5 8v6.500M10 8v6.500M15 8v6.500M3 17h14M4 14.500h12",
  lupa: "M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM13 13l4 4M6.800 10l1.600-1.700 1.200 1L11.200 7.500",
  balanca: "M10 3v14M6.500 17h7M4 6h12M4 6l-2 5.500a2.200 2.200 0 0 0 4 0zM16 6l-2 5.500a2.200 2.200 0 0 0 4 0z",
  estrela: "M10 3l2.200 4.500 4.900.7-3.600 3.500.9 4.900-4.400-2.300-4.400 2.300.9-4.900-3.600-3.500 4.900-.7z",
  jornal: "M3 4h11v11.500a1.500 1.500 0 0 0 3 0V7h-3M3 4v11.500A1.500 1.500 0 0 0 4.500 17h11M6 7.500h5M6 10.500h5M6 13.500h3",
  sino: "M5 13.500V9a5 5 0 0 1 10 0v4.500l1.500 1.500h-13zM8.500 17.500h3",
  calculadora: "M5 3h10v14H5zM7.500 6.500h5M7.500 10h.01M10 10h.01M12.500 10h.01M7.500 13.500h.01M10 13.500h.01M12.500 13.500h.01",
  broto: "M10 17v-7M10 10c0-3.500-2.500-5-6-5 0 3.500 2.500 5 6 5zM10 12.500c0-3 2-4.500 6-4.500 0 3-2 4.500-6 4.500",
  calendario: "M3.500 5h13v12h-13zM3.500 8.500h13M7 3v3M13 3v3M7 11.500h.01M10 11.500h.01M13 11.500h.01M7 14.200h.01M10 14.200h.01",
  balao: "M3 4h14v10H9l-3.500 3v-3H3zM7 9h.01M10 9h.01M13 9h.01",
  predio: "M4 17V4h7v13M11 8h5v9M2.500 17h15M6.500 7.500h2M6.500 10.500h2M6.500 13.500h2",
  alvo: "M16.700 8a7 7 0 1 1-4.700-4.700M13 10a3 3 0 1 1-3-3M10 10l6.500-6.500",
  bandeira: "M5 17V3.500h10l-2.200 3.500 2.200 3.500H5",
  alerta: "M10 3.500l7.500 13h-15zM10 8.500v3.500M10 14.300h.01",
  documento: "M5 3h7l3 3v11H5zM12 3v3h3M7.500 10h5M7.500 13h5",
  sobe: "M10 16V4M5 9l5-5 5 5",
  desce: "M10 4v12M5 11l5 5 5-5",
  capelo: "M1.500 8 10 4l8.500 4L10 12zM5 9.800V14c2.500 2 7.500 2 10 0V9.800M18.500 8v5",
};
export type NomeDoIcone = keyof typeof TRACOS;
export const Icone = ({ nome, className = "size-5" }: { nome: NomeDoIcone; className?: string }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}><path d={TRACOS[nome]} /></svg>
);

const reais = (o?: Intl.NumberFormatOptions) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", ...o });
const REAIS = reais(), MIUDO = reais({ maximumFractionDigits: 8 }), CURTO = reais({ notation: "compact", maximumFractionDigits: 1 });
const PORCENTO = [0, 1, 2].map((casas) => new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: casas, maximumFractionDigits: casas, signDisplay: "exceptZero" }));
export const porcento = (v: number, casas = 1) => PORCENTO[casas].format(v);
/** Dinheiro em texto, para os gráficos. No modo privacidade, sem o número. */
export function useReais() {
  const privado = usePrivado();
  return useCallback((valor: number, curto = false) => (privado ? "R$ ••••" : (curto && Math.abs(valor) >= 1e4 ? CURTO : REAIS).format(valor)), [privado]);
}
/** Números públicos grandes, como o volume da bolsa. */
export const ContaCurta = ({ valor }: { valor: number }) => <span className="whitespace-nowrap tabular-nums">{CURTO.format(valor)}</span>;
/** Quanto um preço mudou. O sinal diz o mesmo que a cor. */
export const Muda = ({ v, casas = 2 }: { v: number | null | undefined; casas?: 0 | 1 | 2 }) => (v == null ? <span className="text-suave">–</span> : <span className={`whitespace-nowrap tabular-nums ${Math.abs(v) < 0.5 / 10 ** (casas + 2) ? "" : v > 0 ? "text-ganho" : "text-perda"}`}>{porcento(v, casas)}</span>);
/** A taxa de um título do Tesouro, somada ao que ele acompanha. */
export const taxaDe = (nome: string, taxa: number | null) => taxa === null ? "" : `${/Selic/.test(nome) ? "Selic + " : /IGP/.test(nome) ? "IGP-M + " : /IPCA|Renda|Educa/.test(nome) ? "IPCA + " : ""}${taxa.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}% ao ano`;
export const numero = (v: number, casas = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
/** Uma porcentagem sem o sinal de mais: os juros, e não uma mudança. */
export const taxa = (v: number, casas = 2) => `${numero(v, casas)}%`;
/** Um número do jeito que se digita num campo. */
export const escreve = (n?: number) => (n === undefined ? "" : n.toLocaleString("pt-BR", { maximumFractionDigits: 20 }));
/** O mesmo, para os campos em reais. */
export const emReais = (n?: number) => centavos(escreve(n));
/** Preço de mercado, que é público e aparece até no modo privacidade. Há criptomoeda que custa uma fração de centavo. */
export const preco = (valor: number) => (valor && valor < 0.1 ? MIUDO : REAIS).format(valor);
/** Todo valor em dinheiro passa por aqui: no modo privacidade o número nem chega à página. `cada` é o preço de uma unidade. */
export function Dinheiro({ valor, curto, cada }: { valor: number; curto?: boolean; cada?: boolean }) {
  return usePrivado() ? <span><span aria-hidden>R$ ••••</span><span className="sr-only">valor oculto</span></span> : <span className="tabular-nums">{curto && Math.abs(valor) >= 1e4 ? CURTO.format(valor) : cada ? preco(valor) : REAIS.format(valor)}</span>;
}
/** No modo privacidade a quantidade também some: com ela e a cotação, dá para fazer a conta. */
export const Quantos = ({ n }: { n: number }) => (usePrivado() ? <span><span aria-hidden>••</span><span className="sr-only">quantidade oculta</span></span> : <span className="tabular-nums">{quantos(n)}</span>);
/** O resultado em reais e, com `custo`, em porcentagem do que foi pago. A seta e o sinal dizem o mesmo que a cor. */
export const Resultado = ({ lucro, custo = 0, className = "" }: { lucro: number; custo?: number; className?: string }) => {
  const nada = Math.abs(lucro) < 0.005;
  return (
    <span className={`whitespace-nowrap ${nada ? "" : lucro > 0 ? "text-ganho" : "text-perda"} ${className}`}>
      {!nada && <span aria-hidden>{lucro > 0 ? "▲" : "▼"} </span>}<span className="sr-only">{nada ? "" : lucro > 0 ? "lucro de " : "prejuízo de "}</span><Dinheiro valor={Math.abs(lucro)} />{custo > 0 && ` (${porcento(nada ? 0 : lucro / custo)})`}
    </span>
  );
};
/** O total de cada tela, menor conforme fica comprido: R$ 1.234.567,89 também cabe na flor. */
export const tamanho = (valor: number) => (Math.abs(valor) < 1e4 ? "text-[min(3rem,var(--c)*0.42,12vw)] lg:text-[min(3.75rem,var(--c)*0.42)]" : Math.abs(valor) < 1e6 ? "text-[min(2.5rem,var(--c)*0.31,10vw)] lg:text-[min(3rem,var(--c)*0.33)]" : "text-[min(2rem,var(--c)*0.24,8.6vw)] lg:text-[min(2.25rem,var(--c)*0.25)]");

/** As listas compridas aparecem de 15 em 15. */
export const POR_VEZ = 15;
export function MostraMais({ vistos, total, ao }: { vistos: number; total: number; ao: (n: number) => void }) {
  const conta = useRef<HTMLSpanElement>(null); // no fim da lista o botão some, e o foco passa para a conta
  return total > POR_VEZ && (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      {total > vistos && <Button size="lg" onClick={() => { if (vistos + POR_VEZ >= total) conta.current?.focus(); ao(vistos + POR_VEZ); }}>Mostrar mais</Button>}
      <span ref={conta} role="status" tabIndex={-1} className="text-[0.9375rem] text-suave outline-none">{Math.min(vistos, total)} de {total}</span>
    </div>
  );
}

export const CAMPO = "min-h-12 w-full rounded-2xl border border-linha bg-fundo px-4 font-normal text-tinta placeholder:text-suave focus-visible:outline-3 focus-visible:outline-tinta";
export const Erro = ({ children }: { children?: ReactNode }) => (children ? <p role="alert" className="rounded-2xl border border-perda px-4 py-2 leading-snug">{children}</p> : null);

/** Ao fechar, a janela devolve o foco a quem a abriu. */
export function useDevolveFoco() {
  const [antes] = useState(() => document.activeElement as HTMLElement | null); // num efeito, a janela já teria levado o foco
  useEffect(() => () => antes?.focus(), [antes]);
}
/** Para as janelas: executa uma ação do servidor guardando a espera e o erro e, ao fechar, devolve o foco a quem abriu. */
export function useAcao() {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const privado = usePrivado();
  useDevolveFoco();
  const tenta = async (acao: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(true);
    setErro("");
    try { await acao(); } catch (e) { setErro((e as Error).message); }
    setOcupado(false);
  };
  return { ocupado, erro: privado ? erro.replace(/a carteira tinha .*/, "a carteira não tinha o bastante.") : erro, tenta };
}

/** Uma lista que mostra 15 por vez. */
export function DeQuinze<T>({ itens, className = "", children }: { itens: T[]; className?: string; children: (item: T, i: number) => React.ReactNode }) {
  const [quantos, setQuantos] = useState(POR_VEZ);
  return <><ul className={`mt-2 ${className}`}>{itens.slice(0, quantos).map(children)}</ul><MostraMais vistos={quantos} total={itens.length} ao={setQuantos} /></>;
}
