import { expect, test, type Page } from '@playwright/test';
import { gerarPng, sufixoUnico } from '../../../../../../support/dados';
import { abrirNovoLtcat, preencherObrigatorios, salvarLtcat } from '../../../../../../support/seguranca/programas-laudos/ltcat';

const MSG_ACIMA_10MB = 'O tamanho da conclusão não pode ultrapassar 10 MB. Favor verificar.';
const MSG_SALVO = 'Registro salvo com sucesso';
// ~5 MB em disco; no editor a imagem vira base64 e conta ~6,45 MB: uma cabe nos 10 MB, duas passam
const IMAGEM_DE_5MB = { largura: 1300, altura: 1300 };

const abaConclusao = (page: Page) => page.getByRole('tabpanel', { name: 'Conclusão' });
const editor = (page: Page) => abaConclusao(page).getByRole('textbox', { name: /^Editor de Texto Valioso/ });
const imagens = (page: Page) => editor(page).getByRole('img');
const contador = (page: Page) => abaConclusao(page).getByText(/\d+\.\d{2} MB de 10 MB/);
const botaoSalvar = (page: Page) => page.getByRole('button', { name: 'Salvar', exact: true });

async function abrirAbaConclusao(page: Page) {
  await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
  await expect(editor(page)).toBeVisible();
}

async function novoLtcatNaAbaConclusao(page: Page, sufixo: string) {
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: `E2E Conclusão ${sufixo}` });
  await abrirAbaConclusao(page);
}

async function recarregarNaAbaConclusao(page: Page) {
  await page.reload();
  await abrirAbaConclusao(page);
}

/** Digita no fim do que já existe */
async function digitarConclusao(page: Page, texto: string) {
  await editor(page).click();
  await editor(page).press('Control+End');
  await editor(page).pressSequentially(texto);
}

/** Seleciona tudo e digita por cima, como o usuário faz para trocar o texto */
async function substituirConclusao(page: Page, texto: string) {
  await editor(page).click();
  await editor(page).press('Control+A');
  if (texto) await editor(page).pressSequentially(texto);
  else await editor(page).press('Delete');
}

/** Salva e espera o Salvar bloquear de novo: só então não há nada pendente e um novo salvamento é outro salvamento */
async function salvarConclusao(page: Page) {
  await salvarLtcat(page);
  await expect(botaoSalvar(page)).toBeDisabled();
}

/**
 * "Carregar imagem do computador" fica em "Exibir mais itens". Insere num parágrafo novo no fim:
 * com uma imagem selecionada, o próximo upload a substituiria. Recebe o total esperado: logo após salvar o LTCAT
 * o editor recarrega e as imagens somem por um instante, então contar antes do upload não é confiável
 */
async function inserirImagem(page: Page, nome: string, png: Buffer, totalDepois: number) {
  await editor(page).click();
  await editor(page).press('Control+End');
  await editor(page).press('Enter');
  // Com conteúdo grande, o contador avisa que o editor só sincroniza ao perder o foco, e o clique que tira o foco
  // não chega ao botão da barra. Sai do editor antes, clicando no contador
  await contador(page).click();
  await abaConclusao(page).getByRole('button', { name: 'Exibir mais itens', exact: true }).click();
  const seletor = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Carregar imagem do computador', exact: true }).click();
  await (await seletor).setFiles({ name: nome, mimeType: 'image/png', buffer: png });
  await expect(imagens(page)).toHaveCount(totalDepois);
  // Sai do editor de novo: com conteúdo grande, o contador e o formulário só se atualizam quando o foco sai
  await contador(page).click();
}

/** Valor do contador ("6.45 MB de 10 MB"). Ele se atualiza um pouco depois da imagem aparecer: use com expect.poll */
async function megabytes(page: Page) {
  return Number((await contador(page).innerText()).match(/[\d.]+/)?.[0]);
}

