"use client";

import { useEffect, useState } from "react";

import { getSlaSettings, updateSlaSetting } from "@/lib/api";
import { useRequireRole } from "@/hooks/use-require-role";
import { formatDate } from "@/lib/ticket-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { SlaSetting, TicketCategory } from "@/types";

export default function AdminSlaPage() {
  const { ready } = useRequireRole(["Admin"]);

  const [settings, setSettings] = useState<SlaSetting[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingCategory, setSavingCategory] = useState<string | null>(null);
  const [savedCategory, setSavedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    async function load() {
      try {
        const data = await getSlaSettings();
        if (cancelled) return;

        setSettings(data);
        setDrafts(
          Object.fromEntries(
            data.map((item) => [item.category, String(item.days)]),
          ),
        );
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load SLA settings",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [ready]);

  const handleSave = async (category: TicketCategory) => {
    const days = Number(drafts[category]);

    if (!Number.isInteger(days) || days < 1 || days > 60) {
      setError("Days must be a whole number between 1 and 60.");
      return;
    }

    setError("");
    setSavedCategory(null);
    setSavingCategory(category);

    try {
      const updated = await updateSlaSetting(category, days);

      setSettings((current) =>
        current.map((item) => (item.category === category ? updated : item)),
      );
      setSavedCategory(category);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSavingCategory(null);
    }
  };

  if (!ready || loading) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">SLA settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Working days allowed to resolve a ticket, by category. Friday and
          Saturday are not counted. A change applies to new tickets and to
          tickets whose category is edited.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <ul className="divide-y rounded-lg border">
        {settings.map((item) => {
          const draft = drafts[item.category] ?? String(item.days);
          const unchanged = draft === String(item.days);
          const saving = savingCategory === item.category;

          return (
            <li
              key={item.category}
              className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.category}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Updated {formatDate(item.updatedAt)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  min={1}
                  max={60}
                  aria-label={`${item.category} working days`}
                  className="h-9 w-24"
                  value={draft}
                  onChange={(e) =>
                    setDrafts((current) => ({
                      ...current,
                      [item.category]: e.target.value,
                    }))
                  }
                />

                <span className="w-12 text-sm text-muted-foreground">
                  {draft === "1" ? "day" : "days"}
                </span>

                {savedCategory === item.category && unchanged ? (
                  <span className="w-16 text-right text-sm text-muted-foreground">
                    Saved
                  </span>
                ) : (
                  <Button
                    size="sm"
                    className="w-16"
                    disabled={unchanged || saving}
                    onClick={() => handleSave(item.category)}
                  >
                    {saving ? "..." : "Save"}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
