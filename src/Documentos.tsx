import { Button, Select } from "glisse";
import { type ChangeEvent, useState } from "react";
import { Link } from "react-router";
import { type Ativo, diaBr, hoje, type Movimentacao, numero as le } from "../motor/carteira.ts";
import { type Operacao, rateia } from "../motor/documento.ts";
import { beeai, Pensa, Rosto, Texto } from "./BeeAI.tsx";
import { type Carteira, criaCarteira, gravaVarias, useCarteiras } from "./carteiras.ts";
import { enviaPdf } from "./conta.ts";
import { EscolheAtivo } from "./Movimento.tsx";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { CAMPO, DeQuinze, Dinheiro, Erro, escreve, Icone, useAcao } from "./ui.tsx";

type Lida = Operacao & { ativo?: Ativo };
type Veio = { cortado: boolean; resumo?: string; operacoes?: Lida[]; custos?: number | null; /** Quantas operações a BeeAI viu e não entraram na lista. */ fora?: number };
type Linha = { id: number; vai: boolean; tipo: Operacao["tipo"]; papel: string; ativo?: Ativo; data: string; quantidade: string; preco: string; certo: boolean; mexeu?: boolean };

/** Lê um PDF com a BeeAI. As operações de uma nota só entram na carteira depois que a pessoa confere. */
export function Documentos() {
  const estado = beeai.use(), tem = estado && typeof estado === "object" ? estado : undefined, [tipo, setTipo] = useState<"nota" | "relatorio">("nota"), [veio, setVeio] = useState<Veio & { nome: string; vez: number }>(), { ocupado, erro, tenta } = useAcao();
  const escolhe = (e: ChangeEvent<HTMLInputElement>) => {
    const pdf = e.target.files?.[0];
    e.target.value = ""; // para poder escolher o mesmo arquivo de novo
    if (!pdf) return;
    setVeio(undefined);
    void tenta(async () => {
      if (pdf.size > 4e6) throw new Error("O PDF pode ter até 4 MB.");
      setVeio({ ...(await enviaPdf<Veio>(tipo, pdf)), nome: pdf.name, vez: Date.now() });
      beeai.abre();
    });
  };
  return (
    <Pagina titulo="Leitura de documentos" area="/beeai" frase="Mande um PDF e a BeeAI lê para você.">
      <Painel titulo="O documento" className="xl:self-start">
        {!tem ? <Espera erro={estado === "falhou" ? "Não deu para abrir a BeeAI. Confira a internet." : ""} refaz={beeai.abre} /> : !tem.ligada ? <p className="mt-2 leading-snug text-suave">A BeeAI ainda não foi ligada neste site.</p> : <>
          <Fichas className="mt-3" nome="Tipo de documento" valor={tipo} opcoes={[["nota", "Nota de corretagem ou extrato"], ["relatorio", "Relatório"]]} aoMudar={(t) => { setTipo(t); setVeio(undefined); }} />
          <p className="mt-3 leading-snug">{tipo === "nota" ? "Ela copia as compras e as vendas, você confere, e elas entram na carteira." : "Ela resume o que o relatório de uma empresa ou de um fundo traz de mais importante."}</p>
          <label className={`enviar mt-4 ${ocupado ? "pointer-events-none opacity-60" : ""}`}><input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={ocupado} onChange={escolhe} /><Icone nome="documento" />{ocupado ? "Lendo…" : "Escolher um PDF"}</label>
          <Erro>{erro}</Erro>
          <p className="mt-3 text-[0.9375rem] leading-snug text-suave">Até 4 MB, com texto dentro: foto e página escaneada não servem. O arquivo inteiro vai para a IA da Cloudflare, com o que estiver escrito nele, como seu nome e CPF. O Beevest não guarda o arquivo.</p>
        </>}
      </Painel>
      <div className="coluna xl:col-span-2">
        {ocupado ? <section className="painel"><Pensa frases={["Lendo o documento. Pode levar um minuto.", "Separando o que importa…", "Ainda lendo. Falta pouco…"]} /></section>
          : !veio ? <section className="painel items-center! py-10 text-center"><Rosto className="size-20" /><p className="mt-3 max-w-sm leading-snug text-balance text-suave">O que ela ler aparece aqui.</p></section>
          : veio.resumo !== undefined ? <section className="painel"><div className="flex items-center gap-3"><Rosto /><h2 className="min-w-0 truncate">{veio.nome}</h2></div><div className="mt-3 max-w-prose leading-snug"><Texto publico>{veio.resumo}</Texto></div><Cortado {...veio} /><p className="mt-4 text-[0.9375rem] leading-snug text-suave">A BeeAI pode errar: os números importantes, confira no documento. Ela não recomenda investimentos.</p></section>
          : <Confere key={veio.vez} {...veio} />}
      </div>
    </Pagina>
  );
}
const Cortado = ({ cortado, fora = 0 }: Veio) => (cortado || fora > 0) && <p role="status" className="mt-3 leading-snug font-semibold">{cortado && "O documento é comprido, e a BeeAI leu só o começo. "}{fora > 0 && `${fora === 1 ? "1 operação deste documento não entrou" : `${fora} operações deste documento não entraram`} na lista. Anote à mão ou mande um PDF com menos operações.`}</p>;

