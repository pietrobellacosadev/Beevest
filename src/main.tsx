import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./aplicativo.ts";
import { avisaNoCampo } from "./campos.tsx";
import { Site } from "./Site.tsx";

document.addEventListener("invalid", avisaNoCampo, true); // não sobe pela árvore: só na descida
createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
      <LazyMotion features={domAnimation} strict>
        <BrowserRouter useTransitions={false}>{/* com a transição, o campo que mora no endereço perde letras de quem digita depressa */}
          <Site />
        </BrowserRouter>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
);
