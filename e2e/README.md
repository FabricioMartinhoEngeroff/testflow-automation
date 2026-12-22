# Testes E2E (Playwright)

Simulam um usuário real no navegador contra um ambiente publicado (por padrão o DEV). Não é preciso subir o front nem o backend localmente.

Repositório separado do código do sistema (`apollus-ngx-ivy`, clonado na mesma pasta pai: `../apollus-ngx-ivy`): tem `package.json` e `node_modules` próprios e não depende do Nx/Angular. Cada app tem sua própria pasta, com configuração, login e credenciais separados.

## Uso com IA

- [`AGENTS.md`](AGENTS.md): convenções, comandos e regras para agentes de IA (Claude Code, Copilot, Cursor, Codex). [`CLAUDE.md`](CLAUDE.md) importa esse arquivo.
- [`.claude/settings.json`](.claude/settings.json): permissões do Claude Code. Libera a leitura de `../apollus-ngx-ivy` e bloqueia o acesso a `.env` e `.auth/`.
- [`.claude/skills/novo-teste-e2e`](.claude/skills/novo-teste-e2e/SKILL.md): roteiro para criar o teste de uma tela a partir do código do front.
- [`.mcp.json`](.mcp.json): MCP do Playwright (opcional) para a IA explorar o DEV já logada. Requer ter rodado o login uma vez (`npm run apollus:test -- --project=setup`).

## Estrutura

```
apollus-e2e/
├─ shared/
│  └─ config-base.ts      # config comum: navegador, idioma, trace, sessão
└─ apollus/
   ├─ playwright.config.ts
   ├─ .env.example        # modelo das credenciais deste app
   ├─ support/
   │  └─ login.ts         # login da tela do Apollus
   └─ tests/
      ├─ auth.setup.ts    # login real uma vez (é o teste do login), salva a sessão em apollus/.auth/
      ├─ sessao.spec.ts   # logo após o login: confere que a sessão é reaproveitada
      └─ modulos/         # mesma divisão de apps/apollus/src/app/modulos do apollus-ngx-ivy
```

## Primeira vez

```bash
npm install
npx playwright install chromium
cp apollus/.env.example apollus/.env   # preencha E2E_USUARIO e E2E_SENHA
```

O `.env` não é commitado. No Jenkins, defina `E2E_HOST`, `E2E_USUARIO` e `E2E_SENHA` via Credentials.

## Rodar

```bash
npm run apollus:test                  # todos os testes do Apollus
npm run apollus:test:headed           # vendo o navegador
npm run apollus:test:ui               # modo interativo (passo a passo, time travel)
npm run apollus:last:report           # relatório HTML da última execução
```

Falhas guardam trace, vídeo e screenshot em `apollus/test-results/`. Para abrir: `npx playwright show-trace <arquivo trace.zip>`.

## Jenkins / CI

Pipeline em [`Jenkinsfile`](Jenkinsfile): roda na imagem Docker oficial do Playwright, faz `npm ci` e `npm run apollus:test`.

- Credencial no Jenkins: tipo _Username with password_, id `e2e-apollus-dev` (vira `E2E_USUARIO`/`E2E_SENHA`).
- Com `CI=true`: repete 1 vez cada teste que falhar e gera `apollus/junit.xml` (resultados no Jenkins).
- Relatório HTML e traces das falhas ficam nos artefatos do build. Trace abre em https://trace.playwright.dev.
- A versão da imagem Docker deve ser a mesma do `@playwright/test` no `package.json`: atualizar os dois juntos.

## Novo app (portal EPI, Terceiros, Migração)

Criar `<app>/` na raiz com `playwright.config.ts` (chamando `criarConfig` com o caminho publicado, ex.: `portal-epi/`), `.env.example`, `support/login.ts` e `tests/auth.setup.ts` + `tests/sessao.spec.ts` próprios, e scripts `<app>:test` no `package.json`.

## Usuário de teste

- Deve existir no IAM do ambiente, sem MFA e sem troca obrigatória de senha.
- Use apenas um usuário de teste, nunca um usuário real.
- Idioma do usuário em português: os seletores usam os textos da tela em pt.
