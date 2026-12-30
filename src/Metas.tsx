import { Button } from "glisse";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { avalia, hoje, numero } from "../motor/carteira.ts";
import { aportePara, mesesAte } from "../motor/simula.ts";
import { Opcoes } from "./Carteira.tsx";
import type { Carteira } from "./carteiras.ts";
import { loja } from "./loja.ts";
import { Espera, Pagina, Painel } from "./Pagina.tsx";
import { tempo, useBase } from "./Simulador.tsx";
import { CAMPO, DeQuinze, Dinheiro, Erro, escreve, Icone, useAcao } from "./ui.tsx";

/** `prazo` é o mês, como 2028-12. Sem `carteira`, valem todas as de verdade. */
type Meta = { id: number; nome: string; valor: number; prazo: string; carteira: number | null };
const metas = loja<Meta[]>("/api/metas");
const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }), MESES = Array.from({ length: 12 }, (_, i) => MES.format(Date.UTC(2026, i)));
const mesBr = (prazo: string) => `${MESES[Number(prazo.slice(5)) - 1]} de ${prazo.slice(0, 4)}`;

export function Metas() {
  const dados = metas.use(), lista = Array.isArray(dados) ? dados : undefined, base = useBase(), [corrige, setCorrige] = useState<Meta>();
  const erro = dados === "falhou" ? "Não deu para abrir suas metas. Confira a internet." : base.erro;
  return (
    <Pagina titulo="Metas" area="/planejar" frase="Diga quanto quer juntar e até quando. O Beevest acompanha pelo que já está nas suas carteiras.">
      {!lista || !base.pronto ? <section className="painel xl:col-span-3"><Espera erro={erro} refaz={() => { metas.abre(); base.refaz(); }} /></section> : <>
        <Formulario key={corrige?.id ?? "nova"} depois={lista.length > 0 && !corrige} meta={corrige} carteiras={base.reais} fecha={() => setCorrige(undefined)} />
        <Painel titulo="Suas metas" className="xl:col-span-2">
          {lista.length ? <>
            <DeQuinze itens={lista} className="divide-y divide-linha">{(m) => {
              const carteira = base.reais.find((k) => k.id === m.carteira);
              return <Uma key={m.id} meta={m} de={carteira?.nome ?? "Todas as carteiras"} tem={carteira ? avalia(carteira.movimentacoes, base.dados!.ativos).total : base.patrimonio} cdi={base.cdi} corrige={() => setCorrige(m)} exclui={() => void metas.grava(`/${m.id}`, "DELETE").then(() => setCorrige((a) => (a?.id === m.id ? undefined : a)), (e: Error) => alert(e.message))} />;
            }}</DeQuinze>
            <p className="mt-auto pt-4 text-[0.9375rem] leading-snug text-suave">A conta com o CDI usa a taxa de hoje e não desconta imposto nem inflação. Duas metas na mesma carteira contam o mesmo dinheiro.</p>
          </> : <p className="py-6 leading-snug text-suave">Nenhuma meta ainda. Pode ser uma viagem, a reserva de emergência ou a entrada da casa.</p>}
        </Painel>
      </>}
    </Pagina>
  );
}

function Uma({ meta: { nome, valor, prazo }, de, tem, cdi, corrige, exclui }: { meta: Meta; de: string; tem: number; cdi?: number; corrige: () => void; exclui: () => void }) {
  const falta = valor - tem, chegou = falta < 0.005, meses = mesesAte(hoje(), prazo), feito = chegou ? 100 : Math.max(0, Math.floor((tem / valor) * 100 + 1e-9)), rendendo = cdi === undefined || chegou || meses < 1 ? undefined : aportePara({ inicial: tem, taxa: cdi }, valor, meses);
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4">
      <span aria-hidden className="pote retrato"><span style={{ height: `${feito}%` }} /></span>
      <div className="min-w-0 flex-1 leading-snug">
        <h3 className="text-lg leading-tight font-bold wrap-anywhere">{nome}</h3>
        <p><b>{feito}%</b>: <Dinheiro valor={tem} /> de <Dinheiro valor={valor} /></p>
        <p className="text-[0.9375rem] text-suave wrap-anywhere">{de}, até {mesBr(prazo)}</p>
      </div>
      <Opcoes nome={`meta ${nome}`} itens={[{ label: "Editar", icon: <Icone nome="lapis" />, onSelect: corrige }, { label: "Excluir", icon: <Icone nome="lixeira" />, destructive: true, onSelect: exclui }]} />
      <p className="w-full leading-snug sm:pl-20">{chegou ? <b>Você chegou lá!</b> : meses < 1 ? <>O prazo passou, e faltam <Dinheiro valor={falta} />.</> : <>Faltam <Dinheiro valor={falta} /> em {tempo(meses)}. Guarde <b><Dinheiro valor={aportePara({ inicial: tem, taxa: 0 }, valor, meses)} /></b> por mês{rendendo === undefined ? "." : rendendo ? <> ou, se render 100% do CDI, <b><Dinheiro valor={rendendo} /></b>.</> : ". Rendendo 100% do CDI, o que você já tem chega lá sozinho."}</>}</p>
    </li>
  );
}

