import { expect, test, type Download, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { sufixoUnico } from '../../../../../../support/dados';
import { responderConfirmacao } from '../../../../../../support/componentes/confirmacao';
import {
  abrirNovoLtcat,
  MSG_CAMPOS_OBRIGATORIOS,
  preencherObrigatorios,
  salvarLtcat,
} from '../../../../../../support/seguranca/programas-laudos/ltcat';

const TEXTO_FIXO =
  'Adicione, na tabela abaixo, os anexos que deverão constar neste LTCAT. Os anexos serão exibidos na ordem definida abaixo.';
const AREA_DO_ARQUIVO = 'Arraste e solte o arquivo aqui ou clique para pesquisar';
const PERGUNTA_EXCLUIR = 'Deseja realmente excluir este item?';
const MSG_SAIR = 'Existem informações que não foram salvas. Deseja salvá-las antes de sair?';
const MSG_INCLUIDO = 'Registro incluído com sucesso. Para que a ação seja permanentemente salva, clique no botão “Salvar”.';
const MSG_EXCLUIDO = 'Registro excluído com sucesso. Para que a alteração seja permanentemente salva, clique no botão “Salvar”.';
const MSG_ARQUIVO_INVALIDO =
  'Permitido somente arquivos com até 5MB e com extensão .jpg, .jpeg, .png, .doc, .docx ou .pdf. Favor verificar.';
const SEM_REGISTROS = 'Sem registros para listar.';
// "5MB": 5.000.000 bytes entra e 5,1 MiB é recusado. Se o limite é decimal ou 5 MiB ainda é dúvida da EF (5.000.001 entra)
const CINCO_MB = 5_000_000;
const CINCO_VIRGULA_UM_MIB = Math.round(5.1 * 1024 * 1024);

type Arquivo = { name: string; mimeType: string; buffer: Buffer };

const TIPOS: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
  exe: 'application/x-msdownload',
};

/** Arquivo gerado em memória; o conteúdo leva o nome para o download poder ser comparado */
function arquivo(nome: string, extensao: string, tamanho?: number): Arquivo {
  const texto = `E2E ${nome}.${extensao}\n`;
  const buffer = tamanho ? Buffer.alloc(tamanho, texto) : Buffer.from(texto);
  return { name: `${nome}.${extensao}`, mimeType: TIPOS[extensao], buffer };
}

/** O servidor acrescenta um sufixo aleatório ao nome: "relatorio.pdf" vira "relatorio_x1y2z3.pdf" */
function nomeGravado(arquivo: Arquivo) {
  const ponto = arquivo.name.lastIndexOf('.');
  return new RegExp(`${arquivo.name.slice(0, ponto)}_\\w+\\${arquivo.name.slice(ponto)}`);
}

const abaAnexos = (page: Page) => page.getByRole('tabpanel', { name: 'Anexos' });
const modalAnexo = (page: Page) => page.getByRole('dialog');
const botaoDaModal = (page: Page, nome: 'Fechar' | 'Salvar e adicionar outro' | 'Salvar') =>
  modalAnexo(page).getByRole('button', { name: nome, exact: true });
const campoDescricao = (page: Page) => modalAnexo(page).getByRole('textbox', { name: 'Descrição/título', exact: true });
const botaoAdicionar = (page: Page) => abaAnexos(page).getByRole('button', { name: /Adicionar anexo$/ });
const semRegistros = (page: Page) => abaAnexos(page).getByRole('cell', { name: SEM_REGISTROS, exact: true });

function linhasDeAnexo(page: Page) {
  return abaAnexos(page)
    .getByRole('row')
    .filter({ has: page.getByRole('cell') })
    .filter({ hasNotText: SEM_REGISTROS });
}

const linhaDoAnexo = (page: Page, descricao: string) => linhasDeAnexo(page).filter({ hasText: descricao });

// Os ícones do grid não são botões (mat-icon com aria-hidden): o texto deles é o nome do ícone
const icone = (linha: Locator, nome: 'download' | 'open_with' | 'info_outline' | 'edit_outline' | 'delete_outline') =>
  linha.getByText(nome, { exact: true });

