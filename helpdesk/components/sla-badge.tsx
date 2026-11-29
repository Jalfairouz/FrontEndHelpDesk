"use client";

import { useSyncExternalStore } from "react";
import { AlertTriangle, Clock } from "lucide-react";

import { Badge } from "@/components/ui/badge";

interface Props {
  dueAt: string | null | undefined;
  status: string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function formatDuration(ms: number): string {
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(minutes, 1)}m`;
}

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, MINUTE);
  return () => clearInterval(timer);
}

// Rounded to the minute so the value stays stable between renders.
function getNow(): number | null {
  return Math.floor(Date.now() / MINUTE) * MINUTE;
}

// null on the server so the server and browser render the same HTML.
function getServerNow(): number | null {
  return null;
}

export function SlaBadge({ dueAt, status }: Props) {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);

  if (!dueAt || status === "Closed" || now === null) return null;

  const due = new Date(dueAt).getTime();
  if (Number.isNaN(due)) return null;

  const remaining = due - now;

  if (remaining <= 0) {
    return (
      <Badge variant="outline" className="gap-1 border-red-300 text-red-600">
        <AlertTriangle className="h-3 w-3" />
        Overdue by {formatDuration(-remaining)}
      </Badge>
    );
  }

  const nearDeadline = remaining <= DAY;

  return (
    <Badge
      variant="outline"
      className={
        nearDeadline
          ? "gap-1 border-yellow-300 text-yellow-700"
          : "gap-1 border-green-300 text-green-700"
      }
    >
      <Clock className="h-3 w-3" />
      {formatDuration(remaining)} left
    </Badge>
  );
}
