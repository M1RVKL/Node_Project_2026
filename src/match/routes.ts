import type { FastifyInstance } from "fastify";
import type { SetScore } from "../rules-engine/index.js";
import { ValidationError } from "../shared/errors/AppError.js";
import type { MatchService } from "./match.service.js";

export function registerMatchRoutes(
  app: FastifyInstance,
  matchService: MatchService,
): void {
  app.get<{ Params: { id: string } }>(
    "/matches/:id",
    async (request, reply) => {
      const match = await matchService.getMatch(request.params.id);
      return reply.status(200).send(match);
    },
  );

  app.post<{
    Params: { id: string };
    Body: { sets?: SetScore[] } | undefined;
  }>("/matches/:id/score", async (request, reply) => {
    const key = request.headers["x-idempotency-key"];
    const userId = request.headers["x-user-id"];

    if (typeof key !== "string" || !key.trim()) {
      throw new ValidationError("X-Idempotency-Key is required");
    }

    if (typeof userId !== "string" || !userId.trim()) {
      throw new ValidationError("X-User-Id is required");
    }

    if (
      !request.body ||
      !Array.isArray(request.body.sets) ||
      request.body.sets.some((set) => typeof set !== "object" || set === null)
    ) {
      throw new ValidationError("Invalid set scores");
    }

    const result = await matchService.submitScore({
      matchId: request.params.id,
      idempotencyKey: key.trim(),
      userId: userId.trim(),
      sets: request.body.sets,
    });

    return reply.status(200).send(result);
  });

  app.post<{
    Params: { id: string };
    Body: { reason?: string } | undefined;
  }>("/matches/:id/dispute", async (request, reply) => {
    if (
      !request.body ||
      typeof request.body.reason !== "string" ||
      !request.body.reason.trim()
    ) {
      throw new ValidationError("Dispute reason is required");
    }

    const result = await matchService.registerDispute(
      request.params.id,
      request.body.reason,
    );

    return reply.status(201).send(result);
  });

  app.get<{ Params: { id: string } }>(
    "/tournaments/:id/matches",
    async (request, reply) => {
      const matches = await matchService.getMatchesByTournament(
        request.params.id,
      );
      return reply.status(200).send(matches);
    },
  );
}
