ALTER TABLE "tournaments"
ADD CONSTRAINT "tournaments_player_capacity_check"
CHECK (
  "current_players" >= 0
  AND "max_players" > 0
  AND "current_players" <= "max_players"
);-- This is an empty migration.