test.describe('Segurança - LTCAT - Cadastro - Conclusão', () => {
  test('TST1343, 1344, 1354, 1355, 1359, 1360, 1373, 1375 - Texto digitado com acentos, símbolos e emoji volta idêntico ao salvar, sair e reabrir', async ({ page }) => {
    const sufixo = sufixoUnico();
    const texto = `E2E ${sufixo} Ação, coração, pé, avô, à, ü, ñ, Ç !@#$%&*()-_=+[]{};:'",.<>/?\\|~^° ™ © ® ½ ∑ ≥ ≤ → ∞ µ 漢字 😀`;
    await novoLtcatNaAbaConclusao(page, sufixo);

    await test.step('Digitar e clicar direto em Salvar', async () => {
      await digitarConclusao(page, texto);
      await expect(editor(page)).toHaveText(texto);
      await salvarLtcat(page);
    });

    await test.step('Sair para a lista e reabrir', async () => {
      const url = page.url();
      await page.goto('seguranca/programas-laudos/ltcat');
      await expect(page.getByRole('heading', { name: 'Lista de LTCATs', exact: true })).toBeVisible();
      await page.goto(url);
      await abrirAbaConclusao(page);
      await expect(editor(page)).toHaveText(texto);
    });
  });

  test('TST1346, 1376, 1378 - Vale sempre a última versão salva, inclusive a conclusão apagada', async ({ page }) => {
    const sufixo = sufixoUnico();
    const versoes = [1, 2, 3].map((n) => `E2E Conclusão versão ${n} ${sufixo}`);
    await novoLtcatNaAbaConclusao(page, sufixo);
    await digitarConclusao(page, versoes[0]);
    await salvarConclusao(page);

    await test.step('Alterar e salvar duas vezes seguidas: fica a última', async () => {
      for (const versao of versoes.slice(1)) {
        await substituirConclusao(page, versao);
        await salvarConclusao(page);
      }
      await recarregarNaAbaConclusao(page);
      await expect(editor(page)).toHaveText(versoes[2]);
    });

    await test.step('Apagar tudo e salvar: volta vazia', async () => {
      await substituirConclusao(page, '');
      await salvarConclusao(page);
      await recarregarNaAbaConclusao(page);
      await expect(editor(page)).toHaveText('');
      await expect(contador(page)).toContainText('0.00 MB de 10 MB');
    });
  });

  test('TST1364, 1365, 1371 - Até 10 MB salva; acima avisa e não grava a imagem a mais', async ({ page }) => {
    // Duas imagens de 5 MB: cada upload e cada salvamento passam de 10 s, mais do que cabe nos 60 s padrão
    test.setTimeout(180_000);
    const sufixo = sufixoUnico();
    await novoLtcatNaAbaConclusao(page, sufixo);

    await test.step('Texto e uma imagem de 5 MB ficam abaixo de 10 MB e salvam', async () => {
      await digitarConclusao(page, `E2E Conclusão com imagem ${sufixo}`);
      await inserirImagem(page, 'e2e-5mb-a.png', gerarPng(IMAGEM_DE_5MB.largura, IMAGEM_DE_5MB.altura), 1);
      await expect.poll(() => megabytes(page)).toBeGreaterThan(5);
      expect(await megabytes(page)).toBeLessThanOrEqual(10);
      await salvarConclusao(page);
    });

    await test.step('A segunda imagem passa de 10 MB: Salvar avisa', async () => {
      await inserirImagem(page, 'e2e-5mb-b.png', gerarPng(IMAGEM_DE_5MB.largura, IMAGEM_DE_5MB.altura), 2);
      await expect.poll(() => megabytes(page)).toBeGreaterThan(10);
      await botaoSalvar(page).click();
      await expect(page.getByText(MSG_ACIMA_10MB)).toBeVisible();
      await expect(page.getByText(MSG_SALVO)).toBeHidden();
    });

    await test.step('Ao recarregar continua só a primeira imagem', async () => {
      await recarregarNaAbaConclusao(page);
      await expect(imagens(page)).toHaveCount(1);
      await expect(editor(page)).toContainText(`E2E Conclusão com imagem ${sufixo}`);
    });
  });
});
