# CLAUDE.md

As instruções do projeto ficam em `AGENTS.md`, compartilhado com outras ferramentas de IA. Edite lá, não aqui.

@AGENTS.md

## Específico do Claude Code

- **Repositório do front**: `.claude/settings.json` libera a leitura de `../apollus-ngx-ivy` (`additionalDirectories`) e bloqueia a edição dele. Para buscar rotas, templates e `pt.json`, use Grep/Glob/Read direto nesse caminho.
- **Skill `novo-teste-e2e`** (`.claude/skills/novo-teste-e2e/`): passo a passo para criar o teste de uma tela, do front até o teste rodando. Use ao receber pedidos como "crie um teste para a tela X".
- **MCP do Playwright** (`.mcp.json`, opcional): navegador controlado pela IA para explorar o DEV e descobrir papéis e nomes acessíveis reais. Ele abre já logado com `apollus/.auth/usuario.json`, que só existe depois de rodar `npm run apollus:test -- --project=setup` ao menos uma vez. Use-o para explorar a tela. O teste final continua sendo escrito em `tests/` e validado com `npm run apollus:test`.
- Preferências pessoais, que não vão para o git: `CLAUDE.local.md` e `.claude/settings.local.json`.
