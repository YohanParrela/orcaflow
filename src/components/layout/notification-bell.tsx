"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangleIcon, ArrowDownIcon, BellIcon, CheckCheckIcon, CheckIcon, CreditCardIcon, EyeIcon, PencilLineIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from "@/modules/notifications/actions";

const ICON = {
  quote_viewed: { Icon: EyeIcon, className: "bg-info/12 text-info" },
  quote_approved: { Icon: CheckIcon, className: "bg-success/14 text-success" },
  quote_rejected: { Icon: XIcon, className: "bg-destructive/10 text-destructive" },
  quote_changes_requested: { Icon: PencilLineIcon, className: "bg-warning/18 text-[color-mix(in_oklch,var(--warning),var(--foreground)_45%)]" },
  billing_paid: { Icon: CreditCardIcon, className: "bg-success/14 text-success" },
  billing_overdue: { Icon: AlertTriangleIcon, className: "bg-warning/18 text-[color-mix(in_oklch,var(--warning),var(--foreground)_45%)]" },
  billing_downgraded: { Icon: ArrowDownIcon, className: "bg-destructive/10 text-destructive" },
} as const;

const REFRESH_MS = 60_000;

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [, startTransition] = useTransition();

  const refresh = useCallback(() => {
    startTransition(async () => {
      try {
        const r = await getNotifications();
        setItems(r.items);
        setUnread(r.unread);
        setLoaded(true);
      } catch {
        // sessão expirada ou rede: tenta de novo no próximo ciclo
      }
    });
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), REFRESH_MS);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  const openItem = (n: NotificationItem) => {
    setOpen(false);
    if (!n.read) {
      setItems((list) => list.map((i) => (i.id === n.id ? { ...i, read: true } : i)));
      setUnread((u) => Math.max(0, u - 1));
      void markNotificationRead(n.id);
    }
    router.push(n.href);
  };

  const readAll = () => {
    setItems((list) => list.map((i) => ({ ...i, read: true })));
    setUnread(0);
    startTransition(async () => {
      await markAllNotificationsRead();
    });
  };

  const label = unread > 0 ? `Avisos: ${unread} não ${unread === 1 ? "lido" : "lidos"}` : "Avisos";

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) refresh();
      }}
    >
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" className="relative" aria-label={label}>
            <BellIcon />
            {unread > 0 && (
              <span
                aria-hidden
                className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] leading-none font-semibold text-brand-foreground tabular-nums"
              >
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-medium">Avisos</p>
          {unread > 0 && (
            <Button variant="ghost" size="sm" className="-mr-2 h-7 text-xs" onClick={readAll}>
              <CheckCheckIcon /> Marcar todos como lidos
            </Button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {loaded ? "Quando um cliente abrir ou responder um orçamento, o aviso aparece aqui." : "Carregando…"}
          </p>
        ) : (
          <ul className="max-h-[min(28rem,70vh)] divide-y overflow-y-auto">
            {items.map((n) => {
              const { Icon, className } = ICON[n.kind];
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none", !n.read && "bg-accent/30")}
                  >
                    <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full", className)}>
                      <Icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm", !n.read && "font-medium")}>{n.headline}</span>
                      <span className="block truncate text-xs text-muted-foreground">{n.quoteTitle}</span>
                      {n.message && <span className="mt-1 line-clamp-2 block text-xs text-foreground/80">“{n.message}”</span>}
                      <span className="mt-1 block text-xs text-muted-foreground">{formatRelative(n.createdAt)}</span>
                    </span>
                    {!n.read && <span aria-label="Não lido" className="mt-2 size-2 shrink-0 rounded-full bg-brand" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
