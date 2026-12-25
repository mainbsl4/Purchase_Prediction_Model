import type { PriorityBand } from "./types";

export function formatBDT(amount: number): string {
  if (!Number.isFinite(amount)) return "BDT 0";
  return `BDT ${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(amount)}`;
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "0.0%";
  return `${value.toFixed(decimals)}%`;
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Not trained yet";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function getBandStyles(band: PriorityBand): {
  badgeClass: string;
  barClass: string;
  dotClass: string;
  description: string;
} {
  switch (band) {
    case "High":
      return {
        badgeClass:
          "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
        barClass: "bg-emerald-500",
        dotClass: "bg-emerald-500",
        description: "≥ 60% probability",
      };
    case "Medium":
      return {
        badgeClass:
          "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
        barClass: "bg-amber-500",
        dotClass: "bg-amber-500",
        description: "40% – 59% probability",
      };
    case "Low":
      return {
        badgeClass:
          "bg-slate-500/15 text-slate-700 border-slate-500/30 dark:text-slate-300",
        barClass: "bg-slate-400",
        dotClass: "bg-slate-400",
        description: "< 40% probability",
      };
  }
}
