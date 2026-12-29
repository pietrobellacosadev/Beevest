# Beevest

Plataforma de inteligência financeira e gestão de investimentos, com tema de abelhas e colmeias.

## Como funciona

- **Market Intelligence**: busca cotações, juros, inflação e fundos em fontes oficiais.
- **Financial Engine**: faz todos os cálculos, com testes automáticos.
- **BeeAI**: lê os números já calculados e explica. Ela nunca faz contas nem recomenda comprar ou vender.

## Andamento

- [x] Base: visual, modo claro e escuro, modo privacidade, aplicativo instalável e testes
- [ ] Minha conta
- [ ] Coleta de dados do mercado
- [ ] Carteiras e movimentações
- [ ] Dashboard, rentabilidade, histórico patrimonial e replay
- [ ] Mercado, indicadores, mapa de calor e favoritos
- [ ] Análise e comparador de ativos
- [ ] Renda fixa, dividendos e calendário
- [ ] Simuladores e score da carteira
- [ ] Notícias e alertas de preço
- [ ] BeeAI: conversa, resumos e explicações
- [ ] BeeAI: radares, notícias da carteira e leitura de documentos

## Tecnologias

TypeScript, React, Tailwind CSS, Motion, [Glisse](https://glisse.kelvinzhang.ca), Vite e Playwright. A hospedagem será na Cloudflare.

## Rodar no computador

Precisa do Node 22.22 ou mais novo. Os testes usam o Google Chrome instalado.

```sh
npm install
npm run dev      # http://localhost:5177
npm run e2e      # compila e testa em tamanho de computador e de celular
```
