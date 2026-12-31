/** Os campos com a cara do Beevest, no lugar dos que o aparelho desenha. */
import { Modal } from "glisse";
import { type InputHTMLAttributes, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { centavos, comPonto, diaBr, hoje, pontua } from "../motor/carteira.ts";
import { somaMeses } from "../motor/evolucao.ts";
import { CAMPO, Icone } from "./ui.tsx";

/** Troca o texto do campo sem o cursor pular: ele continua depois dos mesmos `antes` algarismos. */
function repoe(el: HTMLInputElement, novo: string, antes: number) {
  let i = 0;
  for (let n = 0; i < novo.length && n < antes; i++) if (/[\d,-]/.test(novo[i])) n++;
  el.value = novo;
  el.setSelectionRange(i, i);
}

/** Um número escrito à brasileira, com os pontos de milhar postos sozinhos. Com `dinheiro`, completa os centavos ao sair. */
export function CampoNumero({ valor, ao, dinheiro, ...resto }: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "onBlur"> & { valor: string; ao: (v: string) => void; dinheiro?: boolean }) {
  const ponto = useRef<{ casa: number; grupos: boolean }>(undefined); // o ponto que a pessoa digitou e que ainda pode ser de milhar ou a vírgula
  return (
    <input inputMode="decimal" autoComplete="off" {...resto} value={valor} onBlur={() => { ponto.current = undefined; const c = dinheiro ? centavos(valor) : valor; if (c !== valor) ao(c); }}
      onChange={(e) => {
        const el = e.target, { data, inputType } = e.nativeEvent as InputEvent;
        let t = el.value, cursor = el.selectionStart ?? t.length;
        const colado = t.length > 1 && data === t && inputType !== "insertCompositionText"; // o teclado do Android manda junto o que já estava escrito
        const tecla = !colado && /^insert/.test(inputType) ? t[cursor - 1] : "", antes = t.slice(0, cursor - 1), depois = t.slice(cursor);
        if (tecla === "." && (antes + depois).includes(",")) t = antes + depois, cursor--; // uma vírgula só
        else if (tecla === ".") t = `${antes},${depois}`, ponto.current = { casa: antes.replace(/\D/g, "").length, grupos: !!ponto.current };
        else if (tecla === "," || colado || depois) ponto.current = undefined;
        const digitos = t.replace(/\D/g, "");
        if (ponto.current && digitos.length <= ponto.current.casa && !t.includes(",")) ponto.current = undefined; // apagou o ponto
        const novo = ponto.current && /^[\d.,]*$/.test(t) ? comPonto(digitos, ponto.current.casa, ponto.current.grupos) : pontua(t, colado);
        repoe(el, novo, depois ? t.slice(0, cursor).replace(novo.includes(",") ? /[^\d,-]/g : /[^\d-]/g, "").length : Infinity);
        ao(novo);
      }} />
  );
}

const setas = (e: KeyboardEvent<HTMLElement>) => {
  if (!/^Arrow(Up|Down)$/.test(e.key)) return;
  e.preventDefault();
  const opcoes = [...e.currentTarget.querySelectorAll("button")];
  opcoes[(opcoes.indexOf(document.activeElement as HTMLButtonElement) + (e.key === "ArrowDown" ? 1 : opcoes.length - 1)) % opcoes.length].focus();
};

/** Uma lista de escolha que abre numa janela do site. */
export function Lista({ nome, valor, itens, ao, className = CAMPO }: { nome: string; valor: string; itens: { value: string; label: string }[]; ao: (v: string) => void; className?: string }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" role="combobox" aria-label={nome} aria-haspopup="listbox" aria-expanded={aberta} onClick={() => setAberta(true)} className={`lista ${className}`}>
        <span className="truncate">{itens.find((i) => i.value === valor)?.label}</span><Icone nome="abre" className="size-5 shrink-0" />
      </button>
      {/* Fora do formulário: a janela de dentro não herda o rótulo nem o clique de fora. */}
      {createPortal(
        <Modal open={aberta} onOpenChange={setAberta} title={nome} size="lg" className="janela">
          <ul role="listbox" aria-label={nome} onKeyDown={setas} className="grid gap-1">
            {itens.map((i) => <li key={i.value} role="presentation"><button type="button" role="option" aria-selected={i.value === valor} autoFocus={i.value === valor} className="opcao" onClick={() => { ao(i.value); setAberta(false); }}>{i.label}{i.value === valor && <Icone nome="certo" />}</button></li>)}
          </ul>
        </Modal>, document.body)}
    </>
  );
}

const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
/** "31/12/2026" → "2026-12-31". Nada se o dia não existe. */
const lida = (texto: string) => {
  const [, d, m, a] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto) ?? [], iso = `${a}-${m}-${d}`;
  return a && !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso) ? iso : undefined;
};

