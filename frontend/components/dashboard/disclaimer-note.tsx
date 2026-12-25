"use client";

import { AlertTriangle, Clock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function DisclaimerNote() {
  return (
    <Alert className="border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20">
      <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
      <AlertTitle className="text-amber-900 dark:text-amber-200">
        How Far These Scores Can Be Trusted
      </AlertTitle>
      <AlertDescription className="mt-1.5 space-y-2 text-amber-900/90 dark:text-amber-200/90">
        <p>
          <strong>Small dataset &amp; weak signal:</strong> This model is trained
          on 158 client bookings (68 confirmed, 90 token) with an expected ROC
          AUC around <strong>0.59</strong> (compared to 0.50 for random
          guessing). Treat the predicted probabilities as a{" "}
          <strong>relative call-ordering guide</strong> rather than a certainty.
          Missing discount values (43 clients) are treated as{" "}
          <em>unknown</em>, not zero.
        </p>
        <p className="flex items-start gap-1.5">
          <Clock className="mt-0.5 size-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>
            <strong>Recency bias:</strong> Clients who booked more recently
            (closer to August 14, 2026) have had less time to arrange EMI or
            complete full payment. A token status for a recent booking may
            reflect shorter elapsed time rather than lower purchase intent.
          </span>
        </p>
      </AlertDescription>
    </Alert>
  );
}
