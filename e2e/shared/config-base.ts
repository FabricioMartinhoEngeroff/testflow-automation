import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'path';

interface OpcoesApp {
  /** Pasta do app na raiz do repositório (passe __dirname no playwright.config.ts do app) */
  pasta: string;
  /** Caminho em que o app é publicado, ex.: 'portal-epi/' */
  caminho: string;
}

/**
 * Config comum aos apps. Cada app tem o próprio login em <app>/tests:
 * - auth.setup.ts: login real (já é o teste do login), salva a sessão
 * - sessao.spec.ts: roda logo após o login e confere se a sessão salva é reaproveitada
 */
export function criarConfig({ pasta, caminho }: OpcoesApp) {
  // Variáveis já definidas (ex.: Jenkins) têm prioridade sobre o .env
  dotenv.config({ path: path.join(pasta, '.env'), quiet: true });

  // A empresa (tenant) vem do subdomínio: apollus.dev... => APOLLUS
  const host = (process.env.E2E_HOST ?? 'https://apollus.dev.apollusehs.com.br').replace(/\/+$/, '');
  // Barra final obrigatória para que page.goto('login') resolva para /<caminho>/login
  const baseURL = `${host}/${caminho}`.replace(/\/?$/, '/');
  const arquivoSessao = path.join(pasta, '.auth', 'usuario.json');
  const navegador = devices['Desktop Chrome'];

  return defineConfig({
    testDir: path.join(pasta, 'tests'),
    outputDir: path.join(pasta, 'test-results'),
    // Base do DEV é compartilhada: começa em sequência até os testes criarem dados isolados
    fullyParallel: false,
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    timeout: 60_000,
    expect: { timeout: 15_000 },
    reporter: [
      ['list'],
      ['html', { open: 'never', outputFolder: path.join(pasta, 'playwright-report') }],
      // No CI (Jenkins) também gera JUnit, lido pelo passo `junit` da pipeline
      ...(process.env.CI ? [['junit', { outputFile: path.join(pasta, 'junit.xml') }] as const] : []),
    ],
    use: {
      baseURL,
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure',
      video: 'retain-on-failure',
    },
    projects: [
      // Faz o login real uma vez e salva a sessão em <app>/.auth/
      { name: 'setup', testMatch: /auth\.setup\.ts/, use: navegador, metadata: { arquivoSessao } },

      // Logo após o login: confere se a sessão salva no setup é reaproveitada
      {
        name: 'sessao',
        testMatch: /sessao\.spec\.ts/,
        use: { ...navegador, storageState: arquivoSessao },
        dependencies: ['setup'],
      },

      // Demais testes do app: já entram logados com a sessão do setup
      {
        name: 'logado',
        testIgnore: [/auth\.setup\.ts/, /sessao\.spec\.ts/],
        use: { ...navegador, storageState: arquivoSessao },
        dependencies: ['sessao'],
      },
    ],
  });
}
