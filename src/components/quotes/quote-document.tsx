import { formatDate, formatDocument, formatPhone } from "@/lib/format";
import { bpsToInput, formatBRL, formatQuantity } from "@/lib/money";
import { addressLine, type QuoteDocumentData } from "@/modules/quotes/document-data";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

/** Documento do orçamento como o cliente vê. Puro (sem estado), usado no painel e na página pública. */
export function QuoteDocument({ data, className }: { data: QuoteDocumentData; className?: string }) {
  const { org, quote, client, items } = data;
  const accent = org.brandColor ?? "var(--foreground)";
  const orgName = org.trade_name || org.name;
  const contacts = [org.phone && formatPhone(org.phone), org.whatsapp && `WhatsApp ${formatPhone(org.whatsapp)}`, org.email, org.website].filter(Boolean);

  const conditions: [string, string | null][] = [
    ["Prazo de execução", quote.execution_time],
    ["Formas de pagamento", quote.payment_terms],
    ["Garantia", quote.warranty],
    ["Condições comerciais", quote.commercial_terms],
    ["Observações", quote.notes],
  ];

  return (
    <article className={cn("paper rounded-xl border bg-card text-card-foreground shadow-sm", className)} style={{ borderTop: `4px solid ${accent}` }}>
      <header className="flex flex-wrap items-start justify-between gap-6 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          {org.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={org.logoUrl} alt={`Logotipo de ${orgName}`} className="size-14 rounded-md object-contain" />
          )}
          <div className="text-sm">
            <p className="font-heading text-lg font-semibold">{orgName}</p>
            {org.trade_name && org.trade_name !== org.name && <p className="text-muted-foreground">{org.name}</p>}
            {org.document && <p className="text-muted-foreground">{org.document.length === 14 ? "CNPJ" : "CPF"} {formatDocument(org.document)}</p>}
            {contacts.length > 0 && <p className="text-muted-foreground">{contacts.join(" · ")}</p>}
            {addressLine(org.address) && <p className="text-muted-foreground">{addressLine(org.address)}</p>}
          </div>
        </div>
        <div className="text-sm sm:text-right">
          <p className="font-heading text-lg font-semibold" style={{ color: org.brandColor ?? undefined }}>
            Orçamento {quote.code}
          </p>
          {quote.version > 1 && <p className="text-muted-foreground">Versão {quote.version}</p>}
          <p className="text-muted-foreground">Emitido em {formatDate(quote.issue_date)}</p>
          {quote.valid_until && <p className="text-muted-foreground">Válido até {formatDate(quote.valid_until)}</p>}
        </div>
      </header>

      <div className="grid gap-6 border-t px-6 py-6 sm:px-8">
        {client?.name && (
          <div className="text-sm">
            <p className="text-xs text-muted-foreground">Para</p>
            <p className="font-medium">{client.name}</p>
            {client.company && <p className="text-muted-foreground">{client.company}</p>}
            <p className="text-muted-foreground">
              {[client.document && formatDocument(client.document), client.phone && formatPhone(client.phone), client.email].filter(Boolean).join(" · ")}
            </p>
            {addressLine(client.address) && <p className="text-muted-foreground">{addressLine(client.address)}</p>}
          </div>
        )}
        <div>
          <h2 className="text-xl font-semibold">{quote.title}</h2>
          {quote.description && <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{quote.description}</p>}
        </div>

        <ul className="-mx-6 divide-y border-y text-sm sm:hidden">
          {items.map((item, i) => (
            <li key={i} className="px-6 py-3">
              <p className="whitespace-pre-line">{item.description}</p>
              <p className="mt-1 flex justify-between gap-3 text-muted-foreground">
                <span>
                  {formatQuantity(item.quantity_milli)} {item.unit} × {formatBRL(item.unit_price_cents)}
                </span>
                <span className="font-medium text-foreground">{formatBRL(item.total_cents)}</span>
              </p>
            </li>
          ))}
        </ul>
        <div className="-mx-6 hidden overflow-x-auto sm:-mx-8 sm:block">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-y bg-muted/40 text-xs text-muted-foreground">
                <th className="py-2 pr-3 pl-6 text-left font-medium sm:pl-8">Descrição</th>
                <th className="px-3 py-2 text-right font-medium">Qtd.</th>
                <th className="px-3 py-2 text-right font-medium">Valor unit.</th>
                <th className="py-2 pr-6 pl-3 text-right font-medium sm:pr-8">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="py-3 pr-3 pl-6 align-top whitespace-pre-line sm:pl-8">{item.description}</td>
                  <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                    {formatQuantity(item.quantity_milli)} {item.unit}
                  </td>
                  <td className="px-3 py-3 text-right align-top whitespace-nowrap">{formatBRL(item.unit_price_cents)}</td>
                  <td className="py-3 pr-6 pl-3 text-right align-top font-medium whitespace-nowrap sm:pr-8">{formatBRL(item.total_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto grid w-full max-w-xs gap-1.5 text-sm">
          {(quote.discount_cents > 0 || quote.surcharge_cents > 0) && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{formatBRL(quote.subtotal_cents)}</dd>
            </div>
          )}
          {quote.discount_cents > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Desconto{quote.discount_type === "percent" ? ` (${bpsToInput(quote.discount_value)}%)` : ""}</dt>
              <dd>− {formatBRL(quote.discount_cents)}</dd>
            </div>
          )}
          {quote.surcharge_cents > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Acréscimo{quote.surcharge_type === "percent" ? ` (${bpsToInput(quote.surcharge_value)}%)` : ""}</dt>
              <dd>+ {formatBRL(quote.surcharge_cents)}</dd>
            </div>
          )}
          <div className="mt-1 flex items-baseline justify-between border-t pt-2">
            <dt className="font-medium">Total</dt>
            <dd className="font-heading text-2xl font-semibold">{formatBRL(quote.total_cents)}</dd>
          </div>
        </dl>

        {conditions.some(([, v]) => v) && (
          <dl className="grid gap-4 border-t pt-6 text-sm sm:grid-cols-2">
            {conditions.map(([label, value]) =>
              value ? (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 whitespace-pre-line">{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
        )}
      </div>
      {data.showPoweredBy && (
        <footer className="flex items-center justify-center gap-1.5 border-t py-3 text-xs text-muted-foreground">
          <LogoMark className="size-4" /> Orçamento criado com OrçaFlow
        </footer>
      )}
    </article>
  );
}
