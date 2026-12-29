import type { NomeDoIcone } from "./ui.tsx";

type Area = { para: string; nome: string; icone: NomeDoIcone; frase: string; funcoes: string[] };
/** As áreas do menu e o que cada uma reúne. */
export const AREAS: Area[] = [
  { para: "/carteira", nome: "Carteira", icone: "carteira", frase: "Tudo o que você investe, separado do seu jeito.", funcoes: ["Minhas carteiras", "Movimentações", "Rentabilidade", "Dividendos", "Renda fixa", "Histórico patrimonial", "Replay financeiro", "Score da carteira", "Carteira virtual"] },
  { para: "/mercado", nome: "Mercado", icone: "mercado", frase: "Cotações, indicadores e notícias em um lugar só.", funcoes: ["Cotações", "Mapa de calor", "Indicadores econômicos", "Análise de ativos", "Comparador", "Favoritos", "Notícias", "Alertas de preço"] },
  { para: "/planejar", nome: "Planejar", icone: "planejar", frase: "Veja aonde seus aportes podem chegar.", funcoes: ["Simulador de investimentos", "Renda passiva", "Calendário financeiro"] },
  { para: "/beeai", nome: "BeeAI", icone: "beeai", frase: "A abelha lê os números que o sistema calculou e explica para você.", funcoes: ["Conversa", "Resumo diário", "Relatório semanal", "Análise de ações", "Análise de FIIs", "Radar de oportunidades", "Radar de riscos", "Notícias da carteira", "Leitura de documentos", "Educação financeira"] },
];
