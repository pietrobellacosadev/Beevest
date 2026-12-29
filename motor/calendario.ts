import { soma } from "./evolucao.ts";

const FIXOS: [dia: string, nome: string, desde?: number][] = [
  ["01-01", "Confraternização Universal"], ["04-21", "Tiradentes"], ["05-01", "Dia do Trabalho"], ["09-07", "Independência do Brasil"], ["10-12", "Nossa Senhora Aparecida"],
  ["11-02", "Finados"], ["11-15", "Proclamação da República"], ["11-20", "Dia da Consciência Negra", 2024], ["12-25", "Natal"],
];
/** O domingo de Páscoa, pelo algoritmo de Meeus. */
export function pascoa(ano: number) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30,
    l = (32 + 2 * e + 2 * (c >> 2) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return `${ano}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
}
const guardados = new Map<number, Map<string, string>>();
/** Os feriados nacionais dos bancos, que são os do CDI: dia → nome. */
export function feriados(ano: number) {
  let deles = guardados.get(ano);
  if (!deles) {
    const p = pascoa(ano);
    guardados.set(ano, (deles = new Map([...FIXOS.filter(([, , desde = 0]) => ano >= desde).map(([dia, nome]): [string, string] => [`${ano}-${dia}`, nome]), [soma(p, -48), "Carnaval"], [soma(p, -47), "Carnaval"], [soma(p, -2), "Sexta-feira Santa"], [soma(p, 60), "Corpus Christi"]])));
  }
  return deles;
}
export const util = (dia: string) => new Date(dia).getUTCDay() % 6 !== 0 && !feriados(+dia.slice(0, 4)).has(dia);
/** Quantos dias úteis há de um dia até antes do outro. */
export function uteis(de: string, ate: string) {
  let n = 0;
  for (let d = de; d < ate; d = soma(d, 1)) if (util(d)) n++;
  return n;
}
/** Os dias de semana em que a bolsa não abre: os feriados, a véspera de Natal e o último dia útil do ano. */
export function semPregao(ano: number): [string, string][] {
  let ultimo = `${ano}-12-31`;
  while (!util(ultimo)) ultimo = soma(ultimo, -1);
  return [...feriados(ano), [`${ano}-12-24`, "Véspera de Natal"] as [string, string], [ultimo, "Último dia útil do ano"] as [string, string]].filter(([d]) => new Date(d).getUTCDay() % 6 !== 0).sort(([a], [b]) => (a < b ? -1 : 1));
}

/** O segundo dia de cada reunião do Copom, quando sai a nova Selic, às 18h30. O Banco Central publica o ano seguinte em junho. */
// shortcut: as datas são escritas à mão, uma vez por ano; as de 2028 saem em junho de 2027.
export const COPOM = ["2027-01-27", "2027-03-17", "2027-04-28", "2027-06-16", "2027-08-04", "2027-09-22", "2027-10-27", "2027-12-08"];
