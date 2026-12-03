import type {
  ChangeUserRoleInput,
  ChangeUserStatusInput,
  CreateTicketInput,
  CreateUserInput,
  LoginResponse,
  MeResponse,
  RegisterResponse,
  Technician,
  Ticket,
  TicketCategory,
  TicketComment,
  TicketDetails,
  TicketStatus,
  UpdateTicketInput,
  UpdateUserInput,
  LogsPage,
  UserDetails,
  NotificationItem,
  SlaSetting,
} from "@/types";
import { clearToken, getToken } from "./auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

async function readErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  try {
    const body = await res.json();

    if (body?.message) {
      return Array.isArray(body.message)
        ? body.message.join(" | ")
        : String(body.message);
    }

    if (body?.errors && typeof body.errors === "object") {
      const all = Object.values(body.errors).flat().map(String);
      if (all.length > 0) return all.join(" | ");
    }

    if (body?.error) return String(body.error);
    if (body?.title) return String(body.title);
  } catch {}

  return fallback;
}

type RequestOptions = RequestInit & {
  auth?: boolean;
};

export async function request<T>(
  path: string,
  { auth = true, ...options }: RequestOptions = {},
): Promise<T> {
  const token = auth ? getToken() : null;

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401 && auth) {
    clearToken();

    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }

    throw new ApiError("Session expired", 401);
  }

  if (res.status === 403) {
    throw new ApiError("You don't have permission to do this.", 403);
  }

  if (!res.ok) {
    throw new ApiError(
      await readErrorMessage(res, `Request failed (${res.status})`),
      res.status,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export async function loginUser(
  email: string,
  password: string,
): Promise<LoginResponse> {
  const data = await request<LoginResponse>("/api/auth/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ email, password }),
  });

  if (!data?.accessToken) {
    throw new Error("لم يتم استلام accessToken من الـ Backend");
  }

  return data;
}

export async function registerUser(
  email: string,
  password: string,
  firstName: string,
  lastName: string,
): Promise<RegisterResponse> {
  return request<RegisterResponse>("/api/auth/register", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ email, password, firstName, lastName }),
  });
}

export async function getTickets(): Promise<Ticket[]> {
  return request<Ticket[]>("/api/tickets");
}

export async function getAssignedTickets(): Promise<Ticket[]> {
  return request<Ticket[]>("/api/tickets/assigned");
}