/** Uma data: dá para escrever ou escolher no calendário do site. `valor` e `ao` em aaaa-mm-dd; vazio enquanto ela não está completa. */
export function CampoData({ nome, valor, ao, min = "1900-01-01", max = "2100-12-31", semRotulo, className = "", campo = CAMPO }: { nome: string; valor: string; ao: (v: string) => void; min?: string; max?: string; semRotulo?: boolean; className?: string; campo?: string }) {
  const id = useId(), ref = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState<string>(); // o que se está escrevendo e ainda não virou data
  const [aberto, setAberto] = useState(false);
  const iso = texto === undefined ? valor : lida(texto), escrito = texto ?? (valor && diaBr(valor));
  useEffect(() => {
    ref.current!.setCustomValidity(!escrito ? "" : !iso ? "Escreva a data assim: 31/12/2026." : iso < min ? `A data começa em ${diaBr(min)}.` : iso > max ? `A data vai até ${diaBr(max)}.` : "");
  }, [escrito, iso, min, max]);
  return (
    <div className={`grid content-start gap-1 font-semibold ${className}`}>
      {!semRotulo && <label id={`${id}-nome`} htmlFor={id}>{nome}</label>}
      <span className="relative grid">
        <input ref={ref} id={id} aria-label={semRotulo ? nome : undefined} inputMode="numeric" autoComplete="off" required placeholder="dd/mm/aaaa" value={escrito} className={`${campo} pr-12`}
          onBlur={() => { if (valor) setTexto(undefined); }}
          onChange={(e) => {
            const el = e.target, antes = el.value.slice(0, el.selectionStart ?? 10).replace(/\D/g, "").length;
            const n = el.value.replace(/\D/g, "").slice(0, 8), novo = [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join("/");
            repoe(el, novo, antes);
            setTexto(novo);
            ao(lida(novo) ?? "");
          }} />
        <button type="button" aria-label="Abrir o calendário" aria-describedby={semRotulo ? undefined : `${id}-nome`} onClick={() => setAberto(true)} className="absolute top-0 right-0 grid h-12 w-12 place-items-center rounded-2xl text-destaque"><Icone nome="calendario" /></button>
      </span>
      {createPortal(
        <Modal open={aberto} onOpenChange={setAberto} title={nome} size="lg" className="janela">
          <Folhinha valor={valor} min={min} max={max} ao={(dia) => { setTexto(undefined); ao(dia); setAberto(false); }} />
        </Modal>, document.body)}
    </div>
  );
}

function Folhinha({ valor, min, max, ao }: { valor: string; min: string; max: string; ao: (dia: string) => void }) {
  const dia = hoje(), perto = (d: string) => (d < min ? min : d > max ? max : d);
  const [mes, setMes] = useState(`${perto(valor || dia).slice(0, 7)}-01`);
  const vai = (n: number) => setMes(`${perto(somaMeses(mes, n)).slice(0, 7)}-01`);
  const dias = Number(somaMeses(`${mes.slice(0, 7)}-31`, 0).slice(8)), antes = new Date(mes).getUTCDay();
  const passo = ([n, rotulo, sinal]: readonly [number, string, string]) => <button key={n} type="button" aria-label={rotulo} onClick={() => vai(n)} className="passo">{sinal}</button>;
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-0.5">
        {([[-12, "Ano anterior", "«"], [-1, "Mês anterior", "‹"]] as const).map(passo)}
        <p aria-live="polite" className="flex-1 text-center text-[0.9375rem] leading-tight font-semibold first-letter:uppercase">{MES.format(new Date(mes))}</p>
        {([[1, "Próximo mês", "›"], [12, "Próximo ano", "»"]] as const).map(passo)}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((s, i) => <span key={i} aria-hidden className="text-sm text-suave">{s}</span>)}
        {Array.from({ length: antes }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: dias }, (_, i) => {
          const d = `${mes.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`;
          return <button key={d} type="button" aria-label={diaBr(d)} aria-pressed={d === valor} aria-current={d === dia ? "date" : undefined} disabled={d < min || d > max} autoFocus={d === valor} onClick={() => ao(d)} className="dia">{i + 1}</button>;
        })}
      </div>
    </div>
  );
}

/** No lugar do balão do aparelho, o aviso de um campo aparece embaixo dele. */
export function avisaNoCampo(e: Event) {
  e.preventDefault();
  const c = e.target as HTMLInputElement, v = c.validity;
  let aviso = c.parentElement!.querySelector<HTMLElement>(":scope > .aviso-campo");
  if (!aviso) {
    aviso = document.createElement("small");
    aviso.className = "aviso-campo";
    aviso.setAttribute("role", "alert");
    c.parentElement!.append(aviso);
    c.addEventListener("input", () => aviso!.remove(), { once: true });
  }
  aviso.textContent = v.valueMissing ? "Preencha este campo." : v.typeMismatch ? "Escreva um e-mail válido, como nome@exemplo.com." : v.patternMismatch ? c.title : v.tooShort ? `Use pelo menos ${c.minLength} caracteres.` : c.validationMessage;
  if (c === c.form?.querySelector(":invalid:not(fieldset)")) c.focus();
}
