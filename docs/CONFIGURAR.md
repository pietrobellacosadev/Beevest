# Como configurar o Beevest

O site abre sem nenhuma chave. Cada serviço abaixo liga uma parte a mais, e as chaves ficam no `.dev.vars`, que não vai para o Git:

| Serviço | Para que serve | Sem ele |
|---|---|---|
| Google | Entrar com um toque | O botão avisa que não foi configurado |
| Resend | Mandar o código de entrada e os alertas por e-mail | No computador, o código aparece na própria tela |
| Cloudflare Workers AI | A BeeAI | As telas dela mostram os números, sem os textos |

Copie `.dev.vars.exemplo` para `.dev.vars`, preencha o que for usar e reinicie o `npm run dev`.

## Ligar a BeeAI

Ela usa o modelo Gemma 4 26B, do Google, que roda na Cloudflare. O plano gratuito dá 10 mil neurônios por dia, que voltam às 21h de Brasília.

1. Entre em [dash.cloudflare.com](https://dash.cloudflare.com) e copie o **Account ID** para `IA_CONTA`.
2. Em **My Profile > API Tokens**, crie um token com as permissões **Workers AI - Read** e **Workers AI - Edit** e cole em `IA_SEGREDO`.
3. Reinicie o `npm run dev` e abra **BeeAI > Conversa**.

Cada pessoa pode fazer 30 perguntas por dia, contando explicações e documentos. O limite é `POR_DIA`, em `worker/beeai.ts`.

## Entrar com o Google

O login precisa de uma credencial gratuita do Google. Sem ela, o resto do site funciona e o botão do Google avisa que ainda não foi configurado.

1. Em [console.cloud.google.com](https://console.cloud.google.com/auth/overview), crie um projeto e preencha a tela de consentimento, com público **Externo**.
2. Em **Público-alvo**, inclua seu e-mail nos usuários de teste. Enquanto o projeto estiver em teste, só quem está nessa lista entra.
3. Em **Clientes**, crie um do tipo **Aplicativo da Web** com este URI de redirecionamento: `http://localhost:5177/api/google/volta`. Para o site publicado, inclua outro com o endereço dele e o mesmo final.
4. Copie `.dev.vars.exemplo` para `.dev.vars`, preencha com o ID e a chave secreta do cliente e reinicie o `npm run dev`. Esse arquivo não vai para o Git.

## Entrar com e-mail e senha

A pessoa cria a conta com nome, e-mail e senha e confirma um código que chega no e-mail. Para entrar, são a senha e outro código. Pelo Google, nenhum dos dois é pedido.

Sem configurar nada, o `npm run dev` mostra o código na própria tela. Para enviar o e-mail de verdade:

1. Crie uma chave em [resend.com/api-keys](https://resend.com/api-keys) e coloque em `RESEND_SEGREDO`, no `.dev.vars`.
2. O remetente de teste, `onboarding@resend.dev`, só entrega para o e-mail do dono da conta no Resend. Para entregar a qualquer pessoa, confirme um domínio no Resend e troque o `REMETENTE` no `wrangler.jsonc`.

Antes de publicar o site, falta pôr o [Turnstile](https://developers.cloudflare.com/turnstile/) no pedido do código: sem ele, um programa conseguiria gastar os envios do dia.

## Como funcionam os alertas de preço

O alerta olha o preço de fechamento, porque é o que as fontes gratuitas trazem: o que acontece durante o pregão não conta. Cada fechamento novo é conferido uma vez, quando a pessoa abre o site ou de hora em hora, pelo agendamento da Cloudflare (`triggers` no `wrangler.jsonc`). Se houver desdobramento, o valor pedido muda junto.

O aviso aparece no topo do site e, se a pessoa quiser, vai por e-mail, pelo mesmo Resend do código de entrada. Depois de publicar, escreva o endereço do site em `SITE`, dentro de `vars` no `wrangler.jsonc`: é o link do e-mail.

## Dados do mercado

Nenhuma das fontes pede chave. O `npm run coleta` grava no banco deste computador; na primeira vez, peça também o histórico:

```sh
npm run coleta -- --desde=2017       # dez anos, uns quatro minutos
npm run coleta -- --so=b3,indices    # só algumas fontes
```

| Fonte | O que traz |
|---|---|
| `b3` | Fechamento e volume de ações, FIIs, ETFs, BDRs e outros fundos da bolsa |
| `indices` | Ibovespa e IFIX |
| `bancoCentral` | Selic, CDI, poupança, IPCA, IGP-M, dólar, euro e as expectativas do Focus |
| `tesouro` | Preço e taxa dos títulos do Tesouro Direto |
| `binance` | Fechamento das criptomoedas negociadas em real |
| `empresas` | CNPJ e setor de cada empresa da bolsa |
| `fiis` | Valor patrimonial da cota e rendimento de cada mês de FIIs, e valor patrimonial dos Fiagros, informados à CVM |
| `balancos` | Receita, lucro, patrimônio e quantidade de ações, dos balanços entregues à CVM |
| `proventos` | Dividendos, JCP, rendimentos de FIIs e devoluções de capital, por papel, e os desdobramentos, grupamentos e bonificações, da B3 |
| `agenda` | Dias em que o IBGE divulga IPCA, PIB, desemprego, indústria, comércio e serviços |
| `noticias` | Manchetes do InfoMoney, do Money Times, da Exame e do Banco Central: só o título, o endereço e a hora, dos últimos 60 dias |
| `radar` | Os indicadores de todas as ações e FIIs, calculados no fim da coleta para o Radar de oportunidades |

No fim de cada coleta, `coleta/variacoes.sql` calcula quanto cada ativo mudou no dia, na semana (7 dias), no mês (30 dias) e em 12 meses, já descontados os desdobramentos. É o que as cotações e o mapa de calor mostram. A B3 não lista os desdobramentos de BDRs, ETFs e outros fundos: quando o preço deles salta como em um, o período fica sem variação. Em um banco coletado antes desta versão, rode `npm run coleta` uma vez para preencher as variações.

O que saber antes de usar os números:

- O preço da bolsa é o de fechamento, **sem ajuste** por dividendos, desdobramentos e grupamentos.
- O valor de um título do Tesouro é o de venda antes do vencimento.
- O que é claramente erro de preenchimento fica de fora: rendimento de FII negativo ou acima de 20% no mês, e quantidade de ações que não bate com o lucro nem com o patrimônio.

Depois de publicado o site, o GitHub Actions faz a coleta sozinho, de noite e de manhã, e as notícias de hora em hora (`.github/workflows/coleta.yml`). Para ligar, em **Settings > Secrets and variables > Actions** do repositório, crie a variável `CLOUDFLARE_ACCOUNT_ID` e o segredo `CLOUDFLARE_API_TOKEN`, com permissão só de editar o D1. Depois, na aba **Actions**, rode a Coleta à mão uma vez com o ano 2017, para trazer o histórico: o agendamento só busca os últimos dez dias.

Se uma fonte falhar, as outras seguem e o GitHub avisa por e-mail. Cada coleta refaz os últimos dez dias, então uma falha se corrige na seguinte. Com 60 dias sem atividade no repositório, o GitHub desliga o agendamento: ligue de novo na aba **Actions**. Se a coleta ficou parada mais de dez dias, rode-a à mão ali mesmo, com o ano em que parou.

## Publicar

O site ainda não foi publicado. Quando for a hora, com o [wrangler](https://developers.cloudflare.com/workers/wrangler/) já conectado à sua conta:

1. `npx wrangler d1 create beevest` e troque o `database_id` do `wrangler.jsonc` pelo que ele mostrar.
2. `npx wrangler d1 migrations apply DB --remote`.
3. Grave cada chave com `npx wrangler secret put NOME`: `GOOGLE_CLIENTE`, `GOOGLE_SEGREDO`, `RESEND_SEGREDO`, `IA_CONTA` e `IA_SEGREDO`.
4. `npm run build` e `npx wrangler deploy`.
5. Escreva o endereço do site em `SITE`, no `wrangler.jsonc`, inclua-o no cliente do Google e ligue a coleta no GitHub, como está acima.

Antes de abrir para outras pessoas, falta o Turnstile no pedido do código e um domínio confirmado no Resend.

## O que fica guardado

Nome, e-mail, data de criação, o hash de cada acesso, que vale por 30 dias, e, de quem entra pelo Google, o número da conta de lá e o endereço da foto. A senha é embaralhada no aparelho, com PBKDF2, e de novo no servidor: ela mesma nunca é enviada nem guardada. A foto que a pessoa escolhe em **Minha conta** é cortada e reduzida no aparelho dela antes de ser guardada, e vale no lugar da do Google. Um código que não foi usado fica no banco, com o e-mail e o que foi preenchido no cadastro, até alguém pedir outro código depois de passada uma hora. Excluir a conta apaga tudo.

As conversas com a BeeAI ficam guardadas até a pessoa apagar, no máximo 50, e as explicações prontas, por uma semana. PDFs não são guardados.
