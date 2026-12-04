"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatBRL, formatBRLCompact } from "@/lib/money";

type Point = { bucket: string; created_cents: number; approved_cents: number };

const SERIES = [
  { key: "created_cents", label: "Valor orçado", color: "var(--chart-1)" },
  { key: "approved_cents", label: "Valor aprovado", color: "var(--chart-2)" },
] as const;

function bucketLabel(iso: string, bucket: "day" | "week" | "month") {
  const d = new Date(`${iso}T12:00:00Z`);
  if (bucket === "month") return d.toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
}

export function PerformanceChart({ data, bucket }: { data: Point[]; bucket: "day" | "week" | "month" }) {
  const rows = data.map((p) => ({ ...p, label: bucketLabel(p.bucket, bucket) }));
  const empty = rows.every((r) => r.created_cents === 0 && r.approved_cents === 0);

  return (
    <figure className="grid gap-3">
      <figcaption className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
        <span className="ml-auto">{bucket === "day" ? "por dia" : bucket === "week" ? "por semana" : "por mês"}</span>
      </figcaption>
      <div className="relative h-64">
        {empty && (
          <p className="absolute inset-0 z-10 flex items-center justify-center text-sm text-muted-foreground">Sem movimentação no período.</p>
        )}
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 4, left: 4, bottom: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} interval="preserveStartEnd" minTickGap={16} />
            <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickFormatter={(v: number) => formatBRLCompact(v)} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="mb-1 font-medium text-popover-foreground">{label}</p>
                    {SERIES.map((s) => {
                      const v = payload.find((p) => p.dataKey === s.key)?.value as number | undefined;
                      return (
                        <p key={s.key} className="flex items-center gap-2 text-muted-foreground">
                          <span className="size-2 rounded-sm" style={{ background: s.color }} />
                          {s.label}: <span className="font-medium text-popover-foreground">{formatBRL(v ?? 0)}</span>
                        </p>
                      );
                    })}
                  </div>
                ) : null
              }
            />
            {SERIES.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-xs">
        <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">Ver dados em tabela</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 font-medium">Período</th>
              <th className="py-1 text-right font-medium">Valor orçado</th>
              <th className="py-1 text-right font-medium">Valor aprovado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bucket} className="border-t">
                <td className="py-1">{r.label}</td>
                <td className="py-1 text-right">{formatBRL(r.created_cents)}</td>
                <td className="py-1 text-right">{formatBRL(r.approved_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
