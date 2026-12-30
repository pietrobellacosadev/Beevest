import { Button, Combobox } from "glisse";
import { type FormEvent, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { type Ativo, diaBr, hoje, type Movimentacao, numero, resume, semAtivo, type Tipo } from "../motor/carteira.ts";
import { ehTitulo } from "../motor/rendafixa.ts";
import { buscaAtivos, type Carteira, gravaMovimentacao, precoNoDia } from "./carteiras.ts";
import { CAMPO, Dinheiro, emReais, Erro, escreve, preco, Quantos, useAcao } from "./ui.tsx";
import { CampoData, CampoNumero } from "./campos.tsx";
import { type Acao, Janela } from "./Registro.tsx";

export const NOMES: Record<Tipo, string> = { compra: "Compra", venda: "Venda", aporte: "Aporte", resgate: "Resgate", desdobramento: "Desdobramento" };
const EXPLICA: Partial<Record<Tipo, string>> = {
  aporte: "Dinheiro que entrou na carteira e ainda não virou investimento.",
  resgate: "Dinheiro que saiu da carteira para a sua conta.",
  desdobramento: "Quando a empresa troca cada ação por várias, ou junta várias em uma. O que você pagou não muda.",
};
const rotulo = (a: Ativo) => (a.tipo === "tesouro" ? a.nome : `${a.codigo} · ${a.nome}`);

type Partes = { carteira: Carteira; ativos: Record<string, Ativo>; inicial: Partial<Movimentacao>; fecha: () => void };
/** Uma movimentação já começada ou, se `inicial` tem número, a correção dela. A que começa do zero abre em Registro.tsx. */
export function Movimento(partes: Partes) {
  const acao = useAcao();
  return <Janela titulo={partes.inicial.id ? "Corrigir movimentação" : "Nova movimentação"} ocupado={acao.ocupado} fecha={partes.fecha}><FormMovimento {...partes} acao={acao} /></Janela>;
}

export function FormMovimento({ carteira, ativos, inicial, acao: { ocupado, erro, tenta }, fecha }: Partes & { acao: Acao }) {
  const [tipo, setTipo] = useState<Tipo>(inicial.tipo ?? "compra");
  const [ativo, setAtivo] = useState<Ativo | undefined>(inicial.codigo ? ativos[inicial.codigo] : undefined);
  const [data, setData] = useState(inicial.data ?? hoje());
  const [quantidade, setQuantidade] = useState(inicial.tipo && semAtivo(inicial.tipo) ? "" : escreve(inicial.quantidade)); // no aporte, o banco guarda 1
  const [valor, setValor] = useState((inicial.tipo === "desdobramento" ? escreve : emReais)(inicial.valor));
  const [taxas, setTaxas] = useState(inicial.taxas ? emReais(inicial.taxas) : "");
  const [fechamento, setFechamento] = useState<{ valor: number; data: string } | null>(null);
  const digitou = useRef(!!inicial.id); // o preço que a pessoa escreveu vale mais que o do dia
  const dinheiro = semAtivo(tipo), desdobra = tipo === "desdobramento", codigo = ativo?.codigo;

  useEffect(() => {
    setFechamento(null);
    if (dinheiro || desdobra || !codigo || !data) return;
    if (!digitou.current) setValor(""); // o preço de outro ativo ou de outro dia não pode ficar aqui se a consulta falhar
    let vale = true;
    precoNoDia(codigo, data).then((p) => {
      if (!vale) return;
      setFechamento(p);
      if (!digitou.current) setValor(p ? emReais(p.valor) : "");
    }, () => {}); // é só uma ajuda: sem ela, a pessoa escreve o preço
    return () => { vale = false; };
  }, [codigo, data, dinheiro, desdobra]);

  const troca = (novo: Tipo) => {
    // Preço, valor e "de cada" são o mesmo campo: o número de um não serve para o outro.
    if (semAtivo(novo) !== dinheiro || (novo === "desdobramento") !== desdobra) {
      const volta = !!inicial.id && novo === inicial.tipo; // de volta ao tipo que está sendo corrigido, voltam os números dele
      setValor(volta ? (novo === "desdobramento" ? escreve : emReais)(inicial.valor) : "");
      if (desdobra || novo === "desdobramento") setQuantidade(volta ? escreve(inicial.quantidade) : "");
      digitou.current = volta;
    }
    setTipo(novo);
  };

  // Quanto havia do ativo naquele dia, sem contar a própria movimentação que está sendo corrigida. O desdobramento vale antes das compras do dia.
  const tinha = useMemo(() => resume(carteira.movimentacoes.filter((m) => m.id !== inicial.id && (m.data < data || (m.data === data && (!desdobra || m.tipo === "desdobramento"))))), [carteira, data, desdobra, inicial.id]);
  const havia = tinha.posicoes.find((p) => p.codigo === codigo)?.quantidade ?? 0;
  const dela = [...new Set(carteira.movimentacoes.flatMap((m) => (m.codigo && !ehTitulo(m.codigo) ? [m.codigo] : [])))].map((c) => ativos[c]);
  const q = numero(quantidade), v = numero(valor), t = taxas.trim() ? numero(taxas) : 0;
  const total = q !== undefined && v !== undefined && t !== undefined ? q * v + (tipo === "venda" ? -t : t) : undefined;

  const envia = (e: FormEvent) => {
    e.preventDefault();
    void tenta(async () => {
      if (!dinheiro && !ativo) throw new Error("Escolha um ativo da lista.");
      if (!dinheiro && !q) throw new Error("Confira a quantidade.");
      if (v === undefined) throw new Error(desdobra ? "Confira a quantidade de antes." : dinheiro ? "Confira o valor." : "Confira o preço.");
      if (t === undefined) throw new Error("Confira as taxas.");
      await gravaMovimentacao(carteira.id, { id: inicial.id, tipo, data, codigo: dinheiro ? null : ativo!.codigo, quantidade: dinheiro ? 1 : q!, valor: v, taxas: dinheiro || desdobra ? 0 : t });
      fecha();
    });
  };
  const campo = { required: true, className: `${CAMPO} segredo` } as const;
  return (
      <form onSubmit={envia} className="grid grid-cols-2 gap-4">
        <fieldset className="col-span-2 flex flex-wrap gap-2">
          <legend className="sr-only">Tipo</legend>
          {(Object.keys(NOMES) as Tipo[]).map((k) => (
            <label key={k} className="ficha"><input type="radio" name="tipo" className="sr-only" checked={tipo === k} onChange={() => troca(k)} />{NOMES[k]}</label>
          ))}
        </fieldset>
        {EXPLICA[tipo] && <p className="col-span-2 text-[0.9375rem] leading-snug text-suave">{EXPLICA[tipo]}</p>}
        {!dinheiro && <EscolheAtivo key={tipo === "compra" ? "todos" : "dela"} so={tipo === "compra" ? undefined : dela} ativo={ativo} aoMudar={setAtivo} />}
        <CampoData nome="Data" className="col-span-2" min="1994-07-01" max={hoje()} valor={data} ao={setData} />
        {desdobra ? <>
          <label className="grid gap-1 font-semibold">De cada<CampoNumero {...campo} placeholder="1" valor={valor} ao={setValor} /></label>
          <label className="grid gap-1 font-semibold">Passou a ter<CampoNumero {...campo} placeholder="2" valor={quantidade} ao={setQuantidade} /></label>
          {!!havia && !!q && !!v && <p className="col-span-2 leading-snug">Os seus <Quantos n={havia} /> viram <Quantos n={(havia * q) / v} />.</p>}
        </> : <>
          {!dinheiro && <label className="grid gap-1 font-semibold">Quantidade<CampoNumero {...campo} placeholder="100" valor={quantidade} ao={setQuantidade} /></label>}
          <label className={`grid gap-1 font-semibold ${dinheiro ? "col-span-2" : ""}`}>{dinheiro ? "Valor" : "Preço de cada"}<CampoNumero {...campo} dinheiro placeholder="0,00" valor={valor} ao={(t) => { setValor(t); digitou.current = true; }} /></label>
          {tipo === "venda" && codigo && <p className="col-span-2 -mt-2 flex flex-wrap items-center gap-x-3 leading-snug text-suave">Neste dia você tinha <Quantos n={havia} />.{havia > 0 && <button type="button" className="min-h-11 font-semibold text-tinta underline underline-offset-4" onClick={() => setQuantidade(escreve(havia))}>Vender tudo</button>}</p>}
          {!dinheiro && fechamento && <p className="col-span-2 -mt-2 text-[0.9375rem] leading-snug text-suave">Fechamento de {diaBr(fechamento.data)}: {preco(fechamento.valor)}{ativo?.tipo === "cripto" || ativo?.tipo === "tesouro" ? "" : ". Troque pelo que você pagou ou recebeu"}.</p>}
          {!dinheiro && <label className="col-span-2 grid gap-1 font-semibold"><span>Taxas <span className="font-normal text-suave">(se houver)</span></span><CampoNumero {...campo} required={false} dinheiro placeholder="0,00" valor={taxas} ao={setTaxas} /></label>}
          {!dinheiro && total !== undefined && q! > 0 && <p className="col-span-2 flex justify-between font-semibold"><span>{tipo === "venda" ? "Você recebe" : "Você paga"}</span><Dinheiro valor={total} /></p>}
        </>}
        <div className="col-span-2 grid gap-4"><Erro>{erro}</Erro><Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Salvar</Button></div>
      </form>
  );
}

/** Procura em todos os ativos ou, com `so`, escolhe entre os que a carteira já teve. */
export function EscolheAtivo({ nome = "Ativo", so, dica = "Escolha um da carteira", vazio: semNada = "Esta carteira ainda não tem ativos.", ativo, aoMudar }: { nome?: string; so?: Ativo[]; /** O que o campo e a lista vazia dizem, com `so`. */ dica?: string; vazio?: string; ativo?: Ativo; aoMudar: (ativo?: Ativo) => void }) {
  const [texto, setTexto] = useState(ativo ? rotulo(ativo) : "");
  const [achados, setAchados] = useState<Ativo[]>([]);
  const [de, setDe] = useState(""); // para qual texto a lista veio
  const [vazio, setVazio] = useState("Escreva o código ou o nome.");
  const procura = !so && texto.trim() && texto !== (ativo && rotulo(ativo)) ? texto : "";
  useEffect(() => {
    if (!procura) return;
    let vale = true;
    const espera = setTimeout(() => {
      buscaAtivos(procura).then((lista) => { if (vale) { setAchados(lista); setDe(procura); setVazio("Nada encontrado. A B3 abrevia os nomes: tente o código, como BBAS3."); } }, (e: Error) => { if (vale) { setAchados([]); setDe(procura); setVazio(e.message); } });
    }, 200);
    return () => { vale = false; clearTimeout(espera); };
  }, [procura]);
  const lista = so ?? (procura ? achados : []), itens = ativo && !procura && !lista.some((a) => a.codigo === ativo.codigo) ? [...lista, ativo] : lista;
  const andou = useRef(false); // com as setas, desde a última letra
  /** O Glisse marca a opção na hora em que a tecla é apertada, com a lista da busca anterior: sem isto, Enter escolheria outro ativo. */
  const aoTeclar = (e: KeyboardEvent<HTMLInputElement>) => {
    const campo = e.currentTarget, pronta = de === procura;
    if (e.key.startsWith("Arrow")) andou.current = pronta;
    if (e.key !== "Enter" || !procura || (pronta && andou.current && campo.getAttribute("aria-activedescendant"))) return;
    e.preventDefault();
    if (pronta) document.getElementById(campo.getAttribute("aria-controls") ?? "")?.querySelector<HTMLElement>("[role=option]")?.click();
  };
  return (
    <label className="busca col-span-2 grid gap-1 font-semibold">{nome}
      <Combobox
        aria-label={nome} size="lg" onKeyDown={aoTeclar} placeholder={so ? dica : "PETR4, HGLG11, Bitcoin, Tesouro…"} empty={so ? semNada : vazio}
        items={itens.map((a) => ({ value: a.codigo, label: rotulo(a) }))} value={ativo?.codigo ?? null} filter={so ? undefined : () => true}
        inputValue={texto} onInputValueChange={(t) => { andou.current = false; setTexto(t); }} onValueChange={(c) => aoMudar(itens.find((a) => a.codigo === c))}
      />
    </label>
  );
}
