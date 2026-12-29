import type { Ativo, Movimentacao } from "../motor/carteira.ts";
import { pede } from "./conta.ts";
import { loja } from "./loja.ts";

export type Carteira = { id: number; nome: string; simulada: boolean; movimentacoes: Movimentacao[] };
export type Dados = { carteiras: Carteira[]; ativos: Record<string, Ativo> };

export const { use: useCarteiras, abre: abreCarteiras, grava } = loja<Dados>("/api/carteiras");
export const criaCarteira = (nome: string, simulada: boolean) => grava<{ id: number }>("", "POST", { nome, simulada });
export const renomeiaCarteira = (id: number, nome: string) => grava(`/${id}`, "PUT", { nome });
export const excluiCarteira = (id: number) => grava(`/${id}`, "DELETE");
export const gravaMovimentacao = (carteira: number, { id, ...m }: Omit<Movimentacao, "id"> & { id?: number }) => grava(`/${carteira}/movimentacoes${id ? `/${id}` : ""}`, id ? "PUT" : "POST", m);
export const excluiMovimentacao = (carteira: number, id: number) => grava(`/${carteira}/movimentacoes/${id}`, "DELETE");

export const buscaAtivos = (texto: string): Promise<Ativo[]> => pede(`/api/mercado/ativos?busca=${encodeURIComponent(texto)}`).then((r) => r.json());
export const precoNoDia = (codigo: string, dia: string): Promise<{ valor: number; data: string } | null> => pede(`/api/mercado/preco?${new URLSearchParams({ codigo, dia })}`).then((r) => r.json());
