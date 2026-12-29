# Beevest

Plataforma de inteligência financeira e gestão de investimentos, com tema de abelhas e colmeias.

## Como funciona

- **Market Intelligence**: busca cotações, juros, inflação e fundos em fontes oficiais.
- **Financial Engine**: faz todos os cálculos, com testes automáticos.
- **BeeAI**: lê os números já calculados e explica. Ela nunca faz contas nem recomenda comprar ou vender.

## Andamento

- [x] Base: visual, modo claro e escuro, modo privacidade, aplicativo instalável e testes
- [x] Minha conta: entrar com o Google, sair e excluir
- [ ] Coleta de dados do mercado
- [ ] Carteiras e movimentações
- [ ] Dashboard, rentabilidade, histórico patrimonial e replay
- [ ] Mercado, indicadores, mapa de calor e favoritos
- [ ] Análise e comparador de ativos
- [ ] Renda fixa, dividendos e calendário
- [ ] Simuladores e score da carteira
- [ ] Notícias e alertas de preço
- [ ] BeeAI: conversa (também num botão flutuante nas outras telas), resumos e explicações
- [ ] BeeAI: radares, notícias da carteira e leitura de documentos

## Tecnologias

TypeScript, React, Tailwind CSS, Motion, [Glisse](https://glisse.kelvinzhang.ca), Vite e Playwright. O servidor é um Worker da Cloudflare com Hono, e o banco é o D1.

## Rodar no computador

Precisa do Node 22.22 ou mais novo. Os testes usam o Google Chrome instalado.

```sh
npm install
npm run dev      # cria o banco deste computador e abre http://localhost:5177
npm run e2e      # compila e testa em tamanho de computador e de celular
```

### Entrar com o Google

O login precisa de uma credencial gratuita do Google. Sem ela, o resto do site funciona e a Minha conta avisa que a entrada ainda não foi configurada.

1. Em [console.cloud.google.com](https://console.cloud.google.com/auth/overview), crie um projeto e preencha a tela de consentimento, com público **Externo**.
2. Em **Público-alvo**, inclua seu e-mail nos usuários de teste. Enquanto o projeto estiver em teste, só quem está nessa lista entra.
3. Em **Clientes**, crie um do tipo **Aplicativo da Web** com este URI de redirecionamento: `http://localhost:5177/api/entrar/volta`. Para o site publicado, inclua outro com o endereço dele e o mesmo final.
4. Copie `.dev.vars.exemplo` para `.dev.vars`, preencha com o ID e a chave secreta do cliente e reinicie o `npm run dev`. Esse arquivo não vai para o Git.

O Beevest guarda nome, e-mail, endereço da foto e o hash de cada acesso, que vale por 30 dias. Excluir a conta apaga tudo.
