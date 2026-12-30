import { Button, Modal } from "glisse";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { type Ativo, avalia, diaBr, hoje, numero } from "../motor/carteira.ts";
import { CampoData, CampoNumero, Lista } from "./campos.tsx";
import { type Carteira, gravaMovimentacao, precoNoDia } from "./carteiras.ts";
import { useCotacoes } from "./Cotacoes.tsx";
import { EscolheAtivo, FormMovimento } from "./Movimento.tsx";
import { FormTitulo } from "./RendaFixa.tsx";
import { CAMPO, Erro, escreve, Icone, preco, useAcao } from "./ui.tsx";

export type Acao = ReturnType<typeof useAcao>;
/** Uma janela com formulário, que não fecha enquanto ele grava. */
export const Janela = ({ titulo, ocupado, fecha, children }: { titulo: string; ocupado: boolean; fecha: () => void; children: ReactNode }) => (
  <Modal open onOpenChange={(abre) => abre || ocupado || fecha()} title={titulo} size="lg" className="janela">{children}</Modal>
);

const QUAIS = [["bolsa", "velas", "Bolsa e cripto"], ["tesouro", "banco", "Tesouro Direto"], ["fixa", "cadeado", "Renda fixa"]] as const;
export type Qual = (typeof QUAIS)[number][0];
const EXPLICA: Partial<Record<Qual, string>> = { tesouro: "Selic, Prefixado, IPCA+: basta dizer quanto você aplicou.", fixa: "CDB, LCI, LCA, debênture: diga a taxa e o vencimento, e o valor de cada dia aparece sozinho." };

/** Tudo o que se investe entra por aqui: primeiro o que é, depois o formulário daquilo. */
export function Registro({ carteiras, ativos, de, comeca = "bolsa", fecha }: { carteiras: Carteira[]; ativos: Record<string, Ativo>; de?: number; comeca?: Qual; fecha: () => void }) {
  const [qual, setQual] = useState<Qual>(comeca), [id, setId] = useState(de ?? carteiras[0].id), acao = useAcao(), carteira = carteiras.find((k) => k.id === id)!;
  return (
    <Janela titulo="Nova movimentação" ocupado={acao.ocupado} fecha={fecha}>
      <div className="grid gap-4">
        <fieldset className="grid grid-cols-3 gap-2">
          <legend className="mb-1 font-semibold">O que você quer registrar?</legend>
          {QUAIS.map(([q, icone, nome]) => (
            <label key={q} className="ficha tijolo"><input type="radio" name="qual" className="sr-only" checked={qual === q} onChange={() => void acao.tenta(async () => setQual(q))} /><Icone nome={icone} className="size-6" />{nome}</label>
          ))}
        </fieldset>
        {EXPLICA[qual] && <p className="text-[0.9375rem] leading-snug text-suave">{EXPLICA[qual]}</p>}
        {carteiras.length > 1 && <div className="grid gap-1 font-semibold"><span>Carteira</span><Lista nome="Carteira" valor={String(id)} ao={(v) => void acao.tenta(async () => setId(Number(v)))} itens={carteiras.map((k) => ({ value: String(k.id), label: k.nome + (k.simulada ? " (virtual)" : "") }))} /></div>}
        {qual === "bolsa" ? <FormMovimento {...{ carteira, ativos, acao, fecha }} inicial={{}} /> : qual === "tesouro" ? <FormTesouro {...{ carteira, ativos, acao, fecha }} /> : <FormTitulo {...{ carteira, acao, fecha }} />}
      </div>
    </Janela>
  );
}

/** No Tesouro, a pessoa sabe quanto aplicou, e não o preço do título: a quantidade sai do preço do dia. */
function FormTesouro({ carteira, ativos, acao: { ocupado, erro, tenta }, fecha }: { carteira: Carteira; ativos: Record<string, Ativo>; acao: Acao; fecha: () => void }) {
  const { dados, erro: semLista } = useCotacoes("tesouro"), [ativo, setAtivo] = useState<Ativo>(), [data, setData] = useState(hoje()), [valor, setValor] = useState(""), [escrita, setEscrita] = useState<string>(), [doDia, setDoDia] = useState<{ valor: number; data: string }>();
  const codigo = ativo?.codigo, v = numero(valor), quantidade = escrita ?? (v && doDia ? escreve(Math.max(0.01, Math.round((v / doDia.valor) * 100) / 100)) : "");
  useEffect(() => {
    setDoDia(undefined);
    if (!codigo || !data) return;
    let vale = true;
    precoNoDia(codigo, data).then((p) => { if (vale) setDoDia(p ?? undefined); }, () => {}); // é só uma ajuda: sem ela, a pessoa escreve a quantidade
    return () => { vale = false; };
  }, [codigo, data]);
  const meus = avalia(carteira.movimentacoes, ativos).itens.map((i) => i.ativo).filter((a) => a.tipo === "tesouro"), lista = [...meus, ...(dados ?? []).filter((a) => !meus.some((m) => m.codigo === a.codigo))];
  const envia = (e: FormEvent) => {
    e.preventDefault();
    void tenta(async () => {
      const q = numero(quantidade);
      if (!codigo) throw new Error("Escolha um título da lista.");
      if (!v) throw new Error("Confira o valor aplicado.");
      if (!q) throw new Error("Confira a quantidade de títulos.");
      await gravaMovimentacao(carteira.id, { tipo: "compra", codigo, data, quantidade: q, valor: v / q, taxas: 0 });
      fecha();
    });
  };
  return (
    <form onSubmit={envia} className="grid grid-cols-2 gap-4">
      <EscolheAtivo nome="Título" dica="Selic, IPCA+, Prefixado…" vazio={dados ? "Nenhum título com esse nome à venda." : semLista || "Abrindo a lista…"} so={lista} ativo={ativo} aoMudar={(a) => { setAtivo(a); setEscrita(undefined); }} />
      <CampoData nome="Data da compra" className="col-span-2" min="1994-07-01" max={hoje()} valor={data} ao={setData} />
      <label className="grid gap-1 font-semibold">Valor aplicado<CampoNumero required dinheiro placeholder="0,00" valor={valor} ao={setValor} className={`${CAMPO} segredo`} /></label>
      <label className="grid gap-1 font-semibold">Quantidade<CampoNumero required placeholder="0,05" valor={quantidade} ao={setEscrita} className={`${CAMPO} segredo`} /></label>
      {doDia && <p className="col-span-2 -mt-2 text-[0.9375rem] leading-snug text-suave">Quantidade aproximada: em {diaBr(doDia.data)}, um título inteiro valia {preco(doDia.valor)}. Se o seu extrato mostrar outra, troque.</p>}
      <div className="col-span-2 grid gap-4"><Erro>{erro}</Erro><Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Salvar</Button></div>
    </form>
  );
}
