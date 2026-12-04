"use client";

import { useEffect, useState, useTransition } from "react";
import { BoxesIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { findCatalogItems } from "@/modules/catalog/actions";
import { formatBRL } from "@/lib/money";

export type CatalogPick = Awaited<ReturnType<typeof findCatalogItems>>[number];

export function CatalogPicker({ onPick }: { onPick: (item: CatalogPick) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogPick[]>([]);
  const [loading, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => start(async () => setResults(await findCatalogItems(query))), 200);
    return () => clearTimeout(t);
  }, [query, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm">
            <BoxesIcon /> Do catálogo
          </Button>
        }
      />
      <PopoverContent align="start" className="w-[min(30rem,calc(100vw-2rem))] p-0">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Buscar produto ou serviço…" value={query} onValueChange={setQuery} />
          <CommandList>
            {loading && results.length === 0 ? (
              <div className="flex justify-center py-6">
                <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <CommandEmpty>Nada no catálogo com esse nome.</CommandEmpty>
            )}
            <CommandGroup>
              {results.map((item) => (
                <CommandItem
                  key={item.id}
                  value={item.id}
                  onSelect={() => {
                    onPick(item);
                    setOpen(false);
                  }}
                  className="flex justify-between gap-4"
                >
                  <span className="min-w-0">
                    <span className="block truncate">{item.name}</span>
                    <span className="block text-xs text-muted-foreground">{item.kind === "service" ? "Serviço" : "Produto"} · {item.unit}</span>
                  </span>
                  <span className="shrink-0 text-xs">{item.unit_price_cents != null ? formatBRL(item.unit_price_cents) : "preço variável"}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
