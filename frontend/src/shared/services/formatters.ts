/** Utilitaires purs de formatage (dates, scores, libellés de visibilité et urgence). */

import type { QuestionStatus, UrgencyLevel, UserRole, VisibilityLevel } from "../types/api";

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTimeUtc(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

export function formatPercent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

export function visibilityLabel(v: VisibilityLevel): string {
  switch (v) {
    case "public":
      return "Public";
    case "summary_only":
      return "Summary only";
    case "restricted":
      return "Restricted (ACL)";
  }
}

export function urgencyLabel(level: UrgencyLevel): string {
  switch (level) {
    case "normal":
      return "Normal";
    case "high":
      return "Priority";
    case "critical":
      return "Critical urgency";
  }
}

export function roleLabel(role: UserRole): string {
  const map: Record<UserRole, string> = {
    intern: "Intern",
    employee: "Employee",
    expert: "Expert",
    manager: "Manager",
    director: "Director",
    admin: "Administrator",
  };
  return map[role];
}

export function questionStatusLabel(status: QuestionStatus | string): string {
  switch (status) {
    case "open":
      return "Open";
    case "sent":
      return "Sent";
    case "rerouted":
      return "Rerouted";
    case "resolved":
      return "Resolved";
    case "unresolved":
      return "Unresolved";
    case "unknown":
      return "Unknown";
    default:
      return status;
  }
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function addDaysDateInput(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