/** O tooltip do Material não entra na árvore de acessibilidade: o texto dele é a descrição acessível do ícone */
const textoDoTooltip = (alvo: Locator) =>
  alvo.evaluate((e) =>
    (e.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim(),
  );

async function abrirAbaAnexos(page: Page) {
  await page.getByRole('tab', { name: 'Anexos', exact: true }).click();
  await expect(abaAnexos(page).getByText(TEXTO_FIXO)).toBeVisible();
}

async function abrirInclusao(page: Page) {
  await botaoAdicionar(page).click();
  await expect(modalAnexo(page).getByRole('heading', { name: 'Adicionar anexo', exact: true })).toBeVisible();
}

/** Escolhe o arquivo pela área de arraste (seletor de arquivos do navegador) e espera o upload terminar */
async function anexarArquivo(page: Page, arquivo: Arquivo) {
  const modal = modalAnexo(page);
  const seletor = page.waitForEvent('filechooser');
  await modal.getByText(AREA_DO_ARQUIVO).click();
  // O upload vai direto para o S3 depois de pedir um link assinado; até lá o Salvar fica bloqueado
  const upload = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('amazonaws.com'));
  await (await seletor).setFiles(arquivo);
  expect((await upload).ok()).toBe(true);
  await expect(modal.getByText(AREA_DO_ARQUIVO)).toBeHidden();
  await expect(botaoDaModal(page, 'Salvar')).toBeEnabled();
}

async function anexarRecusado(page: Page, arquivo: Arquivo) {
  const modal = modalAnexo(page);
  const seletor = page.waitForEvent('filechooser');
  await modal.getByText(AREA_DO_ARQUIVO).click();
  await (await seletor).setFiles(arquivo);
  await expect(page.getByText(MSG_ARQUIVO_INVALIDO)).toBeVisible();
  await expect(modal.getByText(AREA_DO_ARQUIVO)).toBeVisible();
  // Espera o aviso sumir para o próximo não se confundir com este
  await expect(page.getByText(MSG_ARQUIVO_INVALIDO)).toBeHidden();
}

/** O "x" ao lado do nome pede confirmação antes de tirar o arquivo */
async function removerArquivo(page: Page) {
  await modalAnexo(page).getByText('clear', { exact: true }).click();
  await responderConfirmacao(page, PERGUNTA_EXCLUIR, 'Excluir');
  await expect(modalAnexo(page).getByText(AREA_DO_ARQUIVO)).toBeVisible();
}

async function incluirAnexo(page: Page, descricao: string, arq: Arquivo) {
  await abrirInclusao(page);
  await anexarArquivo(page, arq);
  await campoDescricao(page).fill(descricao);
  await salvarModal(page);
  await expect(linhaDoAnexo(page, descricao)).toBeVisible();
}

async function abrirEdicao(page: Page, descricao: string) {
  await icone(linhaDoAnexo(page, descricao), 'edit_outline').click();
  await expect(modalAnexo(page).getByRole('heading', { name: 'Visualizar anexo', exact: true })).toBeVisible();
}

async function salvarModal(page: Page) {
  await botaoDaModal(page, 'Salvar').click();
  await expect(modalAnexo(page)).toBeHidden();
}

async function fecharSemSalvar(page: Page) {
  await botaoDaModal(page, 'Fechar').click();
  await responderConfirmacao(page, MSG_SAIR, 'Sair sem salvar');
  await expect(modalAnexo(page)).toBeHidden();
}

async function excluirAnexo(page: Page, descricao: string) {
  await icone(linhaDoAnexo(page, descricao), 'delete_outline').click();
  await responderConfirmacao(page, PERGUNTA_EXCLUIR, 'Excluir');
  await expect(linhaDoAnexo(page, descricao)).toBeHidden();
}

/** Arrasta pela alça "Ordenar" até o meio da linha de destino. O CDK só reconhece o arraste com movimento gradual */
async function arrastarAnexo(page: Page, descricao: string, ateADescricao: string) {
  const alca = await icone(linhaDoAnexo(page, descricao), 'open_with').boundingBox();
  const destino = await linhaDoAnexo(page, ateADescricao).boundingBox();
  if (!alca || !destino) throw new Error('Linha do anexo fora da tela');
  const x = alca.x + alca.width / 2;
  const y = alca.y + alca.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + (destino.y > alca.y ? 5 : -5), { steps: 5 });
  await page.mouse.move(x, destino.y + destino.height / 2, { steps: 20 });
  await page.mouse.up();
  // Tira o mouse da alça: o tooltip "Ordenar" fica por cima do próximo clique
  await page.mouse.move(0, 0);
}

