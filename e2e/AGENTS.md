# AGENTS.md

Guia para agentes de IA (Claude Code, Copilot, Cursor, Codex etc.) que trabalham neste repositório. Leia inteiro antes de criar ou alterar testes.

## O que é este repositório

Testes **E2E com Playwright** que simulam um usuário real no navegador contra um **ambiente publicado** (por padrão o DEV: `https://apollus.dev.apollusehs.com.br`). Não é preciso subir front nem backend localmente.

- Linguagem do código, nomes, comentários, títulos de teste e mensagens de commit: **português**.
- TypeScript `strict`, sem build (`noEmit`): o Playwright executa os `.ts` direto.
- Não depende de Nx/Angular: `package.json` e `node_modules` próprios.

## Repositório do front: `apollus-ngx-ivy`

O código da aplicação Angular testada fica **na mesma pasta pai deste repositório**, em `../apollus-ngx-ivy` (ex.: `C:\R\apollus-ngx-ivy`). Ele é a fonte de verdade para rotas, rótulos e textos de tela. Consulte-o antes de escrever um teste. **Só leia esse repositório, nunca o altere** a partir daqui.

- Monorepo Nx + **Angular 14** (NgModules + RxJS) + Angular Material + `@ngx-translate`. O `CLAUDE.md` dele descreve as convenções do front.
- Apps: `apps/apollus` (principal, publicado em `/apollus/`), `apps/apollusepi`, `apps/apollusterceiros`, `apps/apollusmigracao`. Componentes compartilhados em `libs/core`.
- **Não confundir** `apollus-ngx-ivy/apps/apollus-e2e` (Cypress antigo, abandonado) com este repositório.

### Como achar as informações de uma tela no front

| Preciso de | Onde procurar em `../apollus-ngx-ivy` |
| --- | --- |
| URL da tela | `apps/apollus/src/app/paginas/aplicacao/aplicacao.routing.ts` (ex.: `cadastro`) → `apps/apollus/src/app/modulos/<modulo>/<modulo>.routing.ts` (ex.: `pessoa`) → `telas/.../<tela>.routing.ts`. Resultado: `page.goto('cadastro/pessoa')` |
| Rótulos dos campos, botões e abas | Template `.html` da tela: `<mat-label>{{ 'label.matricula' \| translate }}</mat-label>` |
| Texto exibido em português | Chave correspondente em `apps/apollus/src/assets/i18n/pt.json` (ex.: `label.matricula` → `"Matrícula"`) |
| Mensagens de sucesso/erro | Também no `pt.json` (ex.: `registro_salvo_com_sucesso` → `"Registro salvo com sucesso."`) |
| Comportamento de formulário/listagem | Classes base `libs/core/src/lib/herancas` (`Cadastro2<T>`, `Lista2<T, K>`) |

Comportamentos do front que afetam os testes:

- **Formulário recriado após carregar** (`Cadastro2`): o que foi digitado logo ao abrir a tela pode ser descartado. Use o padrão `expect(async () => { ... }).toPass()` de `pessoa.spec.ts`, que repete o preenchimento até o valor permanecer.
- **Listagens guardam o último filtro do usuário** (`EstadosListagensService`): sempre sobrescreva o filtro antes de procurar um registro, nunca suponha a listagem limpa.
- **Rótulos dos níveis de hierarquia (H1, H2…) mudam por empresa**: ex.: H1 = "Região" no tenant APOLLUS. Use regex ancorada (`/^Região/`) e um comentário explicando.
- As telas **não têm `data-testid`**. Os seletores se baseiam em papel e nome acessível (texto em pt). Se for indispensável adicionar um `data-testid` no front, proponha a mudança ao usuário em vez de fazê-la.

## Comandos

```bash
npm install
npx playwright install chromium
cp apollus/.env.example apollus/.env        # o usuário preenche E2E_USUARIO e E2E_SENHA

npm run typecheck                            # tsc, sem emitir: rodar após qualquer alteração
npm run apollus:test                         # todos os testes do Apollus (headless)
npm run apollus:test -- pessoa.spec.ts       # um arquivo (filtro por regex do caminho)
npm run apollus:test -- -g "cadastra uma pessoa"   # por título
npm run apollus:test -- --last-failed        # só os que falharam na última execução
npm run apollus:test -- pessoa.spec.ts --repeat-each=3   # checar instabilidade (flaky)
npm run apollus:last:report                  # relatório HTML (abre servidor, bloqueia o terminal)
```

Agentes: rode sempre em modo headless. `apollus:test:ui`, `apollus:test:headed`, `--debug` e `show-report` abrem janelas ou servidores e bloqueiam o terminal, então só os use se o usuário pedir.

