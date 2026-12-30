import { expect, test, type Locator, type Page } from '@playwright/test';
import { escolherOpcao, escolherPrimeiraOpcao } from '../../componentes/selecao';

// Massa base fixa da base E2E
export const LTCAT_MINIMO = {
  regiao: '71 - 71-CURITIBA',
  dataBase: '01/10/2026',
  vigencia: { inicio: '01/10/2026', fim: '31/10/2026' },
  avaliacao: 'Avaliação E2E',
};
const RESPONSAVEL_DA_REVISAO = /Ataíde Soares Pina/;

export const MSG_CAMPOS_OBRIGATORIOS = 'Existem um ou mais campos obrigatórios que não foram preenchidos.';
export const PERGUNTA_EXCLUIR = 'Deseja realmente excluir este item?';
export const MSG_SAIR = 'Existem informações que não foram salvas. Deseja salvá-las antes de sair?';
const SEM_REGISTROS = 'Sem registros para listar.';

export type CampoObrigatorio =
  | 'Responsável técnico'
  | 'Modelo de documento'
  | 'Vigência do laudo'
  | 'Avaliação realizada em'
  | 'Condições operacionais';

/** Linhas de dados de um grid do cadastro: o grid vazio tem uma linha só com "Sem registros para listar." */
export function linhasDoGrid(area: Locator) {
  return area.getByRole('row').filter({ has: area.page().getByRole('cell') }).filter({ hasNotText: SEM_REGISTROS });
}

/** O tooltip do Material não entra na árvore de acessibilidade: o texto dele é a descrição acessível do elemento */
export function textoDoTooltip(alvo: Locator) {
  return alvo.evaluate((e) =>
    (e.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim(),
  );
}

export async function abrirNovoLtcat({ page }: { page: Page }) {
  await page.goto('seguranca/programas-laudos/ltcat/cadastro');
  await expect(page.getByRole('heading', { name: 'Cadastro de LTCAT', exact: true })).toBeVisible();
}

export function cabecalho(page: Page) {
  return {
    regiao: page.getByRole('combobox', { name: /^Região/ }),
    unidade: page.getByRole('combobox', { name: /^Unidade/ }),
    setor: page.getByRole('combobox', { name: /^Setor/ }),
    ghe: page.getByRole('combobox', { name: /^GHE/ }),
    dataBase: page.getByRole('textbox', { name: 'Data base', exact: true }),
  };
}

export function camposReferencias(page: Page) {
  return {
    responsavelTecnico: page.getByRole('combobox', { name: /^Responsável técnico/ }),
    art: page.getByRole('textbox', { name: 'ART', exact: true }),
    avaliacaoRealizadaEm: page.getByRole('textbox', { name: /Avaliação das condições ambientais/ }),
    condicoesOperacionais: page.getByRole('textbox', { name: /Condições operacionais/ }),
    modeloDocumento: page.getByRole('combobox', { name: /^Modelo de documento/ }),
    vigenciaInicio: page.getByRole('textbox', { name: 'Vigência do laudo', exact: true }),
    vigenciaFim: page.getByRole('textbox', { name: 'Fim', exact: true }),
  };
}

/** Preenche o mínimo para o LTCAT salvar: cabeçalho, obrigatórios de Referências e o exigido em Configurações */
export async function preencherObrigatorios(page: Page, { condicoes, exceto }: { condicoes: string; exceto?: CampoObrigatorio }) {
  const topo = cabecalho(page);
  const c = camposReferencias(page);
  const preencher = (campo: CampoObrigatorio) => campo !== exceto;

  await test.step('Identificação', async () => {
    await escolherOpcao(page, topo.regiao, LTCAT_MINIMO.regiao);
    await topo.dataBase.fill(LTCAT_MINIMO.dataBase);
  });

  await test.step('Aba Referências: obrigatórios', async () => {
    if (preencher('Responsável técnico')) await escolherPrimeiraOpcao(page, c.responsavelTecnico);
    if (preencher('Modelo de documento')) await escolherPrimeiraOpcao(page, c.modeloDocumento);
    if (preencher('Vigência do laudo')) {
      await c.vigenciaInicio.fill(LTCAT_MINIMO.vigencia.inicio);
      await c.vigenciaFim.fill(LTCAT_MINIMO.vigencia.fim);
    }
    if (preencher('Avaliação realizada em')) await c.avaliacaoRealizadaEm.fill(LTCAT_MINIMO.avaliacao);
    if (preencher('Condições operacionais')) await c.condicoesOperacionais.fill(condicoes);
  });

  await test.step('Aba Configurações: obrigatórios', async () => {
    // Num LTCAT novo não vem nenhuma descrição de atividades nem fator de troca, e sem eles não salva
    await page.getByRole('tab', { name: 'Configurações', exact: true }).click();
    await page.getByRole('checkbox', { name: /^GHE\b/ }).check();
    // O círculo do Material cobre o input e intercepta o clique: clica no rótulo
    const q5 = page.getByRole('radio', { name: /^q5\b/ });
    await page.getByRole('radiogroup').filter({ has: q5 }).getByText('q5', { exact: true }).click();
    await expect(q5).toBeChecked();
    await page.getByRole('tab', { name: 'Referências', exact: true }).click();
  });
}

export async function salvarLtcat(page: Page) {
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Registro salvo com sucesso')).toBeVisible();
  await expect(page).toHaveURL(/ltcat\/cadastro.*idkey=\d+/);
}

export function modalRevisoes(page: Page) {
  const modal = page.getByRole('dialog').filter({ hasText: 'Histórico de revisões' });
  return {
    modal,
    versao: modal.getByRole('textbox', { name: 'Versão', exact: true }),
    responsavel: modal.getByRole('combobox', { name: /^Responsável técnico/ }),
    dataRevisao: modal.getByRole('textbox', { name: /^Data da revisão/ }),
    motivo: modal.getByRole('textbox', { name: /^Motivo da revisão/ }),
    // Os botões do formulário só têm ícone: o texto deles é o nome do ícone
    adicionar: modal.getByRole('button').filter({ hasText: /^\s*add\s*$/ }),
    salvarEdicao: modal.getByRole('button').filter({ hasText: /^\s*save\s*$/ }),
    cancelarEdicao: modal.getByRole('button').filter({ hasText: /^\s*(close|clear)\s*$/ }).last(),
    salvar: modal.getByRole('button', { name: 'Salvar', exact: true }),
    fechar: modal.getByRole('button', { name: 'Fechar', exact: true }),
    linhas: linhasDoGrid(modal),
  };
}

export async function abrirRevisoes(page: Page) {
  await page.getByRole('button', { name: /Revisões/ }).click();
  await expect(modalRevisoes(page).versao).toBeVisible();
}

/** Preenche e clica em Adicionar. Não confere o resultado: cada teste confere o seu */
export async function adicionarRevisao(page: Page, { versao, motivo, data }: { versao: string; motivo: string; data?: string }) {
  const m = modalRevisoes(page);
  await m.versao.fill(versao);
  await escolherOpcao(page, m.responsavel, RESPONSAVEL_DA_REVISAO);
  if (data) await digitarData(m.dataRevisao, data);
  await m.motivo.fill(motivo);
  await m.adicionar.click();
}

/** Nas modais a data tem máscara e o fill() embaralha os números: digita só os dígitos */
export async function digitarData(campo: Locator, data: string) {
  await campo.click();
  await campo.selectText();
  await campo.press('Backspace');
  await campo.pressSequentially(data.replace(/\D/g, ''));
  await campo.press('Tab');
}
