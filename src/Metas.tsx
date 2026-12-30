import { Button, Modal } from "glisse";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { avalia, hoje, numero } from "../motor/carteira.ts";
import { soma } from "../motor/evolucao.ts";
import type { TipoDeTitulo, Titulo } from "../motor/rendafixa.ts";
import { aoAno, aportePara, type Cofrinho, guardando, mesesAte, quandoChega } from "../motor/simula.ts";
import { Apagar, Opcoes } from "./Carteira.tsx";
import { abreCarteiras, type Carteira, criaCarteira, gravaTitulo, type MeuTitulo } from "./carteiras.ts";
import { type Meta, metas } from "./metas.ts";
import { Espera, Fichas, Pagina, Painel } from "./Pagina.tsx";
import { ComoRende, quanto } from "./RendaFixa.tsx";
import { tempo, useBase } from "./Simulador.tsx";
import { CAMPO, DeQuinze, Dinheiro, emReais, Erro, escreve, Icone, useAcao } from "./ui.tsx";
import { CampoData, CampoNumero, Lista } from "./campos.tsx";

type Base = ReturnType<typeof useBase>;
type Deposito = MeuTitulo & { bruto: number };
const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }), MESES = Array.from({ length: 12 }, (_, i) => MES.format(Date.UTC(2026, i)));
const mesBr = (prazo: string) => `${MESES[Number(prazo.slice(5)) - 1]} de ${prazo.slice(0, 4)}`;

const depositosDe = (meta: Meta | undefined, { reais, dados }: Base): Deposito[] => (meta?.cofrinho ? reais.flatMap((k) => k.titulos).filter((t) => t.meta === meta.id && !t.fim).map((t) => ({ ...t, bruto: dados!.ativos[t.codigo].valor })) : []);

export function Metas() {
  const dados = metas.use(), lista = Array.isArray(dados) ? dados : undefined, base = useBase(), [corrige, setCorrige] = useState<Meta>(), [guarda, setGuarda] = useState<Meta>(), [apaga, setApaga] = useState<Meta>();
  const erro = dados === "falhou" ? "Não deu para abrir suas metas. Confira a internet." : base.erro;
  const exclui = (m: Meta) => metas.grava(`/${m.id}`, "DELETE").then(() => { setCorrige((a) => (a?.id === m.id ? undefined : a)); abreCarteiras(); });
  return (
    <Pagina titulo="Metas" area="/planejar" frase="Diga quanto quer juntar e até quando, ou monte um cofrinho e veja aonde ele chega se você guardar todo mês.">
      {!lista || !base.pronto ? <section className="painel xl:col-span-3"><Espera erro={erro} refaz={() => { metas.abre(); base.refaz(); }} /></section> : <>
        <Formulario key={corrige?.id ?? "nova"} depois={lista.length > 0 && !corrige} meta={corrige} base={base} fecha={() => setCorrige(undefined)} />
        <Painel titulo="Suas metas" className="xl:col-span-2">
          {lista.length ? <>
            <DeQuinze itens={lista} className="divide-y divide-linha">{(m) => {
              const carteira = base.reais.find((k) => k.id === m.carteira), dentro = depositosDe(m, base);
              const tem = m.cofrinho ? dentro.reduce((s, t) => s + t.bruto, 0) : carteira ? avalia(carteira.movimentacoes, base.dados!.ativos).total : base.patrimonio;
              return (
                <Uma key={m.id} meta={m} de={m.cofrinho ? `Cofrinho, ${quanto(m.cofrinho)}` : carteira?.nome ?? "Todas as carteiras"} tem={tem} corrige={() => setCorrige(m)} exclui={() => (dentro.length ? setApaga(m) : void exclui(m).catch((e: Error) => alert(e.message)))}>
                  {m.cofrinho ? <NoCofrinho meta={m} cofrinho={m.cofrinho} depositos={dentro} tem={tem} base={base} guarda={() => setGuarda(m)} /> : <NaCarteira meta={m} tem={tem} cdi={base.cdi} />}
                </Uma>
              );
            }}</DeQuinze>
            <p className="mt-auto pt-4 text-[0.9375rem] leading-snug text-suave">As contas usam o CDI e a inflação de hoje até o fim do prazo; na vida real, eles mudam. Fora do cofrinho, não descontam imposto. Duas metas na mesma carteira contam o mesmo dinheiro.</p>
          </> : <p className="mt-2 leading-snug text-pretty text-suave">Nenhuma meta ainda. Pode ser uma viagem, a reserva de emergência ou a entrada da casa.</p>}
        </Painel>
      </>}
      {guarda?.cofrinho && <Guardar meta={guarda} cofrinho={guarda.cofrinho} carteiras={base.reais} fecha={() => setGuarda(undefined)} />}
      {apaga && <Apagar titulo={`Excluir “${apaga.nome}”?`} texto="O cofrinho sai daqui, mas o dinheiro não some: os depósitos continuam na Renda fixa." botao="Excluir" acao={() => exclui(apaga)} fecha={() => setApaga(undefined)} />}
    </Pagina>
  );
}

