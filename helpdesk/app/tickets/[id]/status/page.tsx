"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import {
  addCommentToTicket,
  getAllowedTransitions,
  getTicketById,
  updateTicketStatus,
} from "@/lib/api";
import { getStatusClass } from "@/lib/ticket-ui";
import { useRequireRole } from "@/hooks/use-require-role";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TicketDetails, TicketStatus } from "@/types";

const STATUS_LABELS: Record<TicketStatus, string> = {
  Open: "Open",
  InProgress: "In Progress",
  Closed: "Closed",
};

export default function ChangeTicketStatusPage() {
  const router = useRouter();
  const params = useParams();
  const ticketId = params.id as string;

  const { ready } = useRequireRole(["Technician", "Admin"]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [ticket, setTicket] = useState<TicketDetails | null>(null);
  const [transitions, setTransitions] = useState<TicketStatus[]>([]);
  const [status, setStatus] = useState<TicketStatus | "">("");
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    async function load() {
      try {
        const [ticketData, allowed] = await Promise.all([
          getTicketById(ticketId),
          getAllowedTransitions(ticketId),
        ]);

        if (cancelled) return;

        setTicket(ticketData);
        setTransitions(allowed);
        setStatus(allowed[0] ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load ticket",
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
  }, [ready, ticketId]);

  const handleSubmit = async () => {
    if (!status) return;

    setError("");

    if (status === "Closed" && !comment.trim()) {
      setError("Please add a comment before closing the ticket.");
      return;
    }

    setSaving(true);

    try {
      if (status === "Closed") {
        await addCommentToTicket(ticketId, comment.trim());
      }

      await updateTicketStatus(ticketId, status);
      router.push(`/tickets/${ticketId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to change status");
    } finally {
      setSaving(false);
    }
  };

  if (!ready || loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="container mx-auto max-w-3xl p-6">
      <div className="rounded-lg border bg-card p-6 text-card-foreground">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl">Change status</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Only the changes allowed for this ticket are listed.
            </p>
          </div>

          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>

        <div className="mt-6 space-y-6">
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {ticket && (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 truncate text-sm">{ticket.title}</p>
                <Badge className={getStatusClass(ticket.status)}>
                  {STATUS_LABELS[ticket.status as TicketStatus] ??
                    ticket.status}
                </Badge>
              </div>
            </div>
          )}

          {transitions.length === 0 ? (
            <div className="rounded-md border p-3 text-sm text-muted-foreground">
              {ticket?.status === "Closed"
                ? "This ticket is closed and can no longer be changed."
                : "No status changes are available for this ticket."}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label>New status</Label>

                <Select
                  value={status}
                  onValueChange={(value) => setStatus(value as TicketStatus)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>

                  <SelectContent>
                    {transitions.map((item) => (
                      <SelectItem key={item} value={item}>
                        {STATUS_LABELS[item]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {status === "Closed" && (
                <div className="space-y-2">
                  <Label htmlFor="comment">Comment</Label>
                  <Textarea
                    id="comment"
                    placeholder="Add a comment before closing the ticket..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="min-h-[120px]"
                  />
                </div>
              )}

              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => router.back()}
                  disabled={saving}
                >
                  Cancel
                </Button>

                <Button onClick={handleSubmit} disabled={saving || !status}>
                  {saving ? "Saving..." : "Change status"}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
