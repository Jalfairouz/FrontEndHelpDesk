import {
  Bell,
  Clock,
  MessageSquare,
  Ticket,
  TicketPlus,
  TriangleAlert,
  UserCheck,
  UserX,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const STYLES: Record<string, { icon: LucideIcon; tone: string }> = {
  TicketCreated: {
    icon: TicketPlus,
    tone: "bg-emerald-500/10 text-emerald-600",
  },
  TicketAssigned: { icon: UserCheck, tone: "bg-sky-500/10 text-sky-600" },
  StatusChanged: { icon: Ticket, tone: "bg-violet-500/10 text-violet-600" },
  CommentAdded: { icon: MessageSquare, tone: "bg-blue-500/10 text-blue-600" },
  PriorityEscalated: {
    icon: TriangleAlert,
    tone: "bg-red-500/10 text-red-600",
  },
  TicketUnassigned: { icon: UserX, tone: "bg-orange-500/10 text-orange-600" },
  DueSoon: { icon: Clock, tone: "bg-amber-500/10 text-amber-600" },
};

const FALLBACK = { icon: Bell, tone: "bg-muted text-muted-foreground" };

export function NotificationIcon({
  type,
  className,
}: {
  type?: string | null;
  className?: string;
}) {
  const { icon: Icon, tone } = (type && STYLES[type]) || FALLBACK;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
        tone,
        className,
      )}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}
