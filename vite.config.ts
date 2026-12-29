import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defineConfig, type Plugin } from "vite";
import { Flor } from "./src/Colmeia.tsx";
import { Logo } from "./src/Logo.tsx";

const TOQUE = 'matchMedia("(pointer: coarse)").matches';
/** O que o glisse não deixa escolher, [como está, como fica]: no celular ele travava a abertura, ensaiando escondido a barra e desenhando o brilho das bordas no triplo do tamanho; e o leitor de tela lia dois botões em inglês. */
const TROCAS = [
  ["const quiet = () => document.hidden ||", `const quiet = () => document.hidden || ${TOQUE} ||`],
  ["edge, Math.min(devicePixelRatio || 1, 3));", `edge, Math.min(devicePixelRatio || 1, ${TOQUE} ? 1.5 : 3));`],
  ['"aria-label": "Show options"', '"aria-label": "Mostrar opções"'],
  ['cross ? "Close"', 'cross ? "Fechar"'],
];
const ajustaGlisse: Plugin = {
  name: "ajusta-glisse",
  enforce: "pre",
  config: () => ({ optimizeDeps: { exclude: ["glisse"] } }), // pré-compilado, ele não passaria pelo transform
  transform(codigo, id) {
    if (!/glisse\/dist\/index\.js/.test(id)) return;
    for (const [de, para] of TROCAS) {
      if (codigo.split(de).length !== 2) this.error(`O glisse mudou por dentro: reveja "${de}" no vite.config.ts.`);
      codigo = codigo.replace(de, para);
    }
    return { code: codigo, map: null };
  },
};

/** A logo e a flor do início já vão no index.html, no lugar exato em que o programa as desenha: em celular fraco a abelha se monta enquanto ele ainda está abrindo. */
const abertura: Plugin = {
  name: "abertura",
  transformIndexHtml: (html) => html.replace("<!--logo-->", () => renderToStaticMarkup(createElement(Logo, { className: "h-[min(2.75rem,14vw)]" }))).replace("<!--flor-->", () => renderToStaticMarkup(createElement(Flor))),
};

export default defineConfig({
  plugins: [ajustaGlisse, abertura, react(), tailwindcss(), cloudflare()],
  server: { port: 5177, strictPort: true, watch: { ignored: ["**/playwright-report/**", "**/test-results/**"] } }, // os testes não recarregam a página aberta,
  preview: { port: 4177, strictPort: true },
});
