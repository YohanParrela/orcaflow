export type EditorItem = {
  key: string;
  catalog_item_id: string | null;
  kind: "product" | "service";
  description: string;
  unit: string;
  quantity: string;
  unit_price: string;
  /** marcado pela IA quando o preço não foi informado */
  pendingPrice?: boolean;
};

export type EditorClient = { id: string; name: string; company?: string | null };

export type EditorAdjustment = { type: "percent" | "amount"; value: string };

export type EditorState = {
  client: EditorClient | null;
  title: string;
  description: string;
  issue_date: string;
  valid_until: string;
  execution_time: string;
  payment_terms: string;
  commercial_terms: string;
  warranty: string;
  notes: string;
  discount: EditorAdjustment;
  surcharge: EditorAdjustment;
  items: EditorItem[];
  ai_generated: boolean;
};

let counter = 0;
export function newKey() {
  counter += 1;
  return `i${Date.now().toString(36)}${counter}`;
}

export function blankItem(partial: Partial<EditorItem> = {}): EditorItem {
  return { key: newKey(), catalog_item_id: null, kind: "service", description: "", unit: "un", quantity: "1", unit_price: "", ...partial };
}