async function baixarAnexo(page: Page, descricao: string): Promise<Download> {
  const download = page.waitForEvent('download');
  await icone(linhaDoAnexo(page, descricao), 'download').click();
  return download;
}

async function conferirDownload(page: Page, descricao: string, arq: Arquivo) {
  const download = await baixarAnexo(page, descricao);
  expect(download.suggestedFilename()).toMatch(nomeGravado(arq));
  expect((await readFile(await download.path())).equals(arq.buffer)).toBe(true);
}

/** Cada linha começa pela descrição: confere a ordem inteira do grid */
async function conferirOrdem(page: Page, descricoes: string[]) {
  await expect(linhasDeAnexo(page)).toHaveText(descricoes.map((d) => new RegExp(`^\\s*${d}\\s`)));
}

async function novoLtcatNaAbaAnexos(page: Page, sufixo: string) {
  await abrirNovoLtcat({ page });
  await preencherObrigatorios(page, { condicoes: `E2E Anexos ${sufixo}` });
  await abrirAbaAnexos(page);
}

async function recarregarNaAbaAnexos(page: Page) {
  await page.reload();
  await abrirAbaAnexos(page);
}

/** LTCAT salvo com um anexo PDF por descrição */
async function ltcatSalvoComAnexos(page: Page, sufixo: string, descricoes: string[]) {
  await novoLtcatNaAbaAnexos(page, sufixo);
  for (const descricao of descricoes) await incluirAnexo(page, descricao, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
  await salvarLtcat(page);
  return page.url();
}

const descricoesDoTeste = (sufixo: string, letras: string[]) => letras.map((l) => `E2E Anexo ${l} ${sufixo}`);

test.describe('Segurança - LTCAT - Cadastro - Anexos', () => {
  test('TST1121, 1123, 1124, 1125, 1126, 1200 - Estado inicial da aba e da modal de inclusão', async ({ page }) => {
    await abrirNovoLtcat({ page });
    const modal = modalAnexo(page);

    await test.step('Aba visível, sem a aba Metodologia', async () => {
      await expect(page.getByRole('tab', { name: 'Anexos', exact: true })).toBeVisible();
      await expect(page.getByRole('tab', { name: 'Metodologia', exact: true })).toHaveCount(0);
    });

    await test.step('Texto fixo, botão Adicionar anexo e grid vazio', async () => {
      await abrirAbaAnexos(page);
      await expect(botaoAdicionar(page)).toBeEnabled();
      // "Anexo" é o título da coluna do grid: não existe subtítulo separado
      await expect(abaAnexos(page).getByRole('columnheader', { name: 'Anexo', exact: true })).toBeVisible();
      await expect(semRegistros(page)).toBeVisible();
    });

    await test.step('Modal Adicionar anexo vazia', async () => {
      await abrirInclusao(page);
      await expect(modal.getByText(AREA_DO_ARQUIVO)).toBeVisible();
      await expect(campoDescricao(page)).toHaveValue('');
      for (const botao of ['Fechar', 'Salvar e adicionar outro', 'Salvar'] as const) {
        await expect(botaoDaModal(page, botao)).toBeEnabled();
      }
    });

    await test.step('Fechar sem alterar fecha direto e o grid continua vazio', async () => {
      await botaoDaModal(page, 'Fechar').click();
      await expect(modal).toBeHidden();
      await expect(semRegistros(page)).toBeVisible();
    });
  });

  test('TST1127, 1128, 1133, 1134, 1149, 1150, 1151, 1167, 1173, 1183, 1192, 1193, 1194, 1195, 1196, 1199 - Incluir PDF, salvar o LTCAT e baixar o mesmo arquivo', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    const descricao = `E2E Anexo ${sufixo}`;
    const pdf = arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf');
    await novoLtcatNaAbaAnexos(page, sufixo);

    await test.step('Incluir: o grid traz descrição e nome do arquivo', async () => {
      await abrirInclusao(page);
      await anexarArquivo(page, pdf);
      await expect(modalAnexo(page).getByText(nomeGravado(pdf))).toBeVisible();
      await campoDescricao(page).fill(descricao);
      await salvarModal(page);

      const linha = linhaDoAnexo(page, descricao);
      await expect(linha.getByRole('cell', { name: descricao, exact: true })).toBeVisible();
      await expect(linha.getByText(nomeGravado(pdf))).toBeVisible();
      await expect(icone(linha, 'download')).toHaveAccessibleDescription('Download');
    });

    await test.step('Salvar o LTCAT e recarregar: o anexo continua', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      await expect(linhasDeAnexo(page)).toHaveCount(1);
      await expect(linhaDoAnexo(page, descricao).getByText(nomeGravado(pdf))).toBeVisible();
    });

    await test.step('Download traz o mesmo conteúdo enviado', async () => {
      await conferirDownload(page, descricao, pdf);
    });
  });

  // Divergência da EF: a mensagem aparece no upload do arquivo e o Salvar da modal não mostra nenhuma
  test('SEM-ID - Salvar da modal mostra a mensagem de inclusão [info_salvar]', async ({ page }) => {
    const sufixo = sufixoUnico();
    await novoLtcatNaAbaAnexos(page, sufixo);
    await abrirInclusao(page);
    await anexarArquivo(page, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
    await campoDescricao(page).fill(`E2E Anexo ${sufixo}`);
    // O upload mostra a mesma mensagem: espera ela aparecer e sumir para não confundir com a do Salvar
    await expect(page.getByText(MSG_INCLUIDO).first()).toBeVisible();
    await expect(page.getByText(MSG_INCLUIDO)).toHaveCount(0);

    await botaoDaModal(page, 'Salvar').click();

    await expect(page.getByText(MSG_INCLUIDO)).toBeVisible();
  });

  test('TST1143, 1144, 1181, 1182 - Sem arquivo, sem descrição ou sem os dois, Salvar e "Salvar e adicionar outro" avisam e não incluem', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    await novoLtcatNaAbaAnexos(page, sufixo);
    await abrirInclusao(page);

    const tentarSalvar = async () => {
      for (const botao of ['Salvar', 'Salvar e adicionar outro'] as const) {
        await botaoDaModal(page, botao).click();
        await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeVisible();
        await expect(modalAnexo(page).getByRole('heading', { name: 'Adicionar anexo', exact: true })).toBeVisible();
        await expect(page.getByText(MSG_CAMPOS_OBRIGATORIOS)).toBeHidden();
      }
    };

    await test.step('Sem arquivo e sem descrição', tentarSalvar);

    await test.step('Só com descrição', async () => {
      await campoDescricao(page).fill(`E2E Anexo ${sufixo}`);
      await tentarSalvar();
    });

    await test.step('Só com arquivo', async () => {
      await campoDescricao(page).fill('');
      await anexarArquivo(page, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
      await tentarSalvar();
    });

    await test.step('Nada foi incluído', async () => {
      await fecharSemSalvar(page);
      await expect(semRegistros(page)).toBeVisible();
    });
  });

  test('TST1135, 1136, 1137, 1163 - Aceita jpg, jpeg, png, doc, docx, pdf e arquivo de exatamente 5 MB', async ({ page }) => {
    // Sete uploads, um deles de 5 MB (cerca de 11 s): não cabe nos 60 s padrão
    test.setTimeout(180_000);
    const sufixo = sufixoUnico().toLowerCase();
    const aceitos = [
      ...['jpg', 'jpeg', 'png', 'doc', 'docx', 'pdf'].map((ext) => arquivo(`e2e-${sufixo}-${ext}`, ext)),
      arquivo(`e2e-${sufixo}-5mb`, 'pdf', CINCO_MB),
    ];
    await novoLtcatNaAbaAnexos(page, sufixo);

    for (const arq of aceitos) {
      await test.step(`${arq.name} (${arq.buffer.length} bytes)`, async () => {
        await incluirAnexo(page, `E2E Anexo ${arq.name}`, arq);
        await expect(linhaDoAnexo(page, `E2E Anexo ${arq.name}`).getByText(nomeGravado(arq))).toBeVisible();
      });
    }
    await expect(linhasDeAnexo(page)).toHaveCount(aceitos.length);
  });

  test('TST1138, 1139, 1140 - Recusa arquivo acima de 5 MB, .exe, .zip e .xlsx, e aceita só um arquivo por vez', async ({ page }) => {
    const sufixo = sufixoUnico().toLowerCase();
    await novoLtcatNaAbaAnexos(page, sufixo);
    await abrirInclusao(page);

    await test.step('O seletor de arquivos aceita só um', async () => {
      const seletor = page.waitForEvent('filechooser');
      await modalAnexo(page).getByText(AREA_DO_ARQUIVO).click();
      const escolha = await seletor;
      expect(escolha.isMultiple()).toBe(false);
    });

    const recusados = [
      arquivo(`e2e-${sufixo}-5-1mib`, 'pdf', CINCO_VIRGULA_UM_MIB),
      arquivo(`e2e-${sufixo}`, 'exe'),
      arquivo(`e2e-${sufixo}`, 'zip'),
      arquivo(`e2e-${sufixo}`, 'xlsx'),
    ];
    for (const arq of recusados) {
      await test.step(`${arq.name} (${arq.buffer.length} bytes)`, () => anexarRecusado(page, arq));
    }

    await test.step('Nada foi anexado: Fechar sai direto e o grid continua vazio', async () => {
      await botaoDaModal(page, 'Fechar').click();
      await expect(modalAnexo(page)).toBeHidden();
      await expect(semRegistros(page)).toBeVisible();
    });
  });

  test('TST1145, 1146, 1147, 1148 - Descrição com 500 caracteres, acentos, símbolos e quebra de linha grava; o 501º não entra', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    const inicio = `E2E ${sufixo} acentuação ÁÉÍÓÚ ç ã õ ü`;
    const texto = `${inicio}\nsímbolos & % $ # @ ! ? ( ) / "aspas" 'apóstrofo' ºª\nterceira linha `.padEnd(500, 'x');
    await novoLtcatNaAbaAnexos(page, sufixo);

    await test.step('Digitar 501 caracteres fica nos 500', async () => {
      await abrirInclusao(page);
      await anexarArquivo(page, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
      await campoDescricao(page).fill(`${texto}Z`);
      await expect(campoDescricao(page)).toHaveValue(texto);
      await salvarModal(page);
    });

    await test.step('Salvar o LTCAT e recarregar: a descrição volta igual, com as quebras de linha', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      await abrirEdicao(page, inicio);
      await expect(campoDescricao(page)).toHaveValue(texto);
    });
  });

  test('TST1157, 1159, 1178, 1184, 1185, 1198, 1201, 1235 - "Salvar e adicionar outro" limpa a modal; três anexos na ordem, dois com o mesmo nome de arquivo', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    const descricoes = descricoesDoTeste(sufixo, ['A', 'B', 'C']);
    const mesmoNome = arquivo(`e2e-${sufixo.toLowerCase()}-igual`, 'pdf');
    const arquivos = [mesmoNome, mesmoNome, arquivo(`e2e-${sufixo.toLowerCase()}-outro`, 'docx')];
    await novoLtcatNaAbaAnexos(page, sufixo);
    await abrirInclusao(page);

    for (const [i, descricao] of descricoes.entries()) {
      await test.step(`Incluir ${descricao}`, async () => {
        await anexarArquivo(page, arquivos[i]);
        await campoDescricao(page).fill(descricao);
        await expect(botaoDaModal(page, 'Salvar e adicionar outro')).toBeEnabled();
        await botaoDaModal(page, 'Salvar e adicionar outro').click();
        await expect(modalAnexo(page).getByText(AREA_DO_ARQUIVO)).toBeVisible();
        await expect(campoDescricao(page)).toHaveValue('');
        await expect(modalAnexo(page).getByRole('heading', { name: 'Adicionar anexo', exact: true })).toBeVisible();
      });
    }

    await test.step('Fechar a modal limpa sai direto; o grid tem os três na ordem de inclusão', async () => {
      await botaoDaModal(page, 'Fechar').click();
      await expect(modalAnexo(page)).toBeHidden();
      await conferirOrdem(page, descricoes);
      const [a, b] = await Promise.all(descricoes.slice(0, 2).map((d) => linhaDoAnexo(page, d).getByText(nomeGravado(mesmoNome)).innerText()));
      expect(a.trim()).not.toBe(b.trim());
    });

    await test.step('Salvar o LTCAT e recarregar mantém os três', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      await conferirOrdem(page, descricoes);
    });
  });

  test('TST1129, 1152, 1153, 1154, 1155, 1179, 1186, 1187, 1188, 1209, 1210, 1211 - Editar descrição e arquivo de um anexo salvo', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    const [original] = descricoesDoTeste(sufixo, ['original']);
    const editada = `E2E Anexo editado ${sufixo}`;
    const novo = arquivo(`e2e-${sufixo.toLowerCase()}-novo`, 'pdf');
    await ltcatSalvoComAnexos(page, sufixo, [original]);

    await test.step('Visualizar anexo abre preenchido, sem "Salvar e adicionar outro" e com Salvar bloqueado', async () => {
      await expect(icone(linhaDoAnexo(page, original), 'edit_outline')).toHaveAccessibleDescription('Editar');
      await abrirEdicao(page, original);
      await expect(campoDescricao(page)).toHaveValue(original);
      await expect(modalAnexo(page).getByText(new RegExp(`e2e-${sufixo.toLowerCase()}_\\w+\\.pdf`))).toBeVisible();
      await expect(botaoDaModal(page, 'Salvar e adicionar outro')).toHaveCount(0);
      await expect(botaoDaModal(page, 'Salvar')).toBeDisabled();
    });

    await test.step('Alterar habilita o Salvar; trocar descrição e arquivo', async () => {
      await campoDescricao(page).fill(editada);
      await expect(botaoDaModal(page, 'Salvar')).toBeEnabled();
      await removerArquivo(page);
      await anexarArquivo(page, novo);
      await salvarModal(page);
      await expect(linhaDoAnexo(page, original)).toBeHidden();
      await expect(linhaDoAnexo(page, editada).getByText(nomeGravado(novo))).toBeVisible();
    });

    await test.step('Salvar o LTCAT e recarregar: fica a edição e o download é o arquivo novo', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      await expect(linhasDeAnexo(page)).toHaveCount(1);
      await expect(linhaDoAnexo(page, editada).getByText(nomeGravado(novo))).toBeVisible();
      await conferirDownload(page, editada, novo);
    });
  });

  test('TST1141, 1142, 1165 - Remover o arquivo e escolher outro antes de salvar grava só o segundo', async ({ page }) => {
    const sufixo = sufixoUnico().toLowerCase();
    const descricao = `E2E Anexo ${sufixo}`;
    const primeiro = arquivo(`e2e-${sufixo}-primeiro`, 'pdf');
    const segundo = arquivo(`e2e-${sufixo}-segundo`, 'png');
    await novoLtcatNaAbaAnexos(page, sufixo);

    await abrirInclusao(page);
    await anexarArquivo(page, primeiro);
    await removerArquivo(page);
    await anexarArquivo(page, segundo);
    await campoDescricao(page).fill(descricao);
    await salvarModal(page);
    await salvarLtcat(page);
    await recarregarNaAbaAnexos(page);

    await expect(linhaDoAnexo(page, descricao).getByText(nomeGravado(primeiro))).toHaveCount(0);
    await conferirDownload(page, descricao, segundo);
  });

  test('TST1180 - Fechar uma inclusão preenchida pergunta e não inclui o anexo', async ({ page }) => {
    const sufixo = sufixoUnico().toLowerCase();
    await novoLtcatNaAbaAnexos(page, sufixo);

    await abrirInclusao(page);
    await anexarArquivo(page, arquivo(`e2e-${sufixo}`, 'pdf'));
    await campoDescricao(page).fill(`E2E Anexo ${sufixo}`);
    await fecharSemSalvar(page);

    await expect(semRegistros(page)).toBeVisible();
  });

  test('TST1156, 1174, 1228, 1234 - Fechar uma edição com descrição e arquivo trocados mantém os antigos', async ({ page }) => {
    const sufixo = sufixoUnico().toLowerCase();
    const [descricao] = descricoesDoTeste(sufixo, ['original']);
    const original = arquivo(`e2e-${sufixo}`, 'pdf');
    await ltcatSalvoComAnexos(page, sufixo, [descricao]);

    await abrirEdicao(page, descricao);
    await campoDescricao(page).fill(`E2E Anexo descartado ${sufixo}`);
    await removerArquivo(page);
    await anexarArquivo(page, arquivo(`e2e-${sufixo}-descartado`, 'pdf'));
    await fecharSemSalvar(page);

    // Nada ficou pendente: o Salvar do LTCAT continua bloqueado
    await expect(page.getByRole('button', { name: 'Salvar', exact: true })).toBeDisabled();
    await recarregarNaAbaAnexos(page);
    await expect(linhasDeAnexo(page)).toHaveCount(1);
    await conferirDownload(page, descricao, original);
  });

  test('TST1161, 1212, 1213, 1214, 1216, 1217, 1218, 1219, 1220, 1221 - Excluir: Fechar mantém, Excluir remove, e o grid vazio aceita incluir de novo', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    const [a, b, c, d] = descricoesDoTeste(sufixo, ['A', 'B', 'C', 'D']);
    await ltcatSalvoComAnexos(page, sufixo, [a, b, c]);

    await test.step('Fechar na confirmação mantém o anexo', async () => {
      await expect(icone(linhaDoAnexo(page, a), 'delete_outline')).toHaveAccessibleDescription('Excluir');
      await icone(linhaDoAnexo(page, a), 'delete_outline').click();
      await responderConfirmacao(page, PERGUNTA_EXCLUIR, 'Fechar');
      await conferirOrdem(page, [a, b, c]);
    });

    await test.step('Excluir remove e avisa', async () => {
      await excluirAnexo(page, b);
      await expect(page.getByText(MSG_EXCLUIDO)).toBeVisible();
      await conferirOrdem(page, [a, c]);
    });

    await test.step('Salvar o LTCAT e recarregar: o excluído não volta', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      await conferirOrdem(page, [a, c]);
    });

    await test.step('Excluir todos deixa o grid vazio e permite incluir de novo', async () => {
      await excluirAnexo(page, a);
      await excluirAnexo(page, c);
      await expect(semRegistros(page)).toBeVisible();
      await incluirAnexo(page, d, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      await conferirOrdem(page, [d]);
    });
  });

  test('TST1158, 1160, 1202, 1203, 1204, 1205, 1236 - A ordem definida no arraste permanece após salvar em outra aba e reabrir', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    const [a, b, c] = descricoesDoTeste(sufixo, ['A', 'B', 'C']);
    await novoLtcatNaAbaAnexos(page, sufixo);
    for (const descricao of [a, b, c]) await incluirAnexo(page, descricao, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
    await conferirOrdem(page, [a, b, c]);
    await expect(icone(linhaDoAnexo(page, a), 'open_with')).toHaveAccessibleDescription('Ordenar');

    await test.step('Reordenar duas vezes', async () => {
      await arrastarAnexo(page, c, a);
      await conferirOrdem(page, [c, a, b]);
      await arrastarAnexo(page, b, a);
      await conferirOrdem(page, [c, b, a]);
    });

    await test.step('Salvar pela aba Configurações e reabrir', async () => {
      await page.getByRole('tab', { name: 'Configurações', exact: true }).click();
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      await conferirOrdem(page, [c, b, a]);
    });
  });

  test('TST1229 - Excluir depois de reordenar mantém a ordem dos outros', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [a, b, c] = descricoesDoTeste(sufixo, ['A', 'B', 'C']);
    await ltcatSalvoComAnexos(page, sufixo, [a, b, c]);

    await arrastarAnexo(page, c, a);
    await excluirAnexo(page, a);
    await conferirOrdem(page, [c, b]);
    await salvarLtcat(page);
    await recarregarNaAbaAnexos(page);

    await conferirOrdem(page, [c, b]);
  });

  test('TST1168, 1207, 1231, 1232 - Incluir, editar e reordenar sem salvar e sair pelo Voltar descarta tudo', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [a, b, c, d] = descricoesDoTeste(sufixo, ['A', 'B', 'C', 'D']);
    const editada = `E2E Anexo A editado ${sufixo}`;
    const endereco = await ltcatSalvoComAnexos(page, sufixo, [a, b, c]);

    await test.step('Incluir, editar e reordenar sem salvar o LTCAT', async () => {
      await incluirAnexo(page, d, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
      await abrirEdicao(page, a);
      await campoDescricao(page).fill(editada);
      await salvarModal(page);
      await arrastarAnexo(page, c, editada);
      await conferirOrdem(page, [c, editada, b, d]);
    });

    await test.step('Voltar pergunta e Sair sem salvar descarta', async () => {
      await page.getByRole('button', { name: 'Voltar', exact: true }).click();
      await responderConfirmacao(page, MSG_SAIR, 'Sair sem salvar');
      await expect(page).not.toHaveURL(/cadastro/);

      await page.goto(endereco);
      await abrirAbaAnexos(page);
      await conferirOrdem(page, [a, b, c]);
    });
  });

  test('TST1189, 1190, 1191, 1222, 1223, 1224, 1225, 1226 - Revisor mostra criação; após editar, a revisão muda e a criação não', async ({
    page,
  }) => {
    const sufixo = sufixoUnico();
    const [descricao] = descricoesDoTeste(sufixo, ['revisor']);
    const editada = `E2E Anexo revisor editado ${sufixo}`;
    // A tela mostra a data com vírgula antes da hora (a EF pede "dd/mm/aaaa hh:mm:ss")
    const DATA = String.raw`\d{2}/\d{2}/\d{4}, \d{2}:\d{2}:\d{2}`;
    await novoLtcatNaAbaAnexos(page, sufixo);
    await incluirAnexo(page, descricao, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));

    let criacao = '';
    await test.step('Sem edição: só os dados da criação, revisão com hífen', async () => {
      const tooltip = await textoDoTooltip(icone(linhaDoAnexo(page, descricao), 'info_outline'));
      expect(tooltip).toMatch(new RegExp(`^Criado por: .+\\s+Data da criação: ${DATA}\\s+Revisado por: -\\s+Data da revisão: -$`));
      criacao = tooltip.split(/\s+Revisado por/)[0];
    });

    let depoisDaEdicao = '';
    await test.step('Após editar: a revisão ganha usuário e data, a criação fica igual', async () => {
      await abrirEdicao(page, descricao);
      await campoDescricao(page).fill(editada);
      await salvarModal(page);
      depoisDaEdicao = await textoDoTooltip(icone(linhaDoAnexo(page, editada), 'info_outline'));
      expect(depoisDaEdicao.startsWith(criacao)).toBe(true);
      expect(depoisDaEdicao).toMatch(new RegExp(`Revisado por: (?!-).+\\s+Data da revisão: ${DATA}$`));
    });

    await test.step('Salvar o LTCAT e recarregar mantém o revisor', async () => {
      await salvarLtcat(page);
      await recarregarNaAbaAnexos(page);
      expect(await textoDoTooltip(icone(linhaDoAnexo(page, editada), 'info_outline'))).toBe(depoisDaEdicao);
    });
  });

  test('TST1169, 1227 - Clique duplo em Salvar inclui um anexo só', async ({ page }) => {
    const sufixo = sufixoUnico();
    const [descricao] = descricoesDoTeste(sufixo, ['duplo']);
    await novoLtcatNaAbaAnexos(page, sufixo);

    await abrirInclusao(page);
    await anexarArquivo(page, arquivo(`e2e-${sufixo.toLowerCase()}`, 'pdf'));
    await campoDescricao(page).fill(descricao);
    await botaoDaModal(page, 'Salvar').dblclick();
    await expect(modalAnexo(page)).toBeHidden();
    await expect(linhasDeAnexo(page)).toHaveCount(1);

    await salvarLtcat(page);
    await recarregarNaAbaAnexos(page);
    await expect(linhasDeAnexo(page)).toHaveCount(1);
  });
});