export async function getSystemTicketsPage(params?: {
  status?: TicketStatus;
  unassigned?: boolean;
  overdue?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<Paged<Ticket>> {
  const searchParams = new URLSearchParams();

  if (params?.status) searchParams.set("status", params.status);
  if (params?.unassigned !== undefined) {
    searchParams.set("unassigned", String(params.unassigned));
  }
  if (params?.overdue !== undefined) {
    searchParams.set("overdue", String(params.overdue));
  }
  if (params?.search) searchParams.set("search", params.search);
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.pageSize) searchParams.set("pageSize", String(params.pageSize));

  const query = searchParams.toString();

  return request<Paged<Ticket>>(
    `/api/tickets/system${query ? `?${query}` : ""}`,
  );
}

// Kept so older callers keep working: first 100 tickets.
export async function getSystemTickets(params?: {
  status?: TicketStatus;
  unassigned?: boolean;
  overdue?: boolean;
}): Promise<Ticket[]> {
  const result = await getSystemTicketsPage({ ...params, pageSize: 100 });
  return result.items;
}

export async function createTicket(data: CreateTicketInput): Promise<Ticket> {
  return request<Ticket>("/api/tickets", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getTicketById(ticketId: string): Promise<TicketDetails> {
  return request<TicketDetails>(`/api/tickets/${ticketId}`);
}

export async function updateTicket(
  ticketId: string,
  data: UpdateTicketInput,
): Promise<TicketDetails> {
  return request<TicketDetails>(`/api/tickets/${ticketId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
): Promise<TicketDetails> {
  return request<TicketDetails>(`/api/tickets/${ticketId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function getAllowedTransitions(
  ticketId: string,
): Promise<TicketStatus[]> {
  return request<TicketStatus[]>(
    `/api/tickets/${ticketId}/allowed-transitions`,
  );
}

export async function deleteTicket(ticketId: string): Promise<void> {
  return request<void>(`/api/tickets/${ticketId}`, { method: "DELETE" });
}

export async function assignTicketToTechnician(
  ticketId: string,
  technicianId: string,
): Promise<TicketDetails> {
  return request<TicketDetails>(`/api/tickets/${ticketId}/assign`, {
    method: "PATCH",
    body: JSON.stringify({ technicianId }),
  });
}

export async function getCommentsByTicketId(
  ticketId: string,
): Promise<TicketComment[]> {
  return request<TicketComment[]>(`/api/tickets/${ticketId}/comments`);
}

export async function addCommentToTicket(
  ticketId: string,
  content: string,
): Promise<TicketComment> {
  return request<TicketComment>(`/api/tickets/${ticketId}/comments`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export async function getMe(): Promise<MeResponse> {
  return request<MeResponse>("/api/users/me");
}

export async function getUsersPage(params?: {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: string;
  isActive?: boolean;
}): Promise<Paged<UserDetails>> {
  const searchParams = new URLSearchParams();

  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.pageSize) searchParams.set("pageSize", String(params.pageSize));
  if (params?.search) searchParams.set("search", params.search);
  if (params?.role) searchParams.set("role", params.role);
  if (params?.isActive !== undefined) {
    searchParams.set("isActive", String(params.isActive));
  }

  const query = searchParams.toString();

  return request<Paged<UserDetails>>(`/api/users${query ? `?${query}` : ""}`);
}

export async function getUsers(): Promise<UserDetails[]> {
  const result = await getUsersPage({ pageSize: 100 });
  return result.items;
}

export async function getUserById(userId: string): Promise<UserDetails> {
  return request<UserDetails>(`/api/users/${userId}`);
}

export async function createUser(data: CreateUserInput): Promise<UserDetails> {
  return request<UserDetails>("/api/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateUser(
  userId: string,
  data: UpdateUserInput,
): Promise<UserDetails> {
  return request<UserDetails>(`/api/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function changeUserRole(
  userId: string,
  data: ChangeUserRoleInput,
): Promise<UserDetails> {
  return request<UserDetails>(`/api/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function changeUserStatus(
  userId: string,
  data: ChangeUserStatusInput,
): Promise<UserDetails> {
  return request<UserDetails>(`/api/users/${userId}/active-status`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteUser(userId: string): Promise<void> {
  return request<void>(`/api/users/${userId}`, { method: "DELETE" });
}

export async function getTechnicians(): Promise<Technician[]> {
  return request<Technician[]>("/api/users/Technicians");
}

export async function getNotifications(
  params: { take?: number; skip?: number } = {},
): Promise<NotificationItem[]> {
  const search = new URLSearchParams({
    take: String(params.take ?? 20),
    skip: String(params.skip ?? 0),
  });

  return request<NotificationItem[]>(`/api/notifications?${search}`);
}

export async function getUnreadCount(): Promise<number> {
  const data = await request<{ unreadCount: number }>(
    "/api/notifications/unread-count",
  );
  return data.unreadCount;
}

export async function markNotificationRead(id: string): Promise<void> {
  await request(`/api/notifications/${id}/read`, { method: "PATCH" });
}

export async function markAllNotificationsRead(): Promise<void> {
  await request("/api/notifications/read-all", { method: "PATCH" });
}

export async function getLogs(page = 1, size = 50): Promise<LogsPage> {
  return request<LogsPage>(`/api/logs?page=${page}&size=${size}`);
}

export async function getSlaSettings(): Promise<SlaSetting[]> {
  return request<SlaSetting[]>("/api/tickets/sla-settings");
}

export async function updateSlaSetting(
  category: TicketCategory,
  days: number,
): Promise<SlaSetting> {
  return request<SlaSetting>(`/api/tickets/sla-settings/${category}`, {
    method: "PUT",
    body: JSON.stringify({ days }),
  });
}

export async function getSlaEstimates(): Promise<SlaSetting[]> {
  return request<SlaSetting[]>("/api/tickets/sla-estimates");
}