O projeto `setup` (login) sempre roda antes, por dependência. Rodar um único arquivo já faz o login.

## Arquitetura

```
shared/config-base.ts         criarConfig(): config comum (navegador, pt-BR, America/Sao_Paulo, trace, projetos)
apollus/
  playwright.config.ts        criarConfig({ pasta: __dirname, caminho: 'apollus/' })
  .env / .env.example         E2E_HOST, E2E_USUARIO, E2E_SENHA (o .env NÃO é commitado)
  support/login.ts            credenciais() e fazerLogin()
  support/dados.ts            sufixoUnico(), gerarCpf(): geradores de dados de teste
  tests/auth.setup.ts         login real (é o próprio teste do login), salva a sessão em apollus/.auth/usuario.json
  tests/sessao.spec.ts        confere que a sessão salva é reaproveitada
  tests/modulos/<modulo>/     mesma divisão de apps/apollus/src/app/modulos do apollus-ngx-ivy
```

Projetos Playwright, em sequência: `setup` → `sessao` → `logado`. Todos os testes em `tests/modulos/**` caem no `logado` e **já começam autenticados** via `storageState`: não faça login dentro deles.

- `baseURL` termina com barra (`https://.../apollus/`). Use **caminhos relativos sem barra inicial**: `page.goto('cadastro/pessoa')`. Com `'/cadastro/pessoa'` o caminho `/apollus/` se perde.
- A empresa (tenant) vem do subdomínio do `E2E_HOST` (`apollus.dev...` → APOLLUS).
- `workers: 1` e `fullyParallel: false`: a base do DEV é compartilhada. Não altere isso sem os testes criarem dados totalmente isolados.
- No CI (`CI=true`): 1 retry e relatório JUnit em `apollus/junit.xml`.

## Como escrever testes

Use `apollus/tests/modulos/cadastro/pessoa.spec.ts` como modelo.

**Organização**
- Arquivo em `apollus/tests/modulos/<modulo>/<tela>.spec.ts`, espelhando a pasta do módulo no front.
- `test.describe('<Módulo> - <Tela>', ...)` e títulos de teste descrevendo o comportamento em português (`'cadastra uma pessoa ativa'`).
- Separe os blocos da tela (abas, seções, salvar, conferir) com `test.step('...')`, porque aparecem no relatório e no trace.
- Cada teste é independente: cria os próprios dados e não depende da ordem nem de outro teste.
- Código reaproveitável de um app vai em `apollus/support/`. O que serve a todos os apps vai em `shared/`. Só extraia um helper quando houver um segundo uso real.
- Antes de criar um helper, procure em `support/` e nos outros specs se a ação já existe.
- Usado em um spec: fica nele. Em outra aba da mesma tela: `support/<modulo>/<tela>.ts`. Em outra tela com o mesmo componente: `support/componentes/`.
- Compartilhe ações, não testes: cada tela tem o próprio spec, com a EF e os IDs dela.

**Teste limpo**
- Um conceito por teste: cada teste prova uma regra de negócio. Vários `expect` são aceitos se provam a mesma regra.
- O título diz a regra. Se precisar de "e" para ligar duas ações, avalie dividir em dois testes.
- Siga a ordem: preparar os dados, agir, conferir. Evite repetir esse ciclo no mesmo teste.
- `test.step` organiza as etapas de um fluxo; não serve para juntar testes diferentes.
- Passou de 40 linhas: revise. Só divida se houver mais de um conceito.
- O teste conta o que acontece; seletores e detalhes técnicos ficam nos helpers.
- O nome do helper conta a ação inteira (`excluirAnexo`). Não crie helper que só renomeia um clique.
- Ao dividir um teste, mantenha cada ID TST no teste que o prova. Não remova cobertura.

**Seletores (em ordem de preferência)**
1. `page.getByRole(papel, { name: 'Texto', exact: true })`: `textbox`, `button`, `tab`, `combobox`, `option`, `row`, `dialog`, `checkbox`…
2. `getByLabel` / `getByText` / `getByPlaceholder` quando não houver papel adequado.
3. Encadeie a partir de um contêiner para desambiguar: `page.getByRole('dialog').getByRole('button', { name: 'Sim' })`.
- **Proibido**: seletores CSS/XPath, classes do Material (`.mat-*`, `.cdk-*`), ids gerados pelo Angular (`mat-input-3`), `nth()` sem necessidade e índices fixos.
- Use `exact: true` por padrão. Quando o nome acessível tiver sufixo variável (asterisco de obrigatório, nível de hierarquia), use regex ancorada (`/^Região/`).
- Textos vêm do `pt.json` do front. Confira lá em vez de adivinhar.