function Formulario({ meta, carteiras, depois, fecha }: { meta?: Meta; carteiras: Carteira[]; /** No celular, quem já tem metas vê primeiro as metas. */ depois: boolean; fecha: () => void }) {
  const este = Number(hoje().slice(0, 4)), [nome, setNome] = useState(meta?.nome ?? ""), [valor, setValor] = useState(escreve(meta?.valor)), [mes, setMes] = useState(meta?.prazo.slice(5) ?? "12"), [ano, setAno] = useState(meta?.prazo.slice(0, 4) ?? String(este + 1)), [carteira, setCarteira] = useState(carteiras.some((k) => k.id === meta?.carteira) ? String(meta!.carteira) : ""), [salva, setSalva] = useState(""), titulo = useRef<HTMLHeadingElement>(null), { ocupado, erro, tenta } = useAcao();
  const anos = Array.from({ length: 51 }, (_, i) => String(este + i));
  if (!anos.includes(ano)) anos.unshift(ano); // a meta que venceu em outro ano
  // O foco vai para o título, e não para o campo, para o teclado do celular não cobrir o formulário.
  useEffect(() => { if (meta) { titulo.current?.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: "smooth" }); } }, [meta]);
  const envia = (e: FormEvent) => {
    e.preventDefault();
    setSalva("");
    void tenta(async () => {
      const quanto = numero(valor);
      if (!quanto) throw new Error("Confira o valor. Escreva só o número, como 1.500 ou 12,5.");
      await metas.grava(meta ? `/${meta.id}` : "", meta ? "PUT" : "POST", { nome, valor: quanto, prazo: `${ano}-${mes}`, carteira: carteira ? Number(carteira) : null });
      if (meta) fecha(); else { setSalva(`Pronto: a meta “${nome.trim()}” já está na lista.`); setNome(""); setValor(""); }
    });
  };
  return (
    <section className={`painel ${depois ? "max-xl:order-last" : ""}`}>
      <h2 ref={titulo} tabIndex={-1} className="outline-none">{meta ? "Editar a meta" : "Nova meta"}</h2>
      <form onSubmit={envia} className="mt-3 grid gap-4">
        <label className="grid gap-1 font-semibold">Nome<input required maxLength={60} autoComplete="off" pattern=".*\S.*" title="Escreva um nome" placeholder="Viagem, reserva, casa…" value={nome} onChange={(e) => setNome(e.target.value)} className={CAMPO} /></label>
        <label className="grid gap-1 font-semibold">Quero juntar<input required inputMode="decimal" autoComplete="off" placeholder="50.000" value={valor} onChange={(e) => setValor(e.target.value)} className={`${CAMPO} ${meta ? "segredo" : ""}`} /></label>
        <fieldset className="grid grid-cols-[3fr_2fr] gap-2"><legend className="mb-1 font-semibold">Até quando</legend>
          <select aria-label="Mês" value={mes} onChange={(e) => setMes(e.target.value)} className={CAMPO}>{MESES.map((m, i) => <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>)}</select>
          <select aria-label="Ano" value={ano} onChange={(e) => setAno(e.target.value)} className={CAMPO}>{anos.map((a) => <option key={a}>{a}</option>)}</select>
        </fieldset>
        {carteiras.length > 0 && <label className="grid min-w-0 gap-1 font-semibold">Conta o que está em<select value={carteira} onChange={(e) => setCarteira(e.target.value)} className={CAMPO}><option value="">Todas as carteiras</option>{carteiras.map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}</select></label>}
        <Erro>{erro}</Erro>
        <p role="status" className={salva ? "leading-snug wrap-anywhere" : "sr-only"}>{salva}</p>
        <Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>{meta ? "Salvar" : "Criar meta"}</Button>
        {meta && <Button size="lg" onClick={fecha}>Cancelar</Button>}
      </form>
    </section>
  );
}
