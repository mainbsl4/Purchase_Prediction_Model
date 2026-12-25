import type {
  AnalyticsBucket,
  AnalyticsResponse,
  ConfusionMatrix,
  DashboardData,
  MetricsResponse,
  PredictionItem,
  PredictionsResponse,
  PriorityBand,
  TrainResponse,
} from "./types";

const DEFAULT_API_BASE = "http://localhost:8000";

export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_BASE).replace(/\/+$/, "");
}

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

function toPercent(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  // Normalize 0..1 ratios to 0..100 percentages when appropriate
  if (num > 0 && num <= 1) return Number((num * 100).toFixed(1));
  return Number(num.toFixed(1));
}

function toBand(probability: number, rawBand?: unknown): PriorityBand {
  if (rawBand === "High" || rawBand === "Medium" || rawBand === "Low") {
    return rawBand;
  }
  if (probability >= 60) return "High";
  if (probability >= 40) return "Medium";
  return "Low";
}

function normalizeConfusionMatrix(raw: unknown): ConfusionMatrix {
  if (Array.isArray(raw) && raw.length === 2 && Array.isArray(raw[0]) && Array.isArray(raw[1])) {
    return {
      tn: Number(raw[0][0]) || 0,
      fp: Number(raw[0][1]) || 0,
      fn: Number(raw[1][0]) || 0,
      tp: Number(raw[1][1]) || 0,
    };
  }
  const obj = (raw ?? {}) as Record<string, unknown>;
  return {
    tn: Number(obj.tn ?? obj.true_negative ?? 0),
    fp: Number(obj.fp ?? obj.false_positive ?? 0),
    fn: Number(obj.fn ?? obj.false_negative ?? 0),
    tp: Number(obj.tp ?? obj.true_positive ?? 0),
  };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to reach backend API";
    throw new ApiError(message, 0, true);
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string; message?: string };
      if (body?.detail) detail = body.detail;
      else if (body?.message) detail = body.message;
    } catch {
      // Ignore non-JSON error body
    }
    throw new ApiError(detail, response.status, false);
  }

  return (await response.json()) as T;
}

export async function fetchMetrics(): Promise<MetricsResponse> {
  const raw = await requestJson<Record<string, unknown>>("/metrics");
  const total = Number(raw.total_clients ?? 158);
  const purchased = Number(raw.purchased_clients ?? 68);
  const token = Number(raw.token_clients ?? total - purchased);

  return {
    total_clients: total,
    purchased_clients: purchased,
    token_clients: token,
    purchase_rate: toPercent(raw.purchase_rate, (purchased / Math.max(total, 1)) * 100),
    roc_auc: Number(Number(raw.roc_auc ?? 0).toFixed(3)),
    precision: toPercent(raw.precision, 0),
    recall: toPercent(raw.recall, 0),
    accuracy: raw.accuracy !== undefined ? toPercent(raw.accuracy, 0) : undefined,
    baseline_accuracy: toPercent(raw.baseline_accuracy ?? 57.0, 57.0),
    confusion_matrix: normalizeConfusionMatrix(raw.confusion_matrix),
    high_priority_count:
      raw.high_priority_count !== undefined ? Number(raw.high_priority_count) : undefined,
    trained_at: (raw.trained_at as string | null | undefined) ?? null,
  };
}

export async function fetchPredictions(): Promise<PredictionsResponse> {
  const raw = await requestJson<Record<string, unknown> | Record<string, unknown>[]>(
    "/predictions"
  );
  const listRaw = Array.isArray(raw)
    ? raw
    : ((raw.predictions ?? raw.items ?? raw.clients ?? []) as Record<string, unknown>[]);

  const predictions: PredictionItem[] = listRaw
    .map((item) => {
      const probRaw = Number(item.probability ?? item.predicted_probability ?? 0);
      const probability = probRaw > 0 && probRaw <= 1
        ? Number((probRaw * 100).toFixed(1))
        : Number(probRaw.toFixed(1));

      return {
        client_id: (item.client_id as string | number) ?? "N/A",
        officer: String(item.officer ?? "Unassigned"),
        sales_price: Number(item.sales_price ?? 0),
        probability,
        band: toBand(probability, item.band ?? item.priority_band),
        booking_date: item.booking_date ? String(item.booking_date) : undefined,
        share_qty: item.share_qty !== undefined ? Number(item.share_qty) : undefined,
      };
    })
    .sort((a, b) => b.probability - a.probability);

  const highCount = predictions.filter((p) => p.band === "High").length;
  const mediumCount = predictions.filter((p) => p.band === "Medium").length;
  const lowCount = predictions.filter((p) => p.band === "Low").length;

  return {
    predictions,
    total_token_clients: predictions.length,
    high_count: highCount,
    medium_count: mediumCount,
    low_count: lowCount,
  };
}

function normalizeBuckets(rawList: unknown): AnalyticsBucket[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.map((entry) => {
    const item = entry as Record<string, unknown>;
    return {
      label: String(
        item.label ??
          item.bucket ??
          item.group ??
          item.share_qty ??
          item.discount_pct ??
          item.officer ??
          "Unknown"
      ),
      purchase_rate: toPercent(item.purchase_rate ?? item.conversion_rate ?? 0),
      client_count: Number(item.client_count ?? item.count ?? item.total ?? 0),
      purchased_count:
        item.purchased_count !== undefined ? Number(item.purchased_count) : undefined,
    };
  });
}

export async function fetchAnalytics(): Promise<AnalyticsResponse> {
  const raw = await requestJson<Record<string, unknown>>("/analytics");
  return {
    by_share_qty: normalizeBuckets(raw.by_share_qty ?? raw.share_qty),
    by_discount_pct: normalizeBuckets(raw.by_discount_pct ?? raw.discount_pct ?? raw.by_discount),
    by_officer: normalizeBuckets(raw.by_officer ?? raw.officer),
  };
}

export async function fetchDashboardData(): Promise<DashboardData> {
  const [metrics, predictions, analytics] = await Promise.all([
    fetchMetrics(),
    fetchPredictions(),
    fetchAnalytics(),
  ]);
  return { metrics, predictions, analytics };
}

export async function trainModel(): Promise<TrainResponse> {
  return requestJson<TrainResponse>("/train", {
    method: "POST",
  });
}
