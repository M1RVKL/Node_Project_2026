import { useState } from "react";
import type { BracketView, Tournament } from "../api";

interface AnalyticsPanelProps {
  tournaments: Tournament[];
  bracket: BracketView | null;
}

interface SeedMatrixRow {
  seed: number;
  expectedWinRate: string;
  eloBand: string;
  bracketSlot: string;
  notes: string;
}

const MATRIX_PAGE_SIZE = 10;

const SEEDING_REFERENCE_MATRIX: SeedMatrixRow[] = Array.from(
  { length: 256 },
  (_, index) => {
    const seed = index + 1;
    const elo = 2400 - index * 4;
    const winPct = Math.max(12, 92 - index * 0.28).toFixed(1);
    return {
      seed,
      expectedWinRate: `${winPct}%`,
      eloBand: `${elo - 25}–${elo + 25}`,
      bracketSlot: `R1-M${String((index % 128) + 1).padStart(3, "0")}-${index % 2 === 0 ? "A" : "B"}`,
      notes: `Reference calibration profile for tournament seed #${seed} in 2026 season`,
    };
  },
);

export default function AnalyticsPanel({
  tournaments,
  bracket,
}: AnalyticsPanelProps) {
  const [matrixPage, setMatrixPage] = useState(1);

  const statusCounts = tournaments.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  const totalCapacity = tournaments.reduce((sum, t) => sum + t.maxPlayers, 0);
  const totalRegistered = tournaments.reduce(
    (sum, t) => sum + t.currentPlayers,
    0,
  );
  const completedMatches =
    bracket?.matches.filter((m) => m.status === "completed").length ?? 0;

  const totalMatrixPages = Math.ceil(
    SEEDING_REFERENCE_MATRIX.length / MATRIX_PAGE_SIZE,
  );
  const matrixStart = (matrixPage - 1) * MATRIX_PAGE_SIZE;
  const visibleRows = SEEDING_REFERENCE_MATRIX.slice(
    matrixStart,
    matrixStart + MATRIX_PAGE_SIZE,
  );

  return (
    <div className="analytics-body">
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Tournaments</span>
          <strong className="stat-value">{tournaments.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">In Progress</span>
          <strong className="stat-value">
            {statusCounts["in_progress"] ?? 0}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Completed</span>
          <strong className="stat-value">{statusCounts["completed"] ?? 0}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Open (Pending)</span>
          <strong className="stat-value">{statusCounts["pending"] ?? 0}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Registered / Capacity</span>
          <strong className="stat-value">
            {totalRegistered} / {totalCapacity}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active Bracket Completed</span>
          <strong className="stat-value">
            {completedMatches} / {bracket?.matches.length ?? 0}
          </strong>
        </div>
      </div>

      <div className="section-toolbar">
        <h3>Reference Seeding Calibration Table (Top 256)</h3>
        <nav
          className="pagination"
          aria-label="Seeding calibration table pagination"
        >
          <button
            type="button"
            className="secondary-btn"
            onClick={() => setMatrixPage((p) => Math.max(1, p - 1))}
            disabled={matrixPage <= 1}
            aria-label="Previous seeding table page"
          >
            Previous
          </button>
          <span className="pagination-info">
            Page {matrixPage} of {totalMatrixPages}
          </span>
          <button
            type="button"
            className="secondary-btn"
            onClick={() =>
              setMatrixPage((p) => Math.min(totalMatrixPages, p + 1))
            }
            disabled={matrixPage >= totalMatrixPages}
            aria-label="Next seeding table page"
          >
            Next
          </button>
        </nav>
      </div>

      <div className="matrix-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Seed</th>
              <th scope="col">ELO Band</th>
              <th scope="col">Expected Win %</th>
              <th scope="col">Slot</th>
              <th scope="col">Calibration Notes</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.seed}>
                <td>#{row.seed}</td>
                <td>{row.eloBand}</td>
                <td>{row.expectedWinRate}</td>
                <td>{row.bracketSlot}</td>
                <td>{row.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
