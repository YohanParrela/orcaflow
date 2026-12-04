"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatBRL } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { setQuoteStatus } from "@/modules/quotes/actions";
import { STATUS_LABEL, STATUS_ORDER, canTransition, type QuoteStatus } from "@/modules/quotes/status";
import { StatusDot } from "./status-badge";

type Card = {
  id: string;
  code: string;
  title: string;
  status: QuoteStatus;
  total_cents: number;
  valid_until: string | null;
  clientName: string | null;
};

export function KanbanBoard({ quotes }: { quotes: Card[] }) {
  const [, start] = useTransition();
  const [cards, moveCard] = useOptimistic(quotes, (state, { id, status }: { id: string; status: QuoteStatus }) =>
    state.map((c) => (c.id === id ? { ...c, status } : c)),
  );
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));

  function onDragEnd(e: DragEndEvent) {
    const card = cards.find((c) => c.id === e.active.id);
    const to = e.over?.id as QuoteStatus | undefined;
    if (!card || !to || card.status === to) return;
    if (!canTransition(card.status, to)) {
      toast.error(`Não é possível mover de “${STATUS_LABEL[card.status]}” para “${STATUS_LABEL[to]}”.`);
      return;
    }
    start(async () => {
      moveCard({ id: card.id, status: to });
      const r = await setQuoteStatus(card.id, to);
      if (r.ok) toast.success(`${card.code} movido para “${STATUS_LABEL[to]}”.`);
      else toast.error(r.error);
    });
  }

  return (
    <DndContext
      sensors={sensors}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: "Pressione espaço para pegar o orçamento, use as setas para mover e espaço para soltar." },
      }}
    >
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {STATUS_ORDER.map((status) => {
          const col = cards.filter((c) => c.status === status);
          return <Column key={status} status={status} cards={col} />;
        })}
      </div>
    </DndContext>
  );
}

function Column({ status, cards }: { status: QuoteStatus; cards: Card[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const total = cards.reduce((a, c) => a + c.total_cents, 0);
  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABEL[status]}
      className={cn("flex w-72 shrink-0 flex-col rounded-xl bg-muted/50 p-2 transition-colors", isOver && "bg-accent ring-2 ring-brand/60")}
    >
      <header className="flex items-center justify-between px-2 py-1.5 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <StatusDot status={status} /> {STATUS_LABEL[status]}
          <span className="font-normal text-muted-foreground">{cards.length}</span>
        </span>
        {total > 0 && <span className="text-xs text-muted-foreground">{formatBRL(total)}</span>}
      </header>
      <ul className="grid min-h-24 content-start gap-2">
        {cards.map((c) => (
          <KanbanCard key={c.id} card={c} />
        ))}
      </ul>
    </section>
  );
}

function KanbanCard({ card }: { card: Card }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: card.id });
  return (
    <li
      ref={setNodeRef}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn("cursor-grab touch-none rounded-lg border bg-card p-3 text-sm shadow-xs active:cursor-grabbing", isDragging && "z-10 opacity-90 shadow-lg ring-2 ring-brand")}
      {...attributes}
      {...listeners}
      aria-roledescription="orçamento arrastável"
    >
      <Link href={`/app/orcamentos/${card.id}`} className="line-clamp-2 font-medium hover:underline" onPointerDown={(e) => e.stopPropagation()}>
        {card.title}
      </Link>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        {card.code}
        {card.clientName ? ` · ${card.clientName}` : ""}
      </p>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{card.valid_until ? `até ${formatDate(card.valid_until)}` : ""}</span>
        <span className="font-medium">{formatBRL(card.total_cents)}</span>
      </div>
    </li>
  );
}
