"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  PhoneCall,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBDT, formatPercent, getBandStyles } from "@/lib/format";
import type { PredictionsResponse, PriorityBand } from "@/lib/types";

interface PredictionsTableProps {
  predictions: PredictionsResponse | null;
  loading: boolean;
}

type SortField =
  | "client_id"
  | "officer"
  | "sales_price"
  | "probability"
  | "band";
type SortDirection = "asc" | "desc";
type BandFilter = "All" | PriorityBand;
type PriceFilter = "All" | "lt200k" | "200k_500k" | "gt500k";

const BAND_RANK: Record<PriorityBand, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

function SortIcon({
  field,
  activeField,
  direction,
}: {
  field: SortField;
  activeField: SortField;
  direction: SortDirection;
}) {
  if (field !== activeField) {
    return <ArrowUpDown className="ml-1 size-3.5 opacity-45" />;
  }
  return direction === "asc" ? (
    <ArrowUp className="ml-1 size-3.5 text-primary" />
  ) : (
    <ArrowDown className="ml-1 size-3.5 text-primary" />
  );
}

export function PredictionsTable({
  predictions,
  loading,
}: PredictionsTableProps) {
  const [sortField, setSortField] = useState<SortField>("probability");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const [clientIdFilter, setClientIdFilter] = useState("");
  const [officerFilter, setOfficerFilter] = useState("All");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("All");
  const [bandFilter, setBandFilter] = useState<BandFilter>("All");

  const officers = useMemo(() => {
    if (!predictions) return [];
    const unique = Array.from(
      new Set(predictions.predictions.map((p) => p.officer))
    );
    return unique.sort((a, b) => a.localeCompare(b));
  }, [predictions]);

  const hasActiveFilters =
    clientIdFilter.trim() !== "" ||
    officerFilter !== "All" ||
    priceFilter !== "All" ||
    bandFilter !== "All";

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection(field === "client_id" || field === "officer" ? "asc" : "desc");
    }
  };

  const resetFilters = () => {
    setClientIdFilter("");
    setOfficerFilter("All");
    setPriceFilter("All");
    setBandFilter("All");
    setSortField("probability");
    setSortDirection("desc");
  };

  const filteredAndSorted = useMemo(() => {
    if (!predictions) return [];
    const idQuery = clientIdFilter.trim().toLowerCase();

    const filtered = predictions.predictions.filter((item) => {
      if (idQuery && !String(item.client_id).toLowerCase().includes(idQuery)) {
        return false;
      }
      if (officerFilter !== "All" && item.officer !== officerFilter) {
        return false;
      }
      if (bandFilter !== "All" && item.band !== bandFilter) {
        return false;
      }
      if (priceFilter === "lt200k" && item.sales_price >= 200000) {
        return false;
      }
      if (
        priceFilter === "200k_500k" &&
        (item.sales_price < 200000 || item.sales_price > 500000)
      ) {
        return false;
      }
      if (priceFilter === "gt500k" && item.sales_price <= 500000) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "client_id":
          cmp = String(a.client_id).localeCompare(String(b.client_id), undefined, {
            numeric: true,
          });
          break;
        case "officer":
          cmp = a.officer.localeCompare(b.officer);
          break;
        case "sales_price":
          cmp = a.sales_price - b.sales_price;
          break;
        case "probability":
          cmp = a.probability - b.probability;
          break;
        case "band":
          cmp = BAND_RANK[a.band] - BAND_RANK[b.band];
          break;
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [
    predictions,
    clientIdFilter,
    officerFilter,
    priceFilter,
    bandFilter,
    sortField,
    sortDirection,
  ]);

  if (loading || !predictions) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-60" />
          <Skeleton className="h-4 w-80" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <PhoneCall className="size-4 text-emerald-600 dark:text-emerald-400" />
            Ranked Token Clients
          </CardTitle>
          <CardDescription>
            Showing {filteredAndSorted.length} of{" "}
            {predictions.total_token_clients} token clients. Click column
            headers to sort or use the header filters.
          </CardDescription>
        </div>

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="h-8 text-xs text-muted-foreground print:hidden"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset
          </Button>
        )}
      </CardHeader>

      <CardContent className="px-0 pb-0">
        <div className="max-h-[480px] overflow-auto border-t print:max-h-none print:overflow-visible">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur print:static">
              {/* Row 1: Sortable Column Headers */}
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">
                  <button
                    type="button"
                    onClick={() => handleSort("client_id")}
                    className="inline-flex items-center font-medium hover:text-primary"
                  >
                    Client ID
                    <SortIcon
                      field="client_id"
                      activeField={sortField}
                      direction={sortDirection}
                    />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => handleSort("officer")}
                    className="inline-flex items-center font-medium hover:text-primary"
                  >
                    Sales Officer
                    <SortIcon
                      field="officer"
                      activeField={sortField}
                      direction={sortDirection}
                    />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("sales_price")}
                    className="inline-flex items-center justify-end font-medium hover:text-primary"
                  >
                    Sales Price
                    <SortIcon
                      field="sales_price"
                      activeField={sortField}
                      direction={sortDirection}
                    />
                  </button>
                </TableHead>
                <TableHead className="w-56">
                  <button
                    type="button"
                    onClick={() => handleSort("probability")}
                    className="inline-flex items-center font-medium hover:text-primary"
                  >
                    Predicted Probability
                    <SortIcon
                      field="probability"
                      activeField={sortField}
                      direction={sortDirection}
                    />
                  </button>
                </TableHead>
                <TableHead className="pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("band")}
                    className="inline-flex items-center justify-end font-medium hover:text-primary"
                  >
                    Priority Band
                    <SortIcon
                      field="band"
                      activeField={sortField}
                      direction={sortDirection}
                    />
                  </button>
                </TableHead>
              </TableRow>

              {/* Row 2: Column Filters inside Table Head */}
              <TableRow className="bg-muted/60 hover:bg-muted/60 print:hidden">
                <TableHead className="h-9 py-1.5 pl-4">
                  <Input
                    value={clientIdFilter}
                    onChange={(e) => setClientIdFilter(e.target.value)}
                    placeholder="Filter ID..."
                    className="h-7 w-28 bg-background text-xs"
                    aria-label="Filter by Client ID"
                  />
                </TableHead>
                <TableHead className="h-9 py-1.5">
                  <Select
                    value={officerFilter}
                    onValueChange={(val) => setOfficerFilter(val ?? "All")}
                  >
                    <SelectTrigger
                      size="sm"
                      className="h-7 w-36 bg-background text-xs"
                      aria-label="Filter by Sales Officer"
                    >
                      <SelectValue placeholder="All Officers" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All">All Officers</SelectItem>
                      {officers.map((officer) => (
                        <SelectItem key={officer} value={officer}>
                          {officer}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableHead>
                <TableHead className="h-9 py-1.5 text-right">
                  <div className="flex justify-end">
                    <Select
                      value={priceFilter}
                      onValueChange={(val) =>
                        setPriceFilter((val as PriceFilter) ?? "All")
                      }
                    >
                      <SelectTrigger
                        size="sm"
                        className="h-7 w-32 bg-background text-xs"
                        aria-label="Filter by Sales Price"
                      >
                        <SelectValue placeholder="All Prices" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All Prices</SelectItem>
                        <SelectItem value="lt200k">&lt; BDT 200k</SelectItem>
                        <SelectItem value="200k_500k">BDT 200k – 500k</SelectItem>
                        <SelectItem value="gt500k">&gt; BDT 500k</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </TableHead>
                <TableHead className="h-9 py-1.5 text-xs font-normal text-muted-foreground">
                  {sortField === "probability"
                    ? sortDirection === "desc"
                      ? "Highest first"
                      : "Lowest first"
                    : "Click header to sort"}
                </TableHead>
                <TableHead className="h-9 py-1.5 pr-4 text-right">
                  <div className="flex justify-end">
                    <Select
                      value={bandFilter}
                      onValueChange={(val) =>
                        setBandFilter((val as BandFilter) ?? "All")
                      }
                    >
                      <SelectTrigger
                        size="sm"
                        className="h-7 w-28 bg-background text-xs"
                        aria-label="Filter by Priority Band"
                      >
                        <SelectValue placeholder="All Bands" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All Bands</SelectItem>
                        <SelectItem value="High">High</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="Low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {filteredAndSorted.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    No token clients match the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredAndSorted.map((client) => {
                  const styles = getBandStyles(client.band);
                  return (
                    <TableRow key={String(client.client_id)}>
                      <TableCell className="pl-4 font-mono font-medium tabular-nums">
                        {client.client_id}
                      </TableCell>
                      <TableCell>{client.officer}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatBDT(client.sales_price)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full transition-all ${styles.barClass}`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(0, client.probability)
                                )}%`,
                              }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono text-xs font-semibold tabular-nums">
                            {formatPercent(client.probability)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        <Badge variant="outline" className={styles.badgeClass}>
                          <span
                            className={`mr-1 size-1.5 rounded-full ${styles.dotClass}`}
                          />
                          {client.band}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
