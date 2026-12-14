export interface Tournament {
  id: string;
  title: string;
  maxPlayers: number;
  currentPlayers: number;
  status: string;
  createdAt: string;
}

export interface BracketPlayer {
  id: string;
  email: string;
  name: string | null;
}

export interface BracketMatch {
  id: string;
  tournamentId: string;
  round: number | null;
  status: string;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  player1: BracketPlayer;
  player2: BracketPlayer;
}

export interface BracketView {
  tournamentId: string;
  title: string;
  status: string;
  matches: BracketMatch[];
}

export interface RegistrationResponse {
  id: string;
  tournamentId: string;
  userId: string;
  registeredAt: string;
}

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

async function parseErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    if (payload.error?.message) {
      return `${payload.error.code ?? response.status}: ${payload.error.message}`;
    }
  } catch {
    // Ignore non-JSON error payloads
  }
  return `${fallback} (HTTP ${response.status})`;
}

export async function fetchTournaments(): Promise<Tournament[]> {
  const response = await fetch("/api/tournaments");
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Failed to load tournaments"),
    );
  }
  const data = (await response.json()) as { items: Tournament[] };
  return data.items;
}

export async function fetchTournamentBracket(
  tournamentId: string,
): Promise<BracketView> {
  const response = await fetch(`/api/tournaments/${tournamentId}/bracket`);
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Failed to load tournament bracket"),
    );
  }
  return (await response.json()) as BracketView;
}

export async function registerPlayerForTournament(
  tournamentId: string,
  userId: string,
): Promise<RegistrationResponse> {
  const response = await fetch(`/api/tournaments/${tournamentId}/register`, {
    method: "POST",
    headers: {
      "x-user-id": userId.trim(),
    },
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Failed to register player"),
    );
  }

  return (await response.json()) as RegistrationResponse;
}
