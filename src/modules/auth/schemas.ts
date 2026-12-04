import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(200);
const password = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(72, "A senha pode ter no máximo 72 caracteres.");

export const signInSchema = z.object({ email, password: z.string().min(1, "Informe sua senha.") });
export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome.").max(120),
  email,
  password,
  acceptTerms: z.literal("on", { error: "Aceite os termos e a política de privacidade para continuar." }),
});
export const forgotSchema = z.object({ email });
export const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { message: "As senhas não conferem.", path: ["confirm"] });
