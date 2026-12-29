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