function Uma({ meta: { nome, valor, prazo }, de, tem, corrige, exclui, children }: { meta: Meta; de: string; tem: number; corrige: () => void; exclui: () => void; children: ReactNode }) {
  const feito = valor - tem < 0.005 ? 100 : Math.max(0, Math.floor((tem / valor) * 100 + 1e-9));
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4">
      <span aria-hidden className="pote retrato"><span style={{ height: `${feito}%` }} /></span>
      <div className="min-w-0 flex-1 leading-snug">
        <h3 className="text-lg leading-tight font-bold wrap-anywhere">{nome}</h3>
        <p><b>{feito}%</b>: <Dinheiro valor={tem} /> de <Dinheiro valor={valor} /></p>
        <p className="text-[0.9375rem] text-suave wrap-anywhere">{de}, até {mesBr(prazo)}</p>
      </div>
      <Opcoes nome={`meta ${nome}`} itens={[{ label: "Editar", icon: <Icone nome="lapis" />, onSelect: corrige }, { label: "Excluir", icon: <Icone nome="lixeira" />, destructive: true, onSelect: exclui }]} />
      <div className="grid w-full gap-2 leading-snug sm:pl-20">{children}</div>
    </li>
  );
}

function NaCarteira({ meta: { valor, prazo }, tem, cdi }: { meta: Meta; tem: number; cdi?: number }) {
  const falta = valor - tem, meses = mesesAte(hoje(), prazo), rendendo = cdi === undefined || falta < 0.005 || meses < 1 ? undefined : aportePara({ inicial: tem, taxa: cdi }, valor, meses);
  return <p>{falta < 0.005 ? <b>Você chegou lá!</b> : meses < 1 ? <>O prazo passou, e faltam <Dinheiro valor={falta} />.</> : <>Faltam <Dinheiro valor={falta} /> em {tempo(meses)}. Guarde <b><Dinheiro valor={aportePara({ inicial: tem, taxa: 0 }, valor, meses)} /></b> por mês{rendendo === undefined ? "." : rendendo ? <> ou, se render 100% do CDI, <b><Dinheiro valor={rendendo} /></b>.</> : ". Rendendo 100% do CDI, o que você já tem chega lá sozinho."}</>}</p>;
}

/** "Guardando tanto por mês, em tanto tempo você teria tanto." Serve à meta pronta e à que ainda se está montando. */
function Previsao({ conta: { aplicado, total, liquido }, mensal, meses }: { conta: ReturnType<typeof guardando>; mensal: number; meses: number }) {
  return <>{mensal ? <>Guardando <Dinheiro valor={mensal} /> por mês, em</> : <>Sem guardar mais nada, em</>} {tempo(meses)} você teria <b><Dinheiro valor={total} /></b>: <Dinheiro valor={aplicado} /> seus e <Dinheiro valor={total - aplicado} /> de juros. {total - liquido < 0.005 ? "Não há imposto a pagar." : <>Já sem o imposto, <Dinheiro valor={liquido} />.</>}</>;
}

function NoCofrinho({ meta: { nome, valor, prazo }, cofrinho, depositos, tem, base, guarda }: { meta: Meta; cofrinho: Cofrinho; depositos: Deposito[]; tem: number; base: Base; guarda: () => void }) {
  const dia = hoje(), meses = mesesAte(dia, prazo), rende = aoAno(cofrinho, base.cdi, base.inflacao), { mensal } = cofrinho, chegou = valor - tem < 0.005;
  const conta = rende === undefined || meses < 1 ? undefined : guardando(depositos, cofrinho, rende, meses, dia), chega = rende === undefined ? undefined : quandoChega({ inicial: tem, aporte: mensal, taxa: rende }, valor);
  return <>
    {chegou ? <p><b>Você chegou lá!</b></p> : meses < 1 ? <p>O prazo passou, e faltam <Dinheiro valor={valor - tem} />.</p> : conta && <>
      <p><Previsao conta={conta} mensal={mensal} meses={meses} /></p>
      <p>{conta.total >= valor - 0.005 ? <>Neste ritmo, a meta chega em <b>{tempo(chega ?? meses)}</b>.</> : <>Para chegar no prazo, guarde <b><Dinheiro valor={aportePara({ inicial: tem, taxa: rende! }, valor, meses)} /></b> por mês.</>}</p>
    </>}
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {meses >= 1 && <Button size="lg" variant="filled" className="text-noite!" aria-label={`Guardar em ${nome}`} icon={<Icone nome="mais" />} onClick={guarda}>Guardar</Button>}
      {depositos.length > 0 && <Link to="/carteira/renda-fixa" className="inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">{depositos.length === 1 ? "Ver o depósito" : `Ver os ${depositos.length} depósitos`}</Link>}
    </div>
  </>;
}

