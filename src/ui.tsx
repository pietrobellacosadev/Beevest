import { usePrivado } from "./preferencias.ts";

const TRACOS = {
  inicio: "M3 9.500 10 3.500l7 6V17h-4.500v-4.500h-5V17H3z",
  carteira: "M3 6.500h12.500a1.500 1.500 0 0 1 1.500 1.500v7a1.500 1.500 0 0 1-1.500 1.500H4.500A1.500 1.500 0 0 1 3 15zM3 6.500 13 3.500v3M13.500 11.500h.01",
  mercado: "M3 17h14M4 13l4-4 3 2.500L16.500 5M13 5h3.500v3.500",
  planejar: "M4 5h12v12H4zM4 8.500h12M7.500 3v3M12.500 3v3M8 12.500l1.500 1.500 3-3",
  beeai: "M10 2.500l6.500 3.750v7.500L10 17.500l-6.500-3.750v-7.500zM7.500 9v1.500M12.500 9v1.500M8 13c1.200.8 2.800.8 4 0",
  olho: "M2 10s3-5.500 8-5.500S18 10 18 10s-3 5.500-8 5.500S2 10 2 10zM10 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z",
  olhoFechado: "M3 3l14 14M8 4.700a8 8 0 0 1 2-.2c5 0 8 5.500 8 5.500a14 14 0 0 1-2.300 2.900M12.900 14.900a7.400 7.400 0 0 1-2.900.6C5 15.500 2 10 2 10a14 14 0 0 1 3.200-3.700M8.400 8.400a2.300 2.300 0 0 0 3.200 3.200",
  opcoes: "M3 6h8M15 6h2M3 14h2M9 14h8M13 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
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
  alerta: "M10 3.500l7.500 13h-15zM10 8.500v3.500M10 14.300h.01",
  documento: "M5 3h7l3 3v11H5zM12 3v3h3M7.500 10h5M7.500 13h5",
  capelo: "M1.500 8 10 4l8.500 4L10 12zM5 9.800V14c2.500 2 7.500 2 10 0V9.800M18.500 8v5",
};
export type NomeDoIcone = keyof typeof TRACOS;
export const Icone = ({ nome, className = "size-5" }: { nome: NomeDoIcone; className?: string }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}><path d={TRACOS[nome]} /></svg>
);

const REAIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/** Todo valor em dinheiro passa por aqui: no modo privacidade o número nem chega à página. */
export function Dinheiro({ valor }: { valor: number }) {
  return usePrivado() ? <span><span aria-hidden>R$ ••••</span><span className="sr-only">valor oculto</span></span> : <span className="tabular-nums">{REAIS.format(valor)}</span>;
}
