// npm run publica: compila e publica o servidor (Worker) e as telas (Pages), com o wrangler já conectado à conta.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

const roda = (comando: string, pasta = ".") => execSync(comando, { cwd: pasta, stdio: "inherit", env: { ...process.env, CLOUDFLARE_ENV: "producao" } });
roda("npm run build");
roda("npx wrangler d1 migrations apply DB --remote --env producao --config wrangler.jsonc");
roda("npx wrangler deploy --keep-vars"); // usa a configuração que o build deixou em .wrangler/deploy; sem --keep-vars, apagaria o que foi posto no painel como texto
rmSync(".wrangler/deploy", { recursive: true }); // ela confundiria o Pages, que tem a dele
roda("npx wrangler pages deploy --branch main --commit-dirty=true", "pages");