function Confere(veio: Veio & { nome: string }) {
  const dados = useCarteiras(), carteiras: Carteira[] = dados && typeof dados === "object" ? dados.carteiras : [], [linhas, setLinhas] = useState<Linha[]>(() => veio.operacoes!.map((o, id) => ({ id, vai: true, tipo: o.tipo, papel: o.papel, ativo: o.ativo, data: o.data, quantidade: escreve(o.quantidade), preco: escreve(o.preco), certo: o.certo })));
  const [custos, setCustos] = useState(veio.custos == null ? "" : escreve(veio.custos)), [qual, setQual] = useState(""), [pronto, setPronto] = useState<{ id: number; n: number }>(), { ocupado, erro, tenta } = useAcao();
  if (dados === "abrindo" || dados === "falhou") return <section className="painel"><Espera erro={dados === "falhou" ? "Não deu para abrir suas carteiras. Confira a internet." : ""} /></section>;
  if (pronto) return <section className="painel" role="status"><h2>Pronto</h2><p className="mt-2 leading-snug">{pronto.n === 1 ? "1 movimentação entrou" : `${pronto.n} movimentações entraram`} na carteira.</p><Link to={`/carteira/${pronto.id}`} className="mt-2 inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">Ver a carteira</Link></section>;
  if (!linhas.length) return <section className="painel"><h2 className="min-w-0 truncate">{veio.nome}</h2>{!veio.fora && <p className="mt-2 leading-snug">A BeeAI não achou compras nem vendas neste documento. Se ele é um relatório, troque a opção e mande de novo.</p>}<Cortado {...veio} /></section>;
  const alvo = carteiras.find((k) => String(k.id) === qual) ?? carteiras[0], muda = (id: number, novo: Partial<Linha>, mexeu = true) => setLinhas((l) => l.map((x) => (x.id === id ? { ...x, ...novo, mexeu: x.mexeu || mexeu } : x)));
  const igual = (l: Linha) => alvo?.movimentacoes.some((m) => m.tipo === l.tipo && m.codigo === l.ativo?.codigo && m.data === l.data && m.quantidade === le(l.quantidade) && Math.abs(m.valor - (le(l.preco) ?? 0)) < 0.005);
  const vao = linhas.filter((l) => l.vai), noDia = [...new Set(vao.filter((l) => l.ativo && l.tipo === "venda" && vao.some((x) => x.tipo === "compra" && x.ativo?.codigo === l.ativo!.codigo && x.data === l.data)).map((l) => l.ativo!.codigo))], total = (l: Linha) => (le(l.quantidade) ?? 0) * (le(l.preco) ?? 0);
  const grava = () => tenta(async () => {
    const falta = vao.find((l) => !l.ativo || !l.data || !(le(l.quantidade)! > 0) || !(le(l.preco)! >= 0)), taxas = custos.trim() ? le(custos) : 0;
    if (falta) throw new Error(`Complete a linha “${falta.papel}” ou desmarque.`);
    if (taxas === undefined || taxas < 0) throw new Error("Confira os custos da nota.");
    const partes = rateia(taxas, linhas.map(total)), id = alvo?.id ?? (await criaCarteira("Minha carteira", false))!.id;
    // Na ordem das datas, e no mesmo dia as compras antes: vender o que se comprou horas antes tem de dar certo.
    const lista: Omit<Movimentacao, "id">[] = vao.map((l) => ({ tipo: l.tipo, codigo: l.ativo!.codigo, data: l.data, quantidade: le(l.quantidade)!, valor: le(l.preco)!, taxas: partes[linhas.indexOf(l)] })).sort((a, b) => a.data.localeCompare(b.data) || a.tipo.localeCompare(b.tipo));
    await gravaVarias(id, lista);
    setPronto({ id, n: lista.length });
  });
  return (
    <section className="painel">
      <h2>Confira antes de gravar</h2>
      <p className="mt-1 leading-snug text-suave">Compare com o documento {veio.nome}. O que não combina com ele está marcado.</p>
      <Cortado {...veio} />
      <DeQuinze itens={linhas} className="divide-y divide-linha">
        {(l) => (
          <li key={l.id} className={`py-4 ${l.vai ? "" : "opacity-60"}`}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 leading-snug"><input type="checkbox" checked={l.vai} onChange={(e) => muda(l.id, { vai: e.target.checked }, false)} className="size-5 accent-ambar" /><span className="min-w-0"><b>{l.tipo === "compra" ? "Compra" : "Venda"}</b> de {l.papel}</span></label>
            {l.vai && <div className="mt-2 grid grid-cols-2 gap-3">
              <div className="col-span-2"><EscolheAtivo ativo={l.ativo} aoMudar={(ativo) => muda(l.id, { ativo }, !!l.ativo && !!ativo)} /></div>
              <label className="col-span-2 grid gap-1 font-semibold sm:col-span-1">Tipo<select value={l.tipo} onChange={(e) => muda(l.id, { tipo: e.target.value as Linha["tipo"] })} className={CAMPO}><option value="compra">Compra</option><option value="venda">Venda</option></select></label>
              <label className="col-span-2 grid gap-1 font-semibold sm:col-span-1">Data<input type="date" required min="1994-07-01" max={hoje()} value={l.data} onChange={(e) => muda(l.id, { data: e.target.value })} className={CAMPO} /></label>
              <label className="grid gap-1 font-semibold">Quantidade<input inputMode="decimal" autoComplete="off" value={l.quantidade} onChange={(e) => muda(l.id, { quantidade: e.target.value })} className={CAMPO} /></label>
              <label className="grid gap-1 font-semibold">Preço de cada<input inputMode="decimal" autoComplete="off" value={l.preco} onChange={(e) => muda(l.id, { preco: e.target.value })} className={CAMPO} /></label>
            </div>}
            {l.vai && <p className="mt-2 flex flex-wrap items-center gap-x-3 leading-snug"><span>Total <b><Dinheiro valor={total(l)} /></b></span>
              {igual(l) ? <Marca>Já existe uma igual nesta carteira{l.data && `, em ${diaBr(l.data)}`}</Marca> : !l.ativo ? <Marca>Escolha o ativo na lista</Marca> : l.mexeu ? <span className="text-suave">Alterado por você</span> : !l.certo ? <Marca>Confira: a conta não bate com o documento</Marca> : <span className="inline-flex items-center gap-1 text-suave"><Icone nome="certo" className="size-4" />Bate com o documento</span>}</p>}
          </li>
        )}
      </DeQuinze>
      {noDia.length > 0 && <p className="mt-3 leading-snug"><Icone nome="alerta" className="mr-2 inline size-5 align-[-0.2em] text-destaque" />Compra e venda de {noDia.join(", ")} no mesmo dia. O Beevest não separa day trade: o preço médio e o lucro podem ficar diferentes dos da corretora.</p>}
      <div className="mt-3 grid items-end gap-3 md:grid-cols-2">
        <label className="grid gap-1 font-semibold"><span>Custos da nota <span className="font-normal text-suave">(se houver)</span></span><input inputMode="decimal" autoComplete="off" placeholder="0,00" value={custos} onChange={(e) => setCustos(e.target.value)} className={CAMPO} /></label>
        {carteiras.length > 1 && <div className="grid gap-1 font-semibold"><span>Carteira</span><Select size="lg" aria-label="Carteira" value={String(alvo.id)} onValueChange={setQual} items={carteiras.map((k) => ({ value: String(k.id), label: k.nome }))} /></div>}
      </div>
      <p className="mt-2 text-[0.9375rem] leading-snug text-suave">Os custos são divididos entre as operações, conforme o tamanho de cada uma; a parte das desmarcadas não entra. {new Set(linhas.map((l) => l.data)).size > 1 && "Há operações de dias diferentes: se os custos são de uma nota só, mande uma por vez. "}{linhas.length > 15 && "Todas as marcadas serão gravadas, também as que ainda não apareceram na lista. "}{alvo ? <>Elas entram em <b>{alvo.nome}</b>.</> : "Como você ainda não tem carteira, uma será criada."} Soma: <Dinheiro valor={vao.reduce((s, l) => s + total(l), 0)} />.</p>
      <Erro>{erro}</Erro>
      <Button size="lg" variant="filled" className="mt-4 self-start text-noite!" loading={ocupado} disabled={!vao.length} onClick={grava}>{vao.length === 1 ? "Gravar 1 movimentação" : `Gravar ${vao.length} movimentações`}</Button>
    </section>
  );
}
const Marca = ({ children }: { children: React.ReactNode }) => <span className="inline-flex items-center gap-1 rounded-full bg-ambar px-2.5 py-0.5 text-[0.9375rem] font-semibold text-noite"><Icone nome="alerta" className="size-4 shrink-0" />{children}</span>;
