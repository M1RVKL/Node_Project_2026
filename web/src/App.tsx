import { type FormEvent, lazy, Suspense, useEffect, useState } from "react";
import {
  fetchTournamentBracket,
  fetchTournaments,
  registerPlayerForTournament,
  type BracketView,
  type Tournament,
} from "./api";
import { WebVitalsFooter } from "./components/WebVitalsFooter";

const AnalyticsPanel = lazy(() => import("./components/AnalyticsPanel"));

const TOURNAMENTS_PER_PAGE = 12;
const MATCHES_PER_PAGE = 12;
const MAX_SEEDED_USER_INDEX = 2000;
const MIN_QUICK_USER_INDEX = 1901;

function makeSeededUserUuid(index: number): string {
  const low = index >>> 0;
  const part3 = `4${((low >>> 20) & 0xfff).toString(16).padStart(3, "0")}`;
  const part4 = `8${((low >>> 8) & 0xfff).toString(16).padStart(3, "0")}`;
  const part5 = low.toString(16).padStart(12, "0");
  return `00000001-0000-${part3}-${part4}-${part5}`;
}

type StatusFilter = "all" | "in_progress" | "completed" | "pending";

export function App() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loadingTournaments, setLoadingTournaments] = useState(true);
  const [tournamentsError, setTournamentsError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [tournamentPage, setTournamentPage] = useState(1);

  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [bracket, setBracket] = useState<BracketView | null>(null);
  const [loadingBracket, setLoadingBracket] = useState(false);
  const [bracketError, setBracketError] = useState<string | null>(null);
  const [matchPage, setMatchPage] = useState(1);

  const [registerTournamentId, setRegisterTournamentId] = useState<string>("");
  const [seededUserIndex, setSeededUserIndex] = useState<number>(
    MAX_SEEDED_USER_INDEX,
  );
  const [userIdInput, setUserIdInput] = useState<string>(() =>
    makeSeededUserUuid(MAX_SEEDED_USER_INDEX),
  );
  const [submitting, setSubmitting] = useState(false);
  const [registerFeedback, setRegisterFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const [showAnalytics, setShowAnalytics] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingTournaments(true);
    setTournamentsError(null);

    fetchTournaments()
      .then((items) => {
        if (!active) return;
        setTournaments(items);

        const firstActive =
          items.find(
            (t) => t.status === "in_progress" || t.status === "completed",
          ) ?? items[0];
        if (firstActive) {
          setSelectedTournamentId(firstActive.id);
        }

        const firstOpen = items.find((t) => t.status === "pending");
        if (firstOpen) {
          setRegisterTournamentId(firstOpen.id);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setTournamentsError(
          error instanceof Error ? error.message : String(error),
        );
      })
      .finally(() => {
        if (active) setLoadingTournaments(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedTournamentId) {
      return;
    }

    let active = true;
    setLoadingBracket(true);
    setBracketError(null);
    setMatchPage(1);

    fetchTournamentBracket(selectedTournamentId)
      .then((view) => {
        if (!active) return;
        setBracket(view);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setBracket(null);
        setBracketError(error instanceof Error ? error.message : String(error));
      })
      .finally(() => {
        if (active) setLoadingBracket(false);
      });

    return () => {
      active = false;
    };
  }, [selectedTournamentId]);

  const openTournaments = tournaments.filter((t) => t.status === "pending");
  const filteredTournaments =
    statusFilter === "all"
      ? tournaments
      : tournaments.filter((t) => t.status === statusFilter);

  const totalTournamentPages = Math.max(
    1,
    Math.ceil(filteredTournaments.length / TOURNAMENTS_PER_PAGE),
  );
  const safeTournamentPage = Math.min(tournamentPage, totalTournamentPages);
  const visibleTournaments = filteredTournaments.slice(
    (safeTournamentPage - 1) * TOURNAMENTS_PER_PAGE,
    safeTournamentPage * TOURNAMENTS_PER_PAGE,
  );

  const allMatches = bracket?.matches ?? [];
  const totalMatchPages = Math.max(
    1,
    Math.ceil(allMatches.length / MATCHES_PER_PAGE),
  );
  const safeMatchPage = Math.min(matchPage, totalMatchPages);
  const visibleMatches = allMatches.slice(
    (safeMatchPage - 1) * MATCHES_PER_PAGE,
    safeMatchPage * MATCHES_PER_PAGE,
  );

  function handleCycleSeededPlayer() {
    const nextIndex =
      seededUserIndex > MIN_QUICK_USER_INDEX
        ? seededUserIndex - 1
        : MAX_SEEDED_USER_INDEX;
    setSeededUserIndex(nextIndex);
    setUserIdInput(makeSeededUserUuid(nextIndex));
    setRegisterFeedback(null);
  }

  function handleFilterChange(nextFilter: StatusFilter) {
    setStatusFilter(nextFilter);
    setTournamentPage(1);
  }

  async function handleRegisterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!registerTournamentId || !userIdInput.trim()) {
      setRegisterFeedback({
        kind: "error",
        text: "Select an open tournament and enter a valid User UUID.",
      });
      return;
    }

    setSubmitting(true);
    setRegisterFeedback(null);

    try {
      const registration = await registerPlayerForTournament(
        registerTournamentId,
        userIdInput,
      );
      setRegisterFeedback({
        kind: "success",
        text: `Registered successfully (registrationId=${registration.id})`,
      });
      setTournaments((prev) =>
        prev.map((item) =>
          item.id === registerTournamentId
            ? { ...item, currentPlayers: item.currentPlayers + 1 }
            : item,
        ),
      );
    } catch (error: unknown) {
      setRegisterFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <img
          src="/tournament-banner.svg"
          alt="Tournament Arena 2026 Banner"
          width={1280}
          height={360}
          fetchPriority="high"
          decoding="async"
          className="hero-banner"
        />
        <div className="hero-copy">
          <h1>Tournament Hub 2026</h1>
          <p className="hero-subtitle">
            Live Fastify + PostgreSQL tournament catalog, brackets, and player
            registration
          </p>
        </div>
      </header>

      <main className="main-content">
        <section
          className="panel register-panel"
          aria-labelledby="register-heading"
        >
          <h2 id="register-heading">Register Player for Open Tournament</h2>
          <form className="register-form" onSubmit={handleRegisterSubmit}>
            <div className="form-field">
              <label htmlFor="open-tournament-select">Open Tournament</label>
              <select
                id="open-tournament-select"
                value={registerTournamentId}
                onChange={(e) => setRegisterTournamentId(e.target.value)}
                disabled={openTournaments.length === 0 || submitting}
              >
                {openTournaments.length === 0 ? (
                  <option value="">No open tournaments available</option>
                ) : (
                  openTournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.currentPlayers}/{t.maxPlayers})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="user-id-input">
                Player UUID (x-user-id — seeded player #{seededUserIndex})
              </label>
              <input
                id="user-id-input"
                type="text"
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                placeholder={makeSeededUserUuid(MAX_SEEDED_USER_INDEX)}
                disabled={submitting}
              />
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={handleCycleSeededPlayer}
                disabled={submitting}
                aria-label="Switch to next seeded player UUID"
              >
                Next Player
              </button>
              <button
                type="submit"
                className="primary-btn"
                disabled={submitting || !registerTournamentId}
              >
                {submitting ? "Registering..." : "Register"}
              </button>
            </div>
          </form>

          {registerFeedback && (
            <p
              role="status"
              aria-live="polite"
              className={`feedback feedback-${registerFeedback.kind}`}
            >
              {registerFeedback.text}
            </p>
          )}
        </section>

        <div className="workspace-grid">
          <section
            className="panel tournaments-panel"
            aria-labelledby="tournaments-heading"
          >
            <div className="section-toolbar">
              <h2 id="tournaments-heading">
                Tournaments ({filteredTournaments.length})
              </h2>
              <div
                className="filter-group"
                role="group"
                aria-label="Filter tournaments by status"
              >
                {(
                  [
                    ["all", "All"],
                    ["in_progress", "In Progress"],
                    ["completed", "Completed"],
                    ["pending", "Open"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`filter-btn ${statusFilter === value ? "active" : ""}`}
                    aria-pressed={statusFilter === value}
                    onClick={() => handleFilterChange(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {loadingTournaments && (
              <p role="status" className="loading-state">
                Loading tournaments...
              </p>
            )}
            {tournamentsError && (
              <p role="alert" className="feedback feedback-error">
                {tournamentsError}
              </p>
            )}

            {!loadingTournaments && !tournamentsError && (
              <>
                <ul className="tournament-list">
                  {visibleTournaments.map((tournament) => {
                    const isSelected = tournament.id === selectedTournamentId;
                    return (
                      <li
                        key={tournament.id}
                        className={`tournament-item ${isSelected ? "selected" : ""}`}
                      >
                        <div className="tournament-head">
                          <span className="tournament-title">
                            {tournament.title}
                          </span>
                          <span
                            className={`status-pill status-${tournament.status}`}
                          >
                            {tournament.status}
                          </span>
                        </div>
                        <div className="tournament-meta">
                          <span>
                            Players: {tournament.currentPlayers}/
                            {tournament.maxPlayers}
                          </span>
                          <span className="mono">{tournament.id}</span>
                        </div>
                        <button
                          type="button"
                          className="secondary-btn item-action-btn"
                          onClick={() => setSelectedTournamentId(tournament.id)}
                          aria-pressed={isSelected}
                          aria-label={`View bracket for ${tournament.title}`}
                        >
                          {isSelected ? "Viewing Bracket" : "View Bracket"}
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <nav
                  className="pagination"
                  aria-label="Tournaments list pagination"
                >
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setTournamentPage((p) => Math.max(1, p - 1))}
                    disabled={safeTournamentPage <= 1}
                    aria-label="Previous tournaments page"
                  >
                    Previous
                  </button>
                  <span className="pagination-info">
                    Page {safeTournamentPage} of {totalTournamentPages}
                  </span>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() =>
                      setTournamentPage((p) =>
                        Math.min(totalTournamentPages, p + 1),
                      )
                    }
                    disabled={safeTournamentPage >= totalTournamentPages}
                    aria-label="Next tournaments page"
                  >
                    Next
                  </button>
                </nav>
              </>
            )}
          </section>

          <section
            className="panel bracket-panel"
            aria-labelledby="bracket-heading"
          >
            <div className="section-toolbar">
              <h2 id="bracket-heading">
                Bracket Matches{" "}
                {bracket ? `— ${bracket.title} (${bracket.matches.length})` : ""}
              </h2>
            </div>

            {loadingBracket && (
              <p role="status" className="loading-state">
                Loading bracket matches...
              </p>
            )}
            {bracketError && (
              <p role="alert" className="feedback feedback-error">
                {bracketError}
              </p>
            )}
            {!loadingBracket && bracket && bracket.matches.length === 0 && (
              <p>No matches generated for this tournament yet.</p>
            )}
            {!loadingBracket && bracket && bracket.matches.length > 0 && (
              <>
                <div className="matrix-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Round</th>
                        <th scope="col">Player 1</th>
                        <th scope="col">Score</th>
                        <th scope="col">Player 2</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleMatches.map((match) => (
                        <tr key={match.id}>
                          <td>R{match.round ?? "-"}</td>
                          <td>
                            <div>{match.player1.name ?? "Unknown"}</div>
                            <div className="muted-sub">
                              {match.player1.email}
                            </div>
                          </td>
                          <td className="score-cell">
                            {match.scorePlayer1 ?? "-"} :{" "}
                            {match.scorePlayer2 ?? "-"}
                          </td>
                          <td>
                            <div>{match.player2.name ?? "Unknown"}</div>
                            <div className="muted-sub">
                              {match.player2.email}
                            </div>
                          </td>
                          <td>
                            <span
                              className={`status-pill status-${match.status}`}
                            >
                              {match.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <nav
                  className="pagination"
                  aria-label="Bracket matches pagination"
                >
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setMatchPage((p) => Math.max(1, p - 1))}
                    disabled={safeMatchPage <= 1}
                    aria-label="Previous bracket matches page"
                  >
                    Previous
                  </button>
                  <span className="pagination-info">
                    Page {safeMatchPage} of {totalMatchPages}
                  </span>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() =>
                      setMatchPage((p) => Math.min(totalMatchPages, p + 1))
                    }
                    disabled={safeMatchPage >= totalMatchPages}
                    aria-label="Next bracket matches page"
                  >
                    Next
                  </button>
                </nav>
              </>
            )}
          </section>
        </div>

        <section
          className="panel analytics-panel"
          aria-labelledby="analytics-heading"
        >
          <div className="section-toolbar">
            <h2 id="analytics-heading">Season Analytics &amp; Seeding Matrix</h2>
            <button
              type="button"
              className="secondary-btn"
              aria-expanded={showAnalytics}
              aria-controls="analytics-lazy-region"
              onClick={() => setShowAnalytics((prev) => !prev)}
            >
              {showAnalytics ? "Hide Analytics" : "Load Analytics Panel"}
            </button>
          </div>
          <div id="analytics-lazy-region">
            {showAnalytics && (
              <Suspense
                fallback={
                  <p role="status" className="loading-state">
                    Loading analytics module...
                  </p>
                }
              >
                <AnalyticsPanel tournaments={tournaments} bracket={bracket} />
              </Suspense>
            )}
          </div>
        </section>
      </main>

      <WebVitalsFooter />
    </div>
  );
}
