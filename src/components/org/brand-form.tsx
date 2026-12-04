"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ImageUpIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { createClient } from "@/lib/supabase/client";
import { setLogo, updateBrand } from "@/modules/orgs/actions";
import { logoUrl } from "@/modules/orgs/logo";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const SWATCHES = ["#1F2A44", "#C2410C", "#0F766E", "#1D4ED8", "#7C3AED", "#B91C1C", "#15803D", "#A16207"];

type Props = {
  orgId: string;
  orgName: string;
  logoPath: string | null;
  brandColor: string;
  customBranding: boolean;
  submitLabel?: string;
  onSuccess?: () => void;
};

export function BrandForm({ orgId, orgName, logoPath, brandColor, customBranding, submitLabel = "Salvar identidade", onSuccess }: Props) {
  const [path, setPath] = useState(logoPath);
  const [color, setColor] = useState(brandColor);
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(updateBrand, { onSuccess });

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return void toast.error("Use uma imagem PNG, JPG, WEBP ou SVG.");
    if (file.size > MAX_BYTES) return void toast.error("A imagem precisa ter no máximo 2 MB.");
    startUpload(async () => {
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const newPath = `${orgId}/logo-${Date.now()}.${ext}`;
      const { error } = await createClient().storage.from("logos").upload(newPath, file, { contentType: file.type, upsert: false });
      if (error) return void toast.error("Não foi possível enviar a imagem.");
      const r = await setLogo(newPath);
      if (!r.ok) return void toast.error(r.error);
      setPath(newPath);
      toast.success("Logotipo atualizado.");
    });
  }

  function removeLogo() {
    startUpload(async () => {
      const r = await setLogo(null);
      if (!r.ok) return void toast.error(r.error);
      setPath(null);
    });
  }

  const url = logoUrl(path);

  return (
    <form onSubmit={onSubmit} className="grid gap-6" noValidate>
      <FormAlert state={errorState} />
      <div className="grid gap-2">
        <p className="text-[0.8rem] font-medium">Logotipo</p>
        <div className="flex items-center gap-4">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-xl border bg-muted/40">
            {uploading ? (
              <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
            ) : url ? (
              <Image src={url} alt={`Logotipo de ${orgName}`} width={80} height={80} className="size-full object-contain p-1.5" unoptimized />
            ) : (
              <span className="font-heading text-xl font-semibold text-muted-foreground">{orgName.slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <div className="grid gap-2">
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                <ImageUpIcon />
                {url ? "Trocar imagem" : "Enviar imagem"}
              </Button>
              {url && (
                <Button type="button" variant="ghost" size="sm" onClick={removeLogo} disabled={uploading}>
                  <Trash2Icon />
                  Remover
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">PNG, JPG, WEBP ou SVG, até 2 MB. Fundo transparente fica melhor.</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={TYPES.join(",")}
            className="sr-only"
            aria-label="Selecionar logotipo"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <Field label="Cor da marca" error={fe?.brand_color} hint={customBranding ? "Usada no PDF e na página do orçamento." : "Disponível no PDF e na página do cliente a partir do plano Pro."}>
        {(p) => (
          <div className="flex flex-wrap items-center gap-2">
            {SWATCHES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setColor(s)}
                aria-label={`Usar a cor ${s}`}
                aria-pressed={color.toLowerCase() === s.toLowerCase()}
                className="size-7 rounded-full ring-offset-2 ring-offset-background transition aria-pressed:ring-2 aria-pressed:ring-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                style={{ background: s }}
              />
            ))}
            <label className="ml-1 flex items-center gap-2 rounded-lg border px-2 py-1 text-xs text-muted-foreground">
              <input {...p} type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-5 cursor-pointer rounded border-0 bg-transparent p-0" />
              {color.toUpperCase()}
            </label>
            <input type="hidden" name="brand_color" value={color} />
          </div>
        )}
      </Field>
      <div>
        <SubmitButton pending={pending} pendingLabel="Salvando…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
