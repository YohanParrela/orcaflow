import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { d: "Portão de correr em metalon 4,00 × 2,10 m", q: "1", v: "R$ 1.200,00" },
  { d: "Mão de obra de fabricação e instalação", q: "1", v: "R$ 800,00" },
  { d: "Motor deslizante 1/4 HP com 2 controles", q: "1", v: "R$ 1.150,00" },
];

/** Ilustração do produto: o próprio documento de orçamento, aprovado pelo cliente. */
export function QuoteShowcase({ className }: { className?: string }) {
  return (
    <div className={cn("relative w-full max-w-md", className)} aria-hidden="true">
      <div className="rotate-[-1.5deg] rounded-xl bg-card p-6 text-card-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)] ring-1 ring-black/5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-heading text-base font-semibold">Serralheria Ferro Forte</p>
            <p className="text-xs text-muted-foreground">CNPJ 12.345.678/0001-90</p>
          </div>
          <p className="text-right text-xs text-muted-foreground">
            ORC-2026-0042
            <br />
            Válido até 19/12/2026
          </p>
        </div>
        <p className="mt-5 text-sm font-medium">Portão de correr — Residência Maria Souza</p>
        <div className="cota mt-2">4,00 m</div>
        <table className="mt-3 w-full text-xs">
          <tbody>
            {items.map((i) => (
              <tr key={i.d} className="border-b border-border/70 last:border-0">
                <td className="py-2 pr-3">{i.d}</td>
                <td className="py-2 text-right text-muted-foreground">{i.q}</td>
                <td className="py-2 pl-3 text-right whitespace-nowrap">{i.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-end justify-between">
          <p className="text-xs text-muted-foreground">
            Prazo: 15 dias
            <br />
            Pagamento: 50% entrada + 50% na entrega
          </p>
          <p className="text-right">
            <span className="block text-xs text-muted-foreground">Total</span>
            <span className="font-heading text-xl font-semibold">R$ 3.150,00</span>
          </p>
        </div>
      </div>
      <div className="absolute -right-3 -bottom-5 flex rotate-[3deg] items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-brand-foreground shadow-lg">
        <CheckIcon className="size-4" />
        Aprovado por Maria às 14:32
      </div>
    </div>
  );
}
