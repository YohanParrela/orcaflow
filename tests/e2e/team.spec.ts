import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

/**
 * Convite de equipe de ponta a ponta (Supabase local, sem confirmação de e-mail,
 * PLAN_SELF_SERVICE=true e sem Asaas): dono vai para o Business, convida,
 * convidado cria a conta pelo link e entra na equipe.
 */
async function signUp(page: Page, name: string, email: string, password: string) {
  await page.getByLabel("Seu nome").fill(name);
  const emailInput = page.getByLabel("E-mail");
  if (!(await emailInput.inputValue())) await emailInput.fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Criar conta grátis" }).click();
}

test("dono convida e o convidado entra na equipe pelo link", async ({ page, browser }) => {
  const id = randomUUID().slice(0, 8);
  const ownerEmail = `dono-${id}@orcaflow.test`;
  const guestEmail = `equipe-${id}@orcaflow.test`;
  const password = `E2e-${randomUUID()}`;

  // Dono: cadastro, onboarding e plano Business (modo de validação, sem cobrança)
  await page.goto("/cadastrar");
  await signUp(page, "Paula Dona", ownerEmail, password);
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Razão social ou nome").fill("Marcenaria Convite E2E");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Fazer isso depois" }).click();
  await page.getByRole("button", { name: "Pular e concluir" }).click();
  await expect(page).toHaveURL(/\/app/);

  await page.goto("/app/configuracoes/equipe");
  await expect(page.getByText(/1 de 1 vaga usada/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Mude para o Business" })).toBeVisible();

  await page.goto("/app/configuracoes/plano");
  await page.getByRole("button", { name: "Mudar para Business" }).click();
  await expect(page.getByText("Plano Business ativado.")).toBeVisible();

  // Convite
  await page.goto("/app/configuracoes/equipe");
  await page.getByRole("button", { name: "Convidar pessoa" }).click();
  await page.getByLabel("E-mail").fill(guestEmail);
  await page.getByRole("button", { name: "Criar convite" }).click();
  const linkInput = page.getByRole("textbox", { name: "Link do convite" });
  await expect(linkInput).toHaveValue(/\/convite\/[A-Za-z0-9_-]{43}$/);
  const inviteUrl = await linkInput.inputValue();
  await page.keyboard.press("Escape");
  await expect(page.getByText(guestEmail)).toBeVisible();

  // Convidado: abre o link sem conta, cria a conta e entra
  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await guest.goto(inviteUrl);
  await expect(guest.getByRole("heading", { name: "Marcenaria Convite E2E" })).toBeVisible();
  await guest.getByRole("button", { name: "Criar conta" }).click();
  await expect(guest.getByLabel("E-mail")).toHaveValue(guestEmail);
  await signUp(guest, "Rui Equipe", guestEmail, password);
  await expect(guest).toHaveURL(/\/convite\//);
  await guest.getByRole("button", { name: "Entrar na equipe" }).click();
  await expect(guest).toHaveURL(/\/app$/);
  await expect(guest.getByText("Marcenaria Convite E2E").first()).toBeVisible();

  // Membro não vê a gestão de convites nem o plano
  await guest.goto("/app/configuracoes/equipe");
  await expect(guest.getByRole("button", { name: "Convidar pessoa" })).toHaveCount(0);
  await expect(guest.getByRole("button", { name: "Sair da empresa" })).toBeVisible();
  await ctx.close();

  // Dono vê o novo membro
  await page.reload();
  await expect(page.getByText("Rui Equipe")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Convites pendentes" })).toHaveCount(0);
});

test("convite inválido não revela nada", async ({ page }) => {
  const res = await page.goto(`/convite/${"b".repeat(43)}`);
  expect(res?.status()).toBe(404);
});
