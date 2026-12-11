/** Dados do operador do serviço exibidos nas páginas legais (configurar no deploy). */
export const site = {
  operator: process.env.NEXT_PUBLIC_LEGAL_NAME || "OrçaFlow",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || null,
  /** CNPJ do operador (Termos de uso). */
  document: process.env.NEXT_PUBLIC_LEGAL_DOCUMENT || null,
  /** Endereço do operador (Termos de uso). */
  address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS || null,
  /** Comarca do foro, ex.: "São Paulo/SP". */
  forum: process.env.NEXT_PUBLIC_LEGAL_FORUM || null,
  updatedAt: "11/12/2026",
};
