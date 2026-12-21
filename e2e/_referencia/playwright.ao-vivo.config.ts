import { defineConfig } from "@playwright/test"
import base from "./playwright.config"

// Demonstração ao vivo: navegador na tela, ações mais lentas para acompanhar e, no fim, o relatório com vídeo abre sozinho.
// Escolha os testes na linha de comando (arquivo e/ou -g). Pausa entre ações com SLOWMO=<ms> (padrão 600).
//   npx playwright test -c playwright.ao-vivo.config.ts specs/seguranca/programas-e-laudos/ltcat/referencias-responsavel-tecnico.spec.ts -g "TST665|TST650"
const slowMo = Number(process.env.SLOWMO ?? 600)

export default defineConfig({
  ...base,
  outputDir: "ao-vivo/resultados",
  reporter: [["list"], ["html", { open: "always", outputFolder: "ao-vivo/relatorio", port: 9325 }]],
  retries: 0,
  workers: 1,
  use: {
    ...base.use,
    headless: false,
    trace: "on",
    screenshot: "on",
    video: { mode: "on", size: { width: 1280, height: 720 } },
    viewport: { width: 1280, height: 720 },
    launchOptions: { slowMo },
  },
  // o timeout de 60s do project ltcat não comporta o slowMo
  projects: base.projects!.filter((p) => p.name === "ltcat").map((p) => ({ ...p, timeout: 300000 })),
})
