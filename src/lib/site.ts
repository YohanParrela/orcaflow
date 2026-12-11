/** Dados do operador do serviço exibidos nas páginas legais (configurar no deploy). */
export const site = {
  operator: process.env.NEXT_PUBLIC_LEGAL_NAME || "OrçaFlow",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || null,
  updatedAt: "11/12/2026",
};
