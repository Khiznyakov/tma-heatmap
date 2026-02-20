"use client";

import { useState, useEffect } from "react";
import { HeatmapCanvas } from "@tma-heatmap/ui";
import type { HeatmapCell } from "@tma-heatmap/ui";

type AggregatedData = {
  page: string;
  gridSize: number;
  medianViewportWidth: number;
  medianDocumentHeight: number;
  cells: HeatmapCell[];
};

/**
 * Minimal admin page demonstrating @tma-heatmap/ui integration.
 * Fetches aggregated heatmap data and renders it on a canvas.
 */
export default function AdminHeatmapPage() {
  const [page, setPage] = useState("/");
  const [data, setData] = useState<AggregatedData | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/heatmap?page=${encodeURIComponent(page)}&gridSize=5`);
      if (res.ok) setData(await res.json());
    } catch (e) {
      console.error("Failed to load heatmap data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div style={{ maxWidth: 800, margin: "40px auto", fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: 24, marginBottom: 16 }}>Heatmap Dashboard</h1>

      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          value={page}
          onChange={(e) => setPage(e.target.value)}
          placeholder="Page path (e.g., /)"
          style={{ flex: 1, padding: "8px 12px", border: "1px solid #d1d5db", borderRadius: 6 }}
        />
        <button
          onClick={loadData}
          disabled={loading}
          style={{
            padding: "8px 16px",
            background: "#3b82f6",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          {loading ? "Loading..." : "Load"}
        </button>
      </div>

      {data && (
        <div>
          <p style={{ fontSize: 14, color: "#6b7280", marginBottom: 12 }}>
            {data.cells.length} cells | grid: {data.gridSize}% |
            viewport: {data.medianViewportWidth}px | height: {data.medianDocumentHeight}px
          </p>
          <HeatmapCanvas
            cells={data.cells}
            gridSize={data.gridSize}
            width={400}
            medianViewportWidth={data.medianViewportWidth}
            medianDocumentHeight={data.medianDocumentHeight}
            style={{ border: "1px solid #e5e7eb", borderRadius: 8 }}
          />
        </div>
      )}

      {!data && !loading && (
        <p style={{ color: "#9ca3af", textAlign: "center", padding: 40 }}>
          Enter a page path and click Load to see heatmap data.
        </p>
      )}
    </div>
  );
}
