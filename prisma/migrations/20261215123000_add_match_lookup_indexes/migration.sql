CREATE INDEX "matches_tournament_id_round_id_idx"
ON "matches"("tournament_id", "round", "id");

CREATE INDEX "matches_player1_id_status_idx"
ON "matches"("player1_id", "status");

CREATE INDEX "matches_player2_id_status_idx"
ON "matches"("player2_id", "status");
