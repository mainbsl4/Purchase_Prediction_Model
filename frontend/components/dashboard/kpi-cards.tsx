"use client";

import {
  Activity,
  Flame,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPercent } from "@/lib/format";
import type { MetricsResponse, PredictionsResponse } from "@/lib/types";

interface KpiCardsProps {
  metrics: MetricsResponse | null;
  predictions: PredictionsResponse | null;
  loading: boolean;
}

export function KpiCards({ metrics, predictions, loading }: KpiCardsProps) {
  if (loading || !metrics) {
    return (
      <section aria-label="Key Performance Indicators" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3.5 w-36" />
            </CardContent>
          </Card>
        ))}
      </section>
    );
  }

  const highCount =
    metrics.high_priority_count ?? predictions?.high_count ?? 0;

  const rocDelta = metrics.roc_auc - 0.5;
  const rocLabel =
    metrics.roc_auc > 0.85
      ? "Check for data leakage (>0.85)"
      : rocDelta > 0
      ? `+${rocDelta.toFixed(2)} above 0.50 random`
      : "At random baseline (0.50)";

  const cards = [
    {
      title: "Total Clients",
      value: metrics.total_clients.toLocaleString(),
      subtext: `${metrics.purchased_clients} confirmed · ${metrics.token_clients} token`,
      icon: Users,
      accent: "text-slate-600 dark:text-slate-300",
      bgAccent: "bg-slate-100 dark:bg-slate-800",
    },
    {
      title: "Overall Purchase Rate",
      value: formatPercent(metrics.purchase_rate),
      subtext: `${metrics.purchased_clients} of ${metrics.total_clients} clients converted`,
      icon: TrendingUp,
      accent: "text-blue-600 dark:text-blue-400",
      bgAccent: "bg-blue-50 dark:bg-blue-950/60",
    },
    {
      title: "Model ROC AUC",
      value: metrics.roc_auc.toFixed(3),
      subtext: `5-fold CV · ${rocLabel}`,
      icon: Activity,
      accent:
        metrics.roc_auc > 0.85
          ? "text-amber-600 dark:text-amber-400"
          : "text-violet-600 dark:text-violet-400",
      bgAccent:
        metrics.roc_auc > 0.85
          ? "bg-amber-50 dark:bg-amber-950/60"
          : "bg-violet-50 dark:bg-violet-950/60",
    },
    {
      title: "High Priority Tokens",
      value: highCount.toLocaleString(),
      subtext: "≥ 60% probability · call first",
      icon: Flame,
      accent: "text-emerald-600 dark:text-emerald-400",
      bgAccent: "bg-emerald-50 dark:bg-emerald-950/60",
    },
  ];

  return (
    <section
      aria-label="Key Performance Indicators"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.title} className="transition-shadow hover:shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {card.title}
              </CardTitle>
              <div className={`rounded-lg p-2 ${card.bgAccent}`}>
                <Icon className={`size-4 ${card.accent}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight tabular-nums">
                {card.value}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {card.subtext}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
