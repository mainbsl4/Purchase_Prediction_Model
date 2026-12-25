export type PriorityBand = "High" | "Medium" | "Low";

export interface ConfusionMatrix {
  tn: number;
  fp: number;
  fn: number;
  tp: number;
}

export interface MetricsResponse {
  total_clients: number;
  purchased_clients: number;
  token_clients: number;
  purchase_rate: number; // 0-100 percentage
  roc_auc: number; // 0-1 score
  precision: number; // 0-1 or 0-100 (normalized to 0-100 in client)
  recall: number; // 0-1 or 0-100 (normalized to 0-100 in client)
  accuracy?: number; // 0-100 percentage
  baseline_accuracy: number; // 57.0
  confusion_matrix: ConfusionMatrix;
  high_priority_count?: number;
  trained_at: string | null;
}

export interface PredictionItem {
  client_id: string | number;
  officer: string;
  sales_price: number;
  probability: number; // 0-100 percentage
  band: PriorityBand;
  booking_date?: string;
  share_qty?: number;
}

export interface PredictionsResponse {
  predictions: PredictionItem[];
  total_token_clients: number;
  high_count: number;
  medium_count: number;
  low_count: number;
}

export interface AnalyticsBucket {
  label: string;
  purchase_rate: number; // 0-100 percentage
  client_count: number;
  purchased_count?: number;
}

export interface AnalyticsResponse {
  by_share_qty: AnalyticsBucket[];
  by_discount_pct: AnalyticsBucket[];
  by_officer: AnalyticsBucket[];
}

export interface TrainResponse {
  status: string;
  message?: string;
  metrics?: MetricsResponse;
  trained_at?: string;
}

export interface DashboardData {
  metrics: MetricsResponse;
  predictions: PredictionsResponse;
  analytics: AnalyticsResponse;
}
