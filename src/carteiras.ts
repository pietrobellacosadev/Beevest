import { type Ativo, hoje, type Movimentacao } from "../motor/carteira.ts";
import { pontosDe, type Series } from "../motor/evolucao.ts";
import { codigoDe, curva, movsDe, type Titulo } from "../motor/rendafixa.ts";
import { pede } from "./conta.ts";
import { loja } from "./loja.ts";

/** `serie` é o valor dele em cada dia. */
export type MeuTitulo = Titulo & { codigo: string; serie: Series[string] };
/** `movimentacoes` inclui as aplicações e os resgates dos títulos, com número negativo. */
export type Carteira = { id: number; nome: string; simulada: boolean; movimentacoes: Movimentacao[]; titulos: MeuTitulo[] };
/** `indices` traz o CDI e o IPCA para quem tem títulos. */
export type Dados = { carteiras: Carteira[]; ativos: Record<string, Ativo>; indices: Series };

type Veio = { carteiras: (Omit<Carteira, "titulos"> & { titulos: Titulo[] })[]; ativos: Dados["ativos"]; indices: { codigo: string; ano: number; dias: string }[] };
/** Põe os títulos nas contas da carteira como se fossem ativos: daí em diante, os resultados, o histórico e o replay valem para eles também. */
function monta(veio: Veio): Dados {
  const indices: Series = {}, ativos = { ...veio.ativos };
  for (const { codigo, ano, dias } of veio.indices) (indices[codigo] ??= {})[ano] = JSON.parse(dias);
  const carteiras = veio.carteiras.map((k) => {
    const titulos = k.titulos.map((t) => ({ ...t, codigo: codigoDe(t.id), serie: curva(t, indices, hoje()) }));
    for (const t of titulos) {
      const [data, valor] = pontosDe(t.serie).at(-1)!;
      ativos[t.codigo] = { codigo: t.codigo, tipo: "rendafixa", nome: t.nome, valor, data, vencimento: t.vencimento };
    }
    return { ...k, titulos, movimentacoes: [...k.movimentacoes, ...titulos.flatMap(movsDe)] };
  });
  return { carteiras, ativos, indices };
}

export const { use: useCarteiras, abre: abreCarteiras, grava } = loja<Dados, Veio>("/api/carteiras", monta);
export const criaCarteira = (nome: string, simulada: boolean) => grava<{ id: number }>("", "POST", { nome, simulada });
export const renomeiaCarteira = (id: number, nome: string) => grava(`/${id}`, "PUT", { nome });
export const excluiCarteira = (id: number) => grava(`/${id}`, "DELETE");
export const gravaMovimentacao = (carteira: number, { id, ...m }: Omit<Movimentacao, "id"> & { id?: number }) => grava(`/${carteira}/movimentacoes${id ? `/${id}` : ""}`, id ? "PUT" : "POST", m);
export const gravaVarias = (carteira: number, lista: Omit<Movimentacao, "id">[]) => grava(`/${carteira}/movimentacoes/varias`, "POST", { lista });
export const excluiMovimentacao = (carteira: number, id: number) => grava(`/${carteira}/movimentacoes/${id}`, "DELETE");
export const gravaTitulo = (carteira: number, { id, ...t }: Omit<Titulo, "id"> & { id?: number }) => grava(`/${carteira}/titulos${id ? `/${id}` : ""}`, id ? "PUT" : "POST", t);
export const excluiTitulo = (carteira: number, id: number) => grava(`/${carteira}/titulos/${id}`, "DELETE");

export const buscaAtivos = (texto: string): Promise<Ativo[]> => pede(`/api/mercado/ativos?busca=${encodeURIComponent(texto)}`).then((r) => r.json());
export const precoNoDia = (codigo: string, dia: string): Promise<{ valor: number; data: string } | null> => pede(`/api/mercado/preco?${new URLSearchParams({ codigo, dia })}`).then((r) => r.json());
