"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/errors";

type ServerAction<T> = (prev: ActionResult<T> | null, formData: FormData) => Promise<ActionResult<T>>;

/**
 * useActionState + toast de sucesso + callback.
 * Usa onSubmit (em vez de <form action>) para que o React não limpe os campos
 * quando a validação falha — o usuário não perde o que digitou.
 */
export function useFormAction<T>(
  action: ServerAction<T>,
  opts?: { onSuccess?: (r: ActionResult<T>) => void; toastSuccess?: boolean },
) {
  const [state, formAction, pending] = useActionState(async (prev: ActionResult<T> | null, fd: FormData) => {
    const result = await action(prev, fd);
    if (result.ok) {
      if (opts?.toastSuccess !== false && result.message) toast.success(result.message);
      opts?.onSuccess?.(result);
    }
    return result;
  }, null);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  };

  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  return { state, onSubmit, pending, fieldErrors, errorState: state && !state.ok ? state : null };
}