**Esperas e asserções**
- Só asserções web-first, que esperam sozinhas: `await expect(locator).toBeVisible()`, `toHaveValue`, `toHaveURL`, `toHaveText`.
- Não use `page.waitForTimeout()`, `waitForLoadState('networkidle')` nem `setTimeout`. A única exceção é dentro de um `toPass()` para contornar um comportamento conhecido da tela, com comentário.
- Não aumente timeouts globais para "consertar" um teste. Primeiro entenda a causa.
- Termine cada fluxo conferindo o resultado visível ao usuário (mensagem de sucesso, registro na listagem), não só o clique.

**Dados de teste**
- Base compartilhada: todo registro criado leva prefixo `E2E` + `sufixoUnico()` (ex.: `E2E Pessoa ${sufixo}`) para não colidir e ser identificável.
- Documentos com validação (CPF etc.): gere valores válidos (`gerarCpf()`). Novos geradores vão em `support/dados.ts`.
- Nunca use dados de pessoas reais. Nunca apague ou altere registros que o próprio teste não criou.
- Datas fixas no formato da tela (`'01/01/2024'`, locale pt-BR).

**Comentários**
- Explique o **porquê** de passos não óbvios (regra de negócio, comportamento estranho da tela), como em `pessoa.spec.ts`. Não comente o que o código já diz.

## Diagnóstico de falhas

1. Leia a saída do reporter `list` (mensagem e linha do erro).
2. Abra `apollus/test-results/<pasta-do-teste>/error-context.md`. Ele traz o snapshot de acessibilidade da página no momento da falha e é a forma mais rápida de ver os papéis e nomes reais dos elementos.
3. Na mesma pasta ficam `test-failed-*.png` (screenshot), `video.webm` e `trace.zip`. O trace pode ser aberto pelo usuário com `npx playwright show-trace <trace.zip>` ou em https://trace.playwright.dev.
4. Ficou parado em `/login` no `setup`: credencial errada, usuário bloqueado, MFA ou troca obrigatória de senha. Avise o usuário, porque não se corrige no código.
5. Confirme o comportamento no front (`../apollus-ngx-ivy`) antes de mudar o seletor. Se o front mudou de verdade, ajuste o teste. Se parece um bug do sistema, relate ao usuário em vez de adaptar o teste ao bug.

## Segurança

- **Nunca** leia, imprima, registre ou commite `apollus/.env`, nem nada em `**/.auth/` (cookies e tokens de sessão).
- Nunca coloque usuário, senha ou token no código, em comentários ou em logs. Credenciais só via `process.env` (`credenciais()` em `support/login.ts`).
- Use somente o usuário de teste (sem MFA, idioma pt). Nunca um usuário real.
- Os testes rodam contra o DEV compartilhado. Não crie testes que excluam dados em massa, alterem configurações globais da empresa ou disparem integrações externas sem combinar com o usuário.

## Manutenção

- **Versão do Playwright**: `@playwright/test` no `package.json` e a imagem `mcr.microsoft.com/playwright:vX.Y.Z-noble` no `Jenkinsfile` precisam ter **a mesma versão**. Atualize os dois juntos.
- **Versão do Node**: 24, a que vem na imagem do Playwright usada no Jenkins. Fica registrada em `engines` (`package.json`), `.nvmrc` e na major do `@types/node`. Não use APIs de Node mais novo. Se a imagem mudar de Node, atualize os três.
- **Novo app** (Portal EPI, Terceiros, Migração): crie `<app>/` na raiz com `playwright.config.ts` (`criarConfig({ pasta: __dirname, caminho: '<caminho-publicado>/' })`), `.env.example`, `support/login.ts`, `tests/auth.setup.ts`, `tests/sessao.spec.ts`, scripts `<app>:test*` no `package.json` e um stage no `Jenkinsfile`. Siga o README.
- Novas variáveis de ambiente: documente no `.env.example` do app e no README, e configure no Jenkins via Credentials.

## Antes de concluir uma tarefa

- [ ] `npm run typecheck` sem erros.
- [ ] O teste novo ou alterado passa: `npm run apollus:test -- <arquivo>`. Para teste novo, rode também com `--repeat-each=3` para detectar instabilidade.
- [ ] Nenhum `waitForTimeout` solto, seletor CSS ou credencial no código.
- [ ] Dados criados com prefixo `E2E` + `sufixoUnico()`.
- [ ] Cada teste prova um conceito, e o título diz qual.
- [ ] Nenhum helper duplicado de `support/` ou de outro spec.
- [ ] README atualizado se mudou estrutura, comando ou variável de ambiente.
- [ ] Se não deu para rodar o teste (sem `.env`, ambiente fora do ar), diga isso claramente em vez de afirmar que funciona.
