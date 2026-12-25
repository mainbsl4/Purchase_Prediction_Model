"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AlertCircle, CheckCircle2, Play, Printer } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  ApiError,
  fetchDashboardData,
  getApiBaseUrl,
  trainModel,
} from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import type { DashboardData } from "@/lib/types";
import { AnalyticsCharts } from "./analytics-charts";
import { DisclaimerNote } from "./disclaimer-note";
import { KpiCards } from "./kpi-cards";
import { PredictionsTable } from "./predictions-table";

export function PurchaseDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [training, setTraining] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [trainBanner, setTrainBanner] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchDashboardData()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.isNetworkError) {
          setErrorMessage(
            `Cannot reach FastAPI backend at ${getApiBaseUrl()}. Make sure the backend server is running.`
          );
        } else {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Failed to load dashboard data from backend."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTrainModel = async () => {
    setTraining(true);
    setTrainBanner(null);
    setErrorMessage(null);

    try {
      const res = await trainModel();
      const refreshed = await fetchDashboardData();
      setData(refreshed);
      setTrainBanner(
        res.message ||
          `Model trained successfully — ROC AUC: ${refreshed.metrics.roc_auc.toFixed(
            3
          )} (${refreshed.predictions.high_count} High priority token clients).`
      );
    } catch (err) {
      if (err instanceof ApiError && err.isNetworkError) {
        setErrorMessage(
          `Cannot trigger POST /train because the FastAPI backend at ${getApiBaseUrl()} is unreachable.`
        );
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Model training failed."
        );
      }
    } finally {
      setTraining(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/25">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur print:static print:border-b-2 print:bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <Image
              src="/logo.png"
              alt="Sunset Group Logo"
              width={56}
              height={46}
              priority
              className="h-11 w-auto shrink-0 object-contain"
            />
            <div className="space-y-0.5">
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                Purchase Prediction Dashboard
              </h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Prioritizing token clients by conversion likelihood · Last
                trained:{" "}
                <span className="font-medium text-foreground">
                  {formatTimestamp(data?.metrics.trained_at)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              disabled={loading || !data}
            >
              <Printer className="mr-1.5 size-3.5" />
              Print Report
            </Button>

            <Button
              size="sm"
              onClick={() => void handleTrainModel()}
              disabled={training}
              className="bg-primary text-primary-foreground"
            >
              {training ? (
                <>
                  <Spinner className="mr-1.5 size-3.5" />
                  Training Model...
                </>
              ) : (
                <>
                  <Play className="mr-1.5 size-3.5" />
                  Train Model
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {trainBanner && (
          <Alert className="border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle className="text-emerald-900 dark:text-emerald-200">
              Training Complete
            </AlertTitle>
            <AlertDescription className="text-emerald-800 dark:text-emerald-300">
              {trainBanner}
            </AlertDescription>
          </Alert>
        )}

        {errorMessage && (
          <Alert variant="destructive" className="border-destructive/40">
            <AlertCircle className="size-4" />
            <AlertTitle>Backend Connection Error</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {/* 1. Four KPI Summary Figures */}
        <KpiCards
          metrics={data?.metrics ?? null}
          predictions={data?.predictions ?? null}
          loading={loading}
        />

        {/* 2. Ranked Table of Token Clients */}
        <PredictionsTable
          predictions={data?.predictions ?? null}
          loading={loading}
        />

        {/* 3. Two Analytical Charts (Share Quantity & Discount) */}
        <AnalyticsCharts
          analytics={data?.analytics ?? null}
          loading={loading}
        />

        {/* 4. Trust & Recency Bias Disclaimer */}
        <DisclaimerNote />
      </main>
    </div>
  );
}
