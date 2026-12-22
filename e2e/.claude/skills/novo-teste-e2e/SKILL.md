---
name: novo-teste-e2e
description: Cria um teste E2E Playwright para uma tela do Apollus, levantando rota, rótulos e textos no front (../apollus-ngx-ivy) e validando o teste rodando. Use quando pedirem para criar, escrever ou cobrir com teste E2E uma tela, fluxo ou funcionalidade do Apollus.
---

# Novo teste E2E de tela do Apollus

Siga as convenções do `AGENTS.md`. Modelo de referência: `apollus/tests/modulos/cadastro/pessoa.spec.ts`.

## 1. Entender o pedido

Confirme a tela e o fluxo: o que o usuário faz (cadastrar, editar, filtrar, aprovar…) e qual resultado prova que funcionou. Se o fluxo for ambíguo (quais campos preencher, qual resultado conferir), pergunte antes de escrever.

## 2. Levantar a tela no front (`../apollus-ngx-ivy`, somente leitura)

1. **Rota**: localize o módulo em `apps/apollus/src/app/paginas/aplicacao/aplicacao.routing.ts`, siga o `loadChildren` para `apps/apollus/src/app/modulos/<modulo>/<modulo>.routing.ts` e depois para o `*.routing.ts` da tela. Monte o caminho relativo (`'cadastro/pessoa'`). Anote os guards (`canActivate`): o usuário de teste precisa ter a permissão.
2. **Template**: leia os `.html` da tela e dos subcomponentes (abas, seções). Liste campos (`mat-label`), botões, abas e modais na ordem do fluxo.
3. **Textos**: traduza cada chave (`'label.xxx' | translate`) pelo `apps/apollus/src/assets/i18n/pt.json`. Inclua as mensagens de sucesso, confirmação e validação.
4. **Regras**: no `.ts` da tela, veja campos obrigatórios (`Validators.required`), valores padrão, confirmações (`AplsModalService`) e se estende `Cadastro2`/`Lista2` (formulário recriado e filtro persistido, veja o `AGENTS.md`).

## 3. (Opcional) Explorar no navegador

Se o MCP do Playwright estiver disponível e a sessão já existir (`apollus/.auth/usuario.json`), navegue até `https://apollus.dev.apollusehs.com.br/apollus/<rota>` e use o snapshot de acessibilidade para confirmar os papéis e nomes reais. Não salve dados pelo MCP: a exploração serve só para descobrir seletores.

## 4. Escrever o teste

- Arquivo: `apollus/tests/modulos/<modulo>/<tela>.spec.ts`.
- Estrutura:

```ts
import { expect, test } from '@playwright/test';
import { sufixoUnico } from '../../../support/dados';

test.describe('<Módulo> - <Tela>', () => {
  test('<comportamento em português>', async ({ page }) => {
    const sufixo = sufixoUnico();

    await page.goto('<modulo>/<tela>');

    await test.step('<seção>', async () => {
      await page.getByRole('textbox', { name: '<Rótulo do pt.json>', exact: true }).fill(`E2E ${sufixo}`);
    });

    await test.step('Salvar', async () => {
      await page.getByRole('button', { name: 'Salvar', exact: true }).click();
      await expect(page.getByText('Registro salvo com sucesso.')).toBeVisible();
    });
  });
});
```

- Já começa logado: não faça login.
- Seletores por papel + nome acessível, dados com `E2E` + `sufixoUnico()`, só asserções web-first, comentários só para o porquê. Detalhes no `AGENTS.md`.
- Termine conferindo o resultado visível (mensagem, registro na listagem, valor persistido ao reabrir).

## 5. Validar

1. `npm run typecheck`
2. `npm run apollus:test -- <tela>.spec.ts`
3. Se falhar, leia `apollus/test-results/<pasta-do-teste>/error-context.md` (snapshot da página na falha), corrija e rode de novo. Não use `waitForTimeout` nem aumente timeouts para mascarar o problema.
4. Quando passar: `npm run apollus:test -- <tela>.spec.ts --repeat-each=3` para detectar instabilidade.
5. Se não for possível rodar (sem `apollus/.env`, DEV fora do ar, usuário sem permissão), diga isso explicitamente ao usuário. Nunca dê o teste como validado sem ter rodado.

## 6. Entregar

Resuma ao usuário: rota coberta, fluxo testado, dados que o teste cria no DEV, resultado das execuções e qualquer comportamento estranho do front encontrado no caminho, que pode ser um bug.
