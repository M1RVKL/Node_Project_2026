-- CreateIndex
CREATE UNIQUE INDEX "matches_tournament_id_round_bracket_position_key" ON "matches"("tournament_id", "round", "bracket_position");
