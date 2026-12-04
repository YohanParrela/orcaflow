import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatDate, formatDocument, formatPhone } from "@/lib/format";
import { bpsToInput, formatBRL, formatQuantity } from "@/lib/money";
import { addressLine, type QuoteDocumentData } from "@/modules/quotes/document-data";

const INK = "#1f2433";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";

// Helvetica (embutida) cobre os acentos do português; caracteres fora do WinAnsi são normalizados.
const safe = (s: string | null | undefined) => (s ?? "").replace(/[−–]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

const styles = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 40, fontSize: 9.5, fontFamily: "Helvetica", color: INK, lineHeight: 1.4 },
  bar: { position: "absolute", top: 0, left: 0, right: 0, height: 5 },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 18 },
  orgBlock: { flexDirection: "row", gap: 10, maxWidth: 320 },
  logo: { width: 48, height: 48, objectFit: "contain" },
  orgName: { fontSize: 13, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  muted: { color: MUTED },
  right: { textAlign: "right" },
  code: { fontSize: 12, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  section: { borderTopWidth: 1, borderTopColor: LINE, paddingTop: 12, marginBottom: 12 },
  label: { fontSize: 8, color: MUTED, marginBottom: 2 },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  tableHead: { flexDirection: "row", backgroundColor: "#f4f5f7", paddingVertical: 5, paddingHorizontal: 6, fontSize: 8, color: MUTED, marginTop: 6 },
  row: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: LINE },
  cDesc: { flex: 1, paddingRight: 8 },
  cQty: { width: 60, textAlign: "right" },
  cUnit: { width: 80, textAlign: "right" },
  cTotal: { width: 80, textAlign: "right" },
  totals: { marginLeft: "auto", width: 220, marginTop: 10 },
  totalLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grand: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: LINE, marginTop: 4, paddingTop: 6 },
  grandValue: { fontSize: 15, fontFamily: "Helvetica-Bold" },
  conditions: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 12 },
  condition: { width: "47%" },
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: MUTED },
});

export function QuotePdf({ data, logo }: { data: QuoteDocumentData; logo: Buffer | null }) {
  const { org, quote, client, items } = data;
  const accent = org.brandColor ?? INK;
  const orgName = org.trade_name || org.name;
  const contacts = [org.phone && formatPhone(org.phone), org.whatsapp && `WhatsApp ${formatPhone(org.whatsapp)}`, org.email, org.website].filter(Boolean).join("  ·  ");
  const conditions: [string, string | null][] = [
    ["Prazo de execução", quote.execution_time],
    ["Formas de pagamento", quote.payment_terms],
    ["Garantia", quote.warranty],
    ["Condições comerciais", quote.commercial_terms],
    ["Observações", quote.notes],
  ];

  return (
    <Document title={`Orçamento ${quote.code} - ${safe(quote.title)}`} author={safe(orgName)} creator="OrçaFlow" language="pt-BR">
      <Page size="A4" style={styles.page}>
        <View style={[styles.bar, { backgroundColor: accent }]} fixed />
        <View style={styles.header}>
          <View style={styles.orgBlock}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            {logo && <Image src={logo} style={styles.logo} />}
            <View>
              <Text style={styles.orgName}>{safe(orgName)}</Text>
              {org.trade_name && org.trade_name !== org.name && <Text style={styles.muted}>{safe(org.name)}</Text>}
              {org.document && (
                <Text style={styles.muted}>
                  {org.document.length === 14 ? "CNPJ" : "CPF"} {formatDocument(org.document)}
                </Text>
              )}
              {contacts && <Text style={styles.muted}>{safe(contacts)}</Text>}
              {addressLine(org.address) && <Text style={styles.muted}>{safe(addressLine(org.address))}</Text>}
            </View>
          </View>
          <View style={styles.right}>
            <Text style={[styles.code, { color: accent }]}>Orçamento {quote.code}</Text>
            {quote.version > 1 && <Text style={styles.muted}>Versão {quote.version}</Text>}
            <Text style={styles.muted}>Emitido em {formatDate(quote.issue_date)}</Text>
            {quote.valid_until && <Text style={styles.muted}>Válido até {formatDate(quote.valid_until)}</Text>}
          </View>
        </View>

        {client?.name && (
          <View style={styles.section}>
            <Text style={styles.label}>Para</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{safe(client.name)}</Text>
            {client.company && <Text style={styles.muted}>{safe(client.company)}</Text>}
            <Text style={styles.muted}>
              {[client.document && formatDocument(client.document), client.phone && formatPhone(client.phone), client.email].filter(Boolean).join("  ·  ")}
            </Text>
            {addressLine(client.address) && <Text style={styles.muted}>{safe(addressLine(client.address))}</Text>}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.title}>{safe(quote.title)}</Text>
          {quote.description && <Text style={styles.muted}>{safe(quote.description)}</Text>}
        </View>

        <View style={styles.tableHead} fixed>
          <Text style={styles.cDesc}>Descrição</Text>
          <Text style={styles.cQty}>Qtd.</Text>
          <Text style={styles.cUnit}>Valor unit.</Text>
          <Text style={styles.cTotal}>Total</Text>
        </View>
        {items.map((item, i) => (
          <View key={i} style={styles.row} wrap={false}>
            <Text style={styles.cDesc}>{safe(item.description)}</Text>
            <Text style={styles.cQty}>
              {formatQuantity(item.quantity_milli)} {safe(item.unit)}
            </Text>
            <Text style={styles.cUnit}>{formatBRL(item.unit_price_cents)}</Text>
            <Text style={[styles.cTotal, { fontFamily: "Helvetica-Bold" }]}>{formatBRL(item.total_cents)}</Text>
          </View>
        ))}

        <View style={styles.totals} wrap={false}>
          {(quote.discount_cents > 0 || quote.surcharge_cents > 0) && (
            <View style={styles.totalLine}>
              <Text style={styles.muted}>Subtotal</Text>
              <Text>{formatBRL(quote.subtotal_cents)}</Text>
            </View>
          )}
          {quote.discount_cents > 0 && (
            <View style={styles.totalLine}>
              <Text style={styles.muted}>Desconto{quote.discount_type === "percent" ? ` (${bpsToInput(quote.discount_value)}%)` : ""}</Text>
              <Text>- {formatBRL(quote.discount_cents)}</Text>
            </View>
          )}
          {quote.surcharge_cents > 0 && (
            <View style={styles.totalLine}>
              <Text style={styles.muted}>Acréscimo{quote.surcharge_type === "percent" ? ` (${bpsToInput(quote.surcharge_value)}%)` : ""}</Text>
              <Text>+ {formatBRL(quote.surcharge_cents)}</Text>
            </View>
          )}
          <View style={styles.grand}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>Total</Text>
            <Text style={styles.grandValue}>{formatBRL(quote.total_cents)}</Text>
          </View>
        </View>

        {conditions.some(([, v]) => v) && (
          <View style={styles.conditions}>
            {conditions.map(([label, value]) =>
              value ? (
                <View key={label} style={styles.condition} wrap={false}>
                  <Text style={styles.label}>{label}</Text>
                  <Text>{safe(value)}</Text>
                </View>
              ) : null,
            )}
          </View>
        )}

        <View style={styles.footer} fixed>
          <Text>
            {quote.code} · {safe(orgName)}
            {data.showPoweredBy ? "  ·  Criado com OrçaFlow" : ""}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