/** Cada depósito é um título de renda fixa que vence com a meta: o rendimento, o imposto e o patrimônio saem das mesmas contas dos outros. */
function Guardar({ meta, cofrinho: { mensal, tipo, indice, taxa }, carteiras, fecha }: { meta: Meta; cofrinho: Cofrinho; carteiras: Carteira[]; fecha: () => void }) {
  const [valor, setValor] = useState(mensal ? emReais(mensal) : ""), [dia, setDia] = useState(hoje()), { ocupado, erro, tenta } = useAcao(), alvo = carteiras.find((k) => k.id === meta.carteira) ?? carteiras[0];
  const envia = (e: FormEvent) => {
    e.preventDefault();
    void tenta(async () => {
      const v = numero(valor);
      if (!v) throw new Error("Confira o valor.");
      const fim = new Date(Date.UTC(Number(meta.prazo.slice(0, 4)), Number(meta.prazo.slice(5)), 0)).toISOString().slice(0, 10);
      const carteira = alvo?.id ?? (await criaCarteira("Cofrinhos", false))!.id;
      await gravaTitulo(carteira, { nome: meta.nome, tipo, indice, taxa, valor: v, inicio: dia, vencimento: fim > dia ? fim : soma(dia, 1), diaria: true, isento: false, fim: null, recebido: null, meta: meta.id });
      fecha();
    });
  };
  return (
    <Modal open onOpenChange={(abre) => abre || ocupado || fecha()} title={`Guardar em ${meta.nome}`} size="lg" className="janela">
      <form onSubmit={envia} className="grid gap-4">
        <label className="grid gap-1 font-semibold">Quanto<CampoNumero required dinheiro placeholder="0,00" valor={valor} ao={setValor} className={`${CAMPO} segredo`} /></label>
        <CampoData nome="Guardei em" min="1994-07-01" max={hoje()} valor={dia} ao={setDia} />
        <p className="text-[0.9375rem] leading-snug text-suave">Entra na carteira {alvo?.nome ?? "Cofrinhos"} e rende {quanto({ indice, taxa })} a partir desse dia. O Beevest só anota: o dinheiro você guarda no seu banco. Para tirar, use Resgatar na Renda fixa.</p>
        <Erro>{erro}</Erro>
        <Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>Guardar</Button>
      </form>
    </Modal>
  );
}

