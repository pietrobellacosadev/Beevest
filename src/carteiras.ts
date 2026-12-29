import { useEffect, useSyncExternalStore } from "react";
import type { Ativo, Movimentacao } from "../motor/carteira.ts";
import { pede, useConta } from "./conta.ts";

export type Carteira = { id: number; nome: string; simulada: boolean; movimentacoes: Movimentacao[] };
export type Dados = { carteiras: Carteira[]; ativos: Record<string, Ativo> };
/** `null` é quem ainda não entrou. */
type Estado = Dados | null | "abrindo" | "falhou";

let estado: Estado = "abrindo", dono = "";
const ouvintes = new Set<() => void>();
const muda = (novo: Estado) => ((estado = novo), ouvintes.forEach((f) => f()));

const busca = async () => {
  const de = dono, dados: Dados = await (await pede("/api/carteiras")).json();
  if (de === dono) muda(dados); // a pessoa pode ter saído e entrado em outra conta enquanto a resposta vinha
};
export function abreCarteiras() {
  if (typeof estado !== "object") muda("abrindo");
  busca().catch(() => { if (typeof estado !== "object") muda("falhou"); });
}

export function useCarteiras(): Estado {
  const conta = useConta(), email = conta && typeof conta === "object" ? conta.email : "";
  const guardado = useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => estado);
  useEffect(() => {
    if (!email) return;
    if (dono !== email) { dono = email; estado = "abrindo"; }
    abreCarteiras();
  }, [email]);
  if (conta === null || typeof conta === "string") return conta;
  return dono === email ? guardado : "abrindo";
}

/** Grava e só termina com a tela já atualizada. Se só a releitura falhar, a mudança está salva: não pode parecer que deu errado. */
const grava = async <T>(caminho: string, method: string, corpo?: object): Promise<T | undefined> => {
  const r = await pede(`/api/carteiras${caminho}`, method, corpo).catch(async (e: Error) => {
    if (e.cause !== "rede") throw e;
    await busca().catch(() => {}); // a mudança pode ter sido salva, e só a resposta se perdido: repetir gravaria duas vezes
    throw new Error("A resposta não chegou. Antes de tentar de novo, feche e veja se a mudança já aparece na carteira.");
  }), dados = r.status === 200 ? await r.json() : undefined;
  await busca().catch(() => muda("falhou"));
  return dados;
};
export const criaCarteira = (nome: string, simulada: boolean) => grava<{ id: number }>("", "POST", { nome, simulada });
export const renomeiaCarteira = (id: number, nome: string) => grava(`/${id}`, "PUT", { nome });
export const excluiCarteira = (id: number) => grava(`/${id}`, "DELETE");
export const gravaMovimentacao = (carteira: number, { id, ...m }: Omit<Movimentacao, "id"> & { id?: number }) => grava(`/${carteira}/movimentacoes${id ? `/${id}` : ""}`, id ? "PUT" : "POST", m);
export const excluiMovimentacao = (carteira: number, id: number) => grava(`/${carteira}/movimentacoes/${id}`, "DELETE");

export const buscaAtivos = (texto: string): Promise<Ativo[]> => pede(`/api/mercado/ativos?busca=${encodeURIComponent(texto)}`).then((r) => r.json());
export const precoNoDia = (codigo: string, dia: string): Promise<{ valor: number; data: string } | null> => pede(`/api/mercado/preco?${new URLSearchParams({ codigo, dia })}`).then((r) => r.json());
