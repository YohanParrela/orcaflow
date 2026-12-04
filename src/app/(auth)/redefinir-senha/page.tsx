import type { Metadata } from "next";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Nova senha" };

export default function ResetPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Defina uma nova senha</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted-foreground">Use pelo menos 8 caracteres.</p>
      <ResetForm />
    </>
  );
}