function Formulario({ meta, base, depois, fecha }: { meta?: Meta; base: Base; /** No celular, quem já tem metas vê primeiro as metas. */ depois: boolean; fecha: () => void }) {
  const carteiras = base.reais, tinha = meta?.cofrinho, [cofre, setCofre] = useState(!!tinha), [mensal, setMensal] = useState(emReais(tinha?.mensal)), [tipo, setTipo] = useState<TipoDeTitulo>(tinha?.tipo ?? "cdb"), [indice, setIndice] = useState<Titulo["indice"]>(tinha?.indice ?? "cdi"), [taxa, setTaxa] = useState(escreve(tinha?.taxa ?? 100));
  const este = Number(hoje().slice(0, 4)), [nome, setNome] = useState(meta?.nome ?? ""), [valor, setValor] = useState(emReais(meta?.valor)), [mes, setMes] = useState(meta?.prazo.slice(5) ?? "12"), [ano, setAno] = useState(meta?.prazo.slice(0, 4) ?? String(este + 1)), [carteira, setCarteira] = useState(carteiras.some((k) => k.id === meta?.carteira) ? String(meta!.carteira) : ""), [salva, setSalva] = useState(""), titulo = useRef<HTMLHeadingElement>(null), { ocupado, erro, tenta } = useAcao();
  const anos = Array.from({ length: 51 }, (_, i) => String(este + i));
  if (!anos.includes(ano)) anos.unshift(ano); // a meta que venceu em outro ano
  const cofrinho: Cofrinho | null = cofre ? { mensal: numero(mensal) ?? 0, tipo, indice, taxa: numero(taxa) ?? 0 } : null, meses = mesesAte(hoje(), `${ano}-${mes}`), rende = cofrinho ? aoAno(cofrinho, base.cdi, base.inflacao) : undefined;
  const conta = cofrinho && rende !== undefined && meses >= 1 ? guardando(depositosDe(meta, base), cofrinho, rende, meses, hoje()) : undefined;
  // O foco vai para o título, e não para o campo, para o teclado do celular não cobrir o formulário.
  useEffect(() => { if (meta) { titulo.current?.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: "smooth" }); } }, [meta]);
  const envia = (e: FormEvent) => {
    e.preventDefault();
    setSalva("");
    void tenta(async () => {
      // No cofrinho, quem não diz quanto quer juntar fica com o que a conta der.
      const quanto = cofre && !valor.trim() ? Math.round((conta?.total ?? 0) * 100) / 100 : numero(valor);
      if (cofre && mensal.trim() && numero(mensal) === undefined) throw new Error("Confira quanto você guarda por mês.");
      if (cofre && numero(taxa) === undefined) throw new Error("Confira a taxa.");
      if (!quanto) throw new Error(cofre && !valor.trim() ? "Diga quanto guarda por mês ou quanto quer juntar, com um prazo que ainda não passou." : "Confira o valor. Escreva só o número, como 1.500 ou 12,5.");
      await metas.grava(meta ? `/${meta.id}` : "", meta ? "PUT" : "POST", { nome, valor: quanto, prazo: `${ano}-${mes}`, carteira: carteira ? Number(carteira) : (cofre && carteiras[0]?.id) || null, cofrinho });
      if (cofre && meta) abreCarteiras(); // os depósitos acompanham o prazo
      if (meta) fecha(); else { setSalva(`Pronto: a meta “${nome.trim()}” já está na lista.`); setNome(""); setValor(""); setMensal(""); }
    });
  };
  return (
    <section className={`painel ${depois ? "max-xl:order-last" : ""}`}>
      <h2 ref={titulo} tabIndex={-1} className="outline-none">{meta ? "Editar a meta" : "Nova meta"}</h2>
      <form onSubmit={envia} className="mt-3 grid gap-4">
        {!meta && <Fichas nome="Tipo da meta" valor={cofre ? "cofre" : "carteira"} opcoes={[["carteira", "Das carteiras"], ["cofre", "Cofrinho"]]} aoMudar={(v) => setCofre(v === "cofre")} />}
        <label className="grid gap-1 font-semibold">Nome<input required maxLength={60} autoComplete="off" pattern=".*\S.*" title="Escreva um nome" placeholder="Viagem, reserva, casa…" value={nome} onChange={(e) => setNome(e.target.value)} className={CAMPO} /></label>
        {cofre && <div className="grid grid-cols-2 gap-4">
          <ComoRende {...{ tipo, setTipo, indice, setIndice, taxa, setTaxa }}>
            <label className="grid gap-1 font-semibold">Guardo por mês<CampoNumero dinheiro placeholder="300,00" valor={mensal} ao={setMensal} className={`${CAMPO} ${meta ? "segredo" : ""}`} /></label>
          </ComoRende>
        </div>}
        <label className="grid gap-1 font-semibold"><span>Quero juntar {cofre && <span className="font-normal text-suave">(se souber)</span>}</span><CampoNumero required={!cofre} dinheiro placeholder="50.000" valor={valor} ao={setValor} className={`${CAMPO} ${meta ? "segredo" : ""}`} /></label>
        <fieldset className="grid grid-cols-[3fr_2fr] gap-2"><legend className="mb-1 font-semibold">Até quando</legend>
          <Lista nome="Mês" valor={mes} ao={setMes} itens={MESES.map((label, i) => ({ value: String(i + 1).padStart(2, "0"), label }))} />
          <Lista nome="Ano" valor={String(ano)} ao={setAno} itens={anos.map((a) => ({ value: String(a), label: String(a) }))} />
        </fieldset>
        {cofre && conta && conta.total > 0 && <p aria-live="polite" className="rounded-2xl border border-ambar px-4 py-3 leading-snug"><Previsao conta={conta} mensal={cofrinho!.mensal} meses={meses} /></p>}
        {cofre && carteiras.length > 1 && <div className="grid min-w-0 gap-1 font-semibold"><span>Guardar na carteira</span><Lista nome="Guardar na carteira" valor={carteira || String(carteiras[0].id)} ao={setCarteira} itens={carteiras.map((k) => ({ value: String(k.id), label: k.nome }))} /></div>}
        {!cofre && carteiras.length > 0 && <div className="grid min-w-0 gap-1 font-semibold"><span>Conta o que está em</span><Lista nome="Conta o que está em" valor={String(carteira)} ao={setCarteira} itens={[{ value: "", label: "Todas as carteiras" }, ...carteiras.map((k) => ({ value: String(k.id), label: k.nome }))]} /></div>}
        <Erro>{erro}</Erro>
        <p role="status" className={salva ? "leading-snug wrap-anywhere" : "sr-only"}>{salva}</p>
        <Button type="submit" variant="filled" size="lg" className="text-noite!" loading={ocupado}>{meta ? "Salvar" : "Criar meta"}</Button>
        {meta && <Button size="lg" onClick={fecha}>Cancelar</Button>}
      </form>
    </section>
  );
}
