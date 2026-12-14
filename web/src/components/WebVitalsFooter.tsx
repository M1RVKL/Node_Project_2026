import { useEffect, useState } from "react";
import {
  onCLS,
  onFCP,
  onINP,
  onLCP,
  onTTFB,
  type Metric,
} from "web-vitals";

type MetricName = "CLS" | "INP" | "LCP" | "FCP" | "TTFB";

interface MetricEntry {
  name: MetricName;
  value: number;
  rating: Metric["rating"];
}

const ORDERED_METRICS: MetricName[] = ["LCP", "FCP", "CLS", "INP", "TTFB"];

function formatMetricValue(name: MetricName, value: number): string {
  if (name === "CLS") {
    return value.toFixed(4);
  }
  return `${Math.round(value)} ms`;
}

export function WebVitalsFooter() {
  const [metrics, setMetrics] = useState<Partial<Record<MetricName, MetricEntry>>>(
    {},
  );

  useEffect(() => {
    const handleMetric = (metric: Metric) => {
      const name = metric.name as MetricName;
      console.log(
        `[web-vitals] ${metric.name}: ${formatMetricValue(name, metric.value)} (${metric.rating})`,
        metric,
      );
      setMetrics((prev) => ({
        ...prev,
        [name]: {
          name,
          value: metric.value,
          rating: metric.rating,
        },
      }));
    };

    onCLS(handleMetric, { reportAllChanges: true });
    onINP(handleMetric, { reportAllChanges: true });
    onLCP(handleMetric, { reportAllChanges: true });
    onFCP(handleMetric);
    onTTFB(handleMetric);
  }, []);

  return (
    <footer className="vitals-footer">
      <div className="vitals-title">Web Vitals (live):</div>
      <div className="vitals-list">
        {ORDERED_METRICS.map((name) => {
          const entry = metrics[name];
          return (
            <div
              key={name}
              className={`vital-badge vital-${entry?.rating ?? "pending"}`}
            >
              <span className="vital-name">{name}</span>
              <span className="vital-val">
                {entry ? formatMetricValue(name, entry.value) : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </footer>
  );
}
