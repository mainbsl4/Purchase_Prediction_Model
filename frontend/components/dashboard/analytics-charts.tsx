"use client";

import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import type { AnalyticsBucket, AnalyticsResponse } from "@/lib/types";

interface AnalyticsChartsProps {
  analytics: AnalyticsResponse | null;
  loading: boolean;
}

const shareQtyConfig = {
  purchase_rate: {
    label: "Purchase Rate (%)",
    color: "#2563eb",
  },
} satisfies ChartConfig;

const discountConfig = {
  purchase_rate: {
    label: "Purchase Rate (%)",
    color: "#059669",
  },
} satisfies ChartConfig;

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: AnalyticsBucket;
  }>;
}

function BucketTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const bucket = payload[0].payload;

  return (
    <div className="rounded-lg border bg-background/95 px-3 py-2 text-xs shadow-md backdrop-blur">
      <div className="font-semibold text-foreground">{bucket.label}</div>
      <div className="mt-1 flex items-center justify-between gap-4 text-muted-foreground">
        <span>Purchase rate:</span>
        <span className="font-semibold tabular-nums text-foreground">
          {bucket.purchase_rate.toFixed(1)}%
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-muted-foreground">
        <span>Clients:</span>
        <span className="font-medium tabular-nums text-foreground">
          {bucket.client_count}
          {bucket.purchased_count !== undefined
            ? ` (${bucket.purchased_count} bought)`
            : ""}
        </span>
      </div>
    </div>
  );
}

export function AnalyticsCharts({ analytics, loading }: AnalyticsChartsProps) {
  if (loading || !analytics) {
    return (
      <section
        aria-label="Conversion Analytics"
        className="grid gap-4 lg:grid-cols-2"
      >
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-52" />
              <Skeleton className="h-4 w-64" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[240px] w-full" />
            </CardContent>
          </Card>
        ))}
      </section>
    );
  }

  return (
    <section aria-label="Conversion Analytics" className="space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="size-4 text-muted-foreground" />
        <h2 className="text-base font-semibold tracking-tight">
          Conversion Analytics
        </h2>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Chart 1: Purchase Rate by Share Quantity */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Purchase Rate by Share Quantity
            </CardTitle>
            <CardDescription>
              Conversion rate (%) grouped by number of shares booked
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.by_share_qty.length === 0 ? (
              <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
                No share quantity analytics available.
              </div>
            ) : (
              <ChartContainer
                config={shareQtyConfig}
                className="h-[240px] w-full aspect-auto"
              >
                <BarChart
                  data={analytics.by_share_qty}
                  margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(0,0,0,0.04)" }}
                    content={<BucketTooltip />}
                  />
                  <Bar
                    dataKey="purchase_rate"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Chart 2: Purchase Rate by Discount */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Purchase Rate by Discount (%)
            </CardTitle>
            <CardDescription>
              Conversion rate across discount brackets (missing values shown as
              unknown)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.by_discount_pct.length === 0 ? (
              <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
                No discount analytics available.
              </div>
            ) : (
              <ChartContainer
                config={discountConfig}
                className="h-[240px] w-full aspect-auto"
              >
                <BarChart
                  data={analytics.by_discount_pct}
                  margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(0,0,0,0.04)" }}
                    content={<BucketTooltip />}
                  />
                  <Bar
                    dataKey="purchase_rate"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  >
                    {analytics.by_discount_pct.map((entry, idx) => {
                      const isUnknown = entry.label
                        .toLowerCase()
                        .includes("unknown");
                      return (
                        <Cell
                          key={`cell-${idx}`}
                          fill={isUnknown ? "#94a3b8" : "#059669"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
