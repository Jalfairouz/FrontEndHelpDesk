"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

import { getSystemTicketsPage } from "@/lib/api";
import { useRequireRole } from "@/hooks/use-require-role";
import { FilterTabs } from "@/components/filter-tabs";
import { TicketPanel } from "@/components/ticket-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { StatusFilter, Ticket } from "@/types";

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 350;

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "", label: "All" },
  { value: "Open", label: "Open" },
  { value: "InProgress", label: "In progress" },
  { value: "Closed", label: "Closed" },
];

function ToggleButton({
  pressed,
  onToggle,
  children,
}: {
  pressed: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      className={cn(
        "rounded-md border px-3 py-1.5 text-sm transition-colors",
        pressed
          ? "border-primary bg-primary/10 text-foreground"
          : "border-input text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export default function AdminTicketsPage() {
  const { ready } = useRequireRole(["Admin"]);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("");
  const [unassigned, setUnassigned] = useState(false);
  const [overdue, setOverdue] = useState(false);

  // What the user types vs. what is actually sent to the server.
  const [queryInput, setQueryInput] = useState("");
  const [search, setSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    async function loadTickets() {
      setLoading(true);
      setError("");

      try {
        const result = await getSystemTicketsPage({
          status: status || undefined,
          unassigned: unassigned ? true : undefined,
          overdue: overdue ? true : undefined,
          search: search || undefined,
          page,
          pageSize: PAGE_SIZE,
        });

        if (cancelled) return;

        setTickets(result.items);
        setTotalCount(result.totalCount);
        setTotalPages(Math.max(result.totalPages, 1));
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load tickets",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTickets();

    return () => {
      cancelled = true;
    };
  }, [ready, status, unassigned, overdue, search, page]);

  function handleSearchChange(value: string) {
    setQueryInput(value);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      setSearch(value.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
  }

  function handleStatusChange(value: StatusFilter) {
    setStatus(value);
    setPage(1);
  }

  function handleUnassignedToggle() {
    setUnassigned((v) => !v);
    setPage(1);
  }

  function handleOverdueToggle() {
    setOverdue((v) => !v);
    setPage(1);
  }

  if (!ready) {
    return <div className="p-6 text-muted-foreground">Loading...</div>;
  }

  const from = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, totalCount);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">System tickets</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {loading
            ? "Loading tickets..."
            : `${totalCount} ticket${totalCount === 1 ? "" : "s"}`}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <FilterTabs
            label="Status"
            value={status}
            onChange={handleStatusChange}
            tabs={STATUS_TABS}
          />

          <ToggleButton pressed={unassigned} onToggle={handleUnassignedToggle}>
            Unassigned only
          </ToggleButton>

          <ToggleButton pressed={overdue} onToggle={handleOverdueToggle}>
            Overdue only
          </ToggleButton>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search title or category"
            value={queryInput}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <Skeleton className="h-80 w-full rounded-lg" />
      ) : tickets.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">
          No tickets match these filters.
        </div>
      ) : (
        <TicketPanel
          variant="light"
          title="Tickets"
          tickets={tickets}
          canAssign
        />
      )}

      {totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            {from}–{to} of {totalCount}
          </span>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>

            <span>
              Page {page} of {totalPages}
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
