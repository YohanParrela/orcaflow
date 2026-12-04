import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

/**
 * Fluxo crítico de ponta a ponta (Supabase local com confirmação de e-mail desativada):
 * cadastro → onboarding → cliente → orçamento → link público → aprovação → painel → revogação.
 */
test("do cadastro à aprovação pelo cliente", async ({ page, browser }) => {
  const email = `e2e-${randomUUID().slice(0, 8)}@orcaflow.test`;
  const password = `E2e-${randomUUID()}`;

  // Cadastro
  await page.goto("/cadastrar");
  await page.getByLabel("Seu nome").fill("Ana Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Criar conta grátis" }).click();
  await expect(page).toHaveURL(/\/onboarding/);

  // Onboarding
  await page.getByLabel("Razão social ou nome").fill("Vidraçaria Teste E2E");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Fazer isso depois" }).click();
  await page.getByRole("button", { name: "Pular e concluir" }).click();
  await expect(page).toHaveURL(/\/app/);
  await expect(page.getByRole("heading", { name: /Olá, Ana/ })).toBeVisible();

  // Cliente
  await page.goto("/app/clientes?novo=1");
  await page.getByLabel("Nome").fill("Cliente E2E");
  await page.getByRole("button", { name: "Cadastrar cliente" }).click();
  await expect(page.getByRole("link", { name: "Cliente E2E" })).toBeVisible();

  // Orçamento
  await page.goto("/app/orcamentos/novo");
  await page.getByRole("button", { name: "Selecionar cliente" }).click();
  await page.getByPlaceholder("Nome ou empresa…").fill("E2E");
  await page.getByRole("option", { name: /Cliente E2E/ }).click();
  await page.getByLabel("Título").fill("Box de vidro temperado");
  await page.getByLabel("Descrição do item 1").fill("Box de vidro 8 mm");
  await page.getByLabel("Quantidade do item 1").fill("2");
  await page.getByLabel("Preço unitário do item 1").fill("475,50");
  await expect(page.getByText("R$ 951,00").filter({ visible: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page).toHaveURL(/\/app\/orcamentos\/[0-9a-f-]{36}$/);
  await expect(page.getByText("ORC-").first()).toBeVisible();

  // PDF autenticado
  const pdf = await page.request.get(`${page.url().replace(/\/app\/orcamentos\//, "/api/quotes/")}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");

  // Link público
  await page.getByRole("button", { name: "Compartilhar" }).click();
  await page.getByRole("button", { name: "Gerar link do orçamento" }).click();
  const linkInput = page.getByLabel("Link público do orçamento");
  await expect(linkInput).toHaveValue(/\/o\/[A-Za-z0-9_-]{43}$/);
  const publicUrl = await linkInput.inputValue();

  // Cliente aprova em uma sessão anônima
  const clientCtx = await browser.newContext();
  const client = await clientCtx.newPage();
  await client.goto(publicUrl);
  await expect(client.getByText("R$ 951,00").filter({ visible: true }).first()).toBeVisible();
  const publicPdf = await client.request.get(publicUrl.replace("/o/", "/api/public/") + "/pdf");
  expect(publicPdf.status()).toBe(200);
  await client.getByRole("button", { name: "Aprovar orçamento" }).click();
  await client.getByLabel("Seu nome").fill("Cliente E2E");
  await client.getByRole("button", { name: "Confirmar aprovação" }).click();
  await expect(client.getByText("Orçamento aprovado", { exact: true })).toBeVisible();

  // Dono vê a aprovação e o valor aprovado no painel
  await page.reload();
  await expect(page.getByText("Cliente E2E aprovou a versão 1", { exact: true })).toBeVisible();

  // Aviso no sino: visualização + aprovação, depois marcar como lidos
  const bell = page.getByRole("button", { name: /^Avisos: \d+ não lidos?$/ });
  await expect(bell).toBeVisible();
  await bell.click();
  await expect(page.getByText(/^Cliente E2E aprovou o orçamento ORC-\d{4}-\d{4}$/)).toBeVisible();
  await expect(page.getByText(/^Cliente E2E abriu o orçamento ORC-\d{4}-\d{4}$/)).toBeVisible();
  await page.getByRole("button", { name: "Marcar todos como lidos" }).click();
  await expect(page.getByRole("button", { name: "Avisos", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/app");
  await expect(page.getByText("R$ 951,00").filter({ visible: true }).first()).toBeVisible();

  // Revogar link → cliente perde acesso
  await page.goBack();
  await page.getByRole("button", { name: "Compartilhar" }).click();
  await page.getByRole("button", { name: "Desativar link" }).click();
  await expect(page.getByText(/Link desativado/)).toBeVisible();
  await client.goto(publicUrl);
  await expect(client.getByRole("heading", { name: "Link indisponível" })).toBeVisible();
  await clientCtx.close();
});

test("rotas protegidas exigem login", async ({ page }) => {
  await page.goto("/app/orcamentos");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fapp%2Forcamentos/);
});

test("token público inválido não revela nada", async ({ page }) => {
  const res = await page.goto(`/o/${"a".repeat(43)}`);
  expect(res?.status()).toBe(404);
});
