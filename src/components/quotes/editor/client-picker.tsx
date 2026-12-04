"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckIcon, ChevronsUpDownIcon, Loader2Icon, UserPlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClientForm } from "@/components/clients/client-form";
import { findClients } from "@/modules/clients/actions";
import type { EditorClient } from "./types";

type Found = Awaited<ReturnType<typeof findClients>>;

export function ClientPicker({ value, onChange }: { value: EditorClient | null; onChange: (c: EditorClient | null) => void }) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found>([]);
  const [loading, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => start(async () => setResults(await findClients(query))), 200);
    return () => clearTimeout(t);
  }, [query, open]);

  return (
    <div className="flex gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button variant="outline" className="h-9 flex-1 justify-between font-normal" aria-label="Selecionar cliente">
              {value ? (
                <span className="truncate">
                  {value.name}
                  {value.company && <span className="text-muted-foreground"> · {value.company}</span>}
                </span>
              ) : (
                <span className="text-muted-foreground">Selecione ou busque um cliente</span>
              )}
              <ChevronsUpDownIcon className="text-muted-foreground" />
            </Button>
          }
        />
        <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] p-0">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Nome ou empresa…" value={query} onValueChange={setQuery} />
            <CommandList>
              {loading && results.length === 0 ? (
                <div className="flex justify-center py-6">
                  <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <CommandEmpty>Nenhum cliente encontrado.</CommandEmpty>
              )}
              <CommandGroup>
                {results.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={c.id}
                    onSelect={() => {
                      onChange({ id: c.id, name: c.name, company: c.company });
                      setOpen(false);
                    }}
                  >
                    <CheckIcon className={value?.id === c.id ? "opacity-100" : "opacity-0"} />
                    <span className="truncate">{c.name}</span>
                    {c.company && <span className="truncate text-xs text-muted-foreground">{c.company}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup>
                <CommandItem
                  value="__new"
                  onSelect={() => {
                    setOpen(false);
                    setCreating(true);
                  }}
                >
                  <UserPlusIcon /> Cadastrar novo cliente{query ? ` “${query}”` : ""}
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value && (
        <Button variant="ghost" size="icon" className="size-9" onClick={() => onChange(null)} aria-label="Remover cliente">
          <XIcon />
        </Button>
      )}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Novo cliente</DialogTitle>
            <DialogDescription>Cadastre agora e ele já fica selecionado no orçamento.</DialogDescription>
          </DialogHeader>
          <ClientForm
            compact
            values={{ name: query }}
            onSaved={(c) => {
              onChange({ id: c.id, name: c.name, company: c.company });
              setCreating(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
