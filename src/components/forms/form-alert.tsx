import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import type { ActionResult } from "@/lib/errors";

export function FormAlert({ state }: { state: ActionResult<unknown> | null }) {
  if (!state) return null;
  const text = state.ok ? state.message : state.error;
  if (!text) return null;
  return (
    <div
      role={state.ok ? "status" : "alert"}
      className={
        state.ok
          ? "flex gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-sm"
          : "flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
      }
    >
      {state.ok ? <CircleCheckIcon className="mt-0.5 size-4 shrink-0 text-success" /> : <CircleAlertIcon className="mt-0.5 size-4 shrink-0" />}
      <span>{text}</span>
    </div>
  );
}
