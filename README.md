# Beevest

Plataforma de inteligência financeira e gestão de investimentos, com tema de abelhas e colmeias.

## Como funciona

- **Market Intelligence**: busca cotações, juros, inflação e fundos em fontes oficiais.
- **Financial Engine**: faz todos os cálculos, com testes automáticos.
- **BeeAI**: lê os números já calculados e explica. Ela nunca faz contas nem recomenda comprar ou vender.

## Andamento

- [x] Base: visual, modo claro e escuro, modo privacidade, aplicativo instalável e testes
- [x] Minha conta: cadastro com senha e código no e-mail, entrada com o Google, foto, sair e excluir
- [ ] Coleta de dados do mercado
- [ ] Carteiras e movimentações
- [ ] Dashboard, rentabilidade, histórico patrimonial e replay
- [ ] Mercado, indicadores, mapa de calor e favoritos
- [ ] Análise e comparador de ativos
- [ ] Renda fixa, dividendos e calendário
- [ ] Simuladores e score da carteira
- [ ] Notícias e alertas de preço
- [ ] BeeAI: conversa (no computador, também num botão flutuante nas outras telas), resumos e explicações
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

O login precisa de uma credencial gratuita do Google. Sem ela, o resto do site funciona e o botão do Google avisa que ainda não foi configurado.

1. Em [console.cloud.google.com](https://console.cloud.google.com/auth/overview), crie um projeto e preencha a tela de consentimento, com público **Externo**.
2. Em **Público-alvo**, inclua seu e-mail nos usuários de teste. Enquanto o projeto estiver em teste, só quem está nessa lista entra.
3. Em **Clientes**, crie um do tipo **Aplicativo da Web** com este URI de redirecionamento: `http://localhost:5177/api/google/volta`. Para o site publicado, inclua outro com o endereço dele e o mesmo final.
4. Copie `.dev.vars.exemplo` para `.dev.vars`, preencha com o ID e a chave secreta do cliente e reinicie o `npm run dev`. Esse arquivo não vai para o Git.

### Entrar com e-mail e senha

A pessoa cria a conta com nome, e-mail e senha e confirma um código que chega no e-mail. Para entrar, são a senha e outro código. Pelo Google, nenhum dos dois é pedido.

Sem configurar nada, o `npm run dev` mostra o código na própria tela. Para enviar o e-mail de verdade:

1. Crie uma chave em [resend.com/api-keys](https://resend.com/api-keys) e coloque em `RESEND_SEGREDO`, no `.dev.vars`.
2. O remetente de teste, `onboarding@resend.dev`, só entrega para o e-mail do dono da conta no Resend. Para entregar a qualquer pessoa, confirme um domínio no Resend e troque o `REMETENTE` no `wrangler.jsonc`.

Antes de publicar o site, falta pôr o [Turnstile](https://developers.cloudflare.com/turnstile/) no pedido do código: sem ele, um programa conseguiria gastar os envios do dia.

### O que fica guardado

Nome, e-mail, data de criação, o hash de cada acesso, que vale por 30 dias, e, de quem entra pelo Google, o número da conta de lá e o endereço da foto. A senha é embaralhada no aparelho, com PBKDF2, e de novo no servidor: ela mesma nunca é enviada nem guardada. A foto que a pessoa escolhe em **Minha conta** é cortada e reduzida no aparelho dela antes de ser guardada, e vale no lugar da do Google. Um código que não foi usado fica no banco, com o e-mail e o que foi preenchido no cadastro, até alguém pedir outro código depois de passada uma hora. Excluir a conta apaga tudo.
