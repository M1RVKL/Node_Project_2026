import type { Prisma, PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import {
  getMatchWinner,
  type SetScore,
  validateMatchScore,
} from "../rules-engine/index.js";

export function createMatchRoutes(prisma: PrismaClient): FastifyPluginAsync {
  return async (app) => {
    app.get<{ Params: { id: string } }>(
      "/matches/:id",
      async (request, reply) => {
        const match = await prisma.match.findUnique({
          where: { id: request.params.id },
          include: { sets: true, disputes: true },
        });

        if (!match) {
          return reply.code(404).send({ error: "Match not found" });
        }

        return match;
      },
    );

    app.post<{
      Params: { id: string };
      Body: { sets: SetScore[] };
    }>("/matches/:id/score", async (request, reply) => {
      const matchId = request.params.id;
      const key = request.headers["x-idempotency-key"];
      const userId = request.headers["x-user-id"];

      if (typeof key !== "string" || !key.trim()) {
        return reply.code(400).send({
          error: "X-Idempotency-Key is required",
        });
      }

      if (typeof userId !== "string" || !userId.trim()) {
        return reply.code(400).send({
          error: "X-User-Id is required",
        });
      }

      if (
        !request.body ||
        !Array.isArray(request.body.sets) ||
        request.body.sets.some((set) => typeof set !== "object" || set === null)
      ) {
        return reply.code(400).send({ error: "Invalid set scores" });
      }

      const validation = validateMatchScore(request.body.sets);
      if (!validation.valid) {
        return reply.code(400).send({
          error: validation.error ?? "Invalid set scores",
        });
      }

      const winner = getMatchWinner(request.body.sets);
      if (winner === null) {
        return reply.code(400).send({
          error: "A best-of-three match must have a winner",
        });
      }

      const scorePlayer1 = request.body.sets.filter(
        (set) => set.player1 > set.player2,
      ).length;
      const scorePlayer2 = request.body.sets.length - scorePlayer1;

      const match = await prisma.match.findUnique({
        where: { id: matchId },
      });

      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      const payload = JSON.stringify(request.body);

      const outcome = await prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`
          SELECT id
          FROM tournaments
          WHERE id = ${match.tournamentId}
          FOR UPDATE
        `;

          const claimed = await tx.match.updateMany({
            where: { id: matchId, status: "pending" },
            data: {
              status: "completed",
              scorePlayer1,
              scorePlayer2,
            },
          });
          if (claimed.count === 0) {
            const previous = await tx.idempotencyKey.findUnique({
              where: {
                key_userId_matchId: {
                  key,
                  userId,
                  matchId,
                },
              },
            });

            if (previous) {
              if (JSON.stringify(previous.responsePayload) !== payload) {
                return { kind: "idempotency_conflict" as const };
              }

              const existingMatch = await tx.match.findUnique({
                where: { id: matchId },
                include: { sets: true },
              });
              return {
                kind: "already_processed" as const,
                match: existingMatch,
              };
            }

            return { kind: "not_pending" as const };
          }

          await tx.idempotencyKey.create({
            data: {
              key,
              userId,
              matchId,
              status: "IN_PROGRESS",
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          });

          await tx.matchSet.createMany({
            data: request.body.sets.map((set, index) => ({
              matchId,
              setNumber: index + 1,
              player1: set.player1,
              player2: set.player2,
            })),
          });

          const currentMatch = await tx.match.findUniqueOrThrow({
            where: { id: matchId },
          });
          const winnerId =
            winner === "player1" ? match.player1Id : match.player2Id;
          if (
            currentMatch.round !== null &&
            currentMatch.bracketPosition !== null
          ) {
            const siblingPosition =
              currentMatch.bracketPosition % 2 === 0
                ? currentMatch.bracketPosition + 1
                : currentMatch.bracketPosition - 1;
            const sibling = await tx.match.findFirst({
              where: {
                tournamentId: match.tournamentId,
                round: currentMatch.round,
                bracketPosition: siblingPosition,
                status: "completed",
              },
              include: {
                sets: {
                  orderBy: { setNumber: "asc" },
                },
              },
            });

            if (sibling) {
              const siblingWinner = getMatchWinner(
                sibling.sets.map((set) => ({
                  player1: set.player1,
                  player2: set.player2,
                })),
              );
              if (siblingWinner) {
                const position = Math.floor(currentMatch.bracketPosition / 2);
                const players =
                  currentMatch.bracketPosition % 2 === 0
                    ? [
                        winnerId,
                        siblingWinner === "player1"
                          ? sibling.player1Id
                          : sibling.player2Id,
                      ]
                    : [
                        siblingWinner === "player1"
                          ? sibling.player1Id
                          : sibling.player2Id,
                        winnerId,
                      ];
                const nextRoundMatch = await tx.match.findFirst({
                  where: {
                    tournamentId: match.tournamentId,
                    round: currentMatch.round + 1,
                    bracketPosition: position,
                  },
                });
                if (!nextRoundMatch) {
                  await tx.match.create({
                    data: {
                      tournamentId: match.tournamentId,
                      player1Id: players[0],
                      player2Id: players[1],
                      round: currentMatch.round + 1,
                      bracketPosition: position,
                      status: "pending",
                    },
                  });
                }
              }
            }
          }

          const outstanding = await tx.match.count({
            where: {
              tournamentId: match.tournamentId,
              status: { not: "completed" },
            },
          });
          if (outstanding === 0) {
            await tx.tournament.update({
              where: { id: match.tournamentId },
              data: { status: "completed" },
            });
          }
          const updated = await tx.match.findUniqueOrThrow({
            where: { id: matchId },
            include: { sets: true },
          });

          await tx.idempotencyKey.update({
            where: {
              key_userId_matchId: {
                key,
                userId,
                matchId,
              },
            },
            data: {
              status: "COMPLETED",
              responsePayload: request.body as Prisma.InputJsonValue,
            },
          });

          return { kind: "saved" as const, match: updated };
        },
        { maxWait: 10_000, timeout: 15_000 },
      );

      if (outcome.kind === "idempotency_conflict") {
        return reply.code(409).send({
          error: "Idempotency key conflict",
        });
      }

      if (outcome.kind === "already_processed") {
        return {
          message: "Request already processed",
          match: outcome.match,
        };
      }

      if (outcome.kind === "not_pending") {
        return reply.code(409).send({ error: "Match is no longer pending" });
      }

      return {
        message: "Score saved",
        match: outcome.match,
      };
    });

    app.post<{
      Params: { id: string };
      Body: { reason: string };
    }>("/matches/:id/dispute", async (request, reply) => {
      const match = await prisma.match.findUnique({
        where: { id: request.params.id },
      });

      if (!match) {
        return reply.code(404).send({ error: "Match not found" });
      }

      if (
        !request.body ||
        typeof request.body.reason !== "string" ||
        !request.body.reason.trim()
      ) {
        return reply.code(400).send({
          error: "Dispute reason is required",
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.matchDispute.create({
          data: {
            matchId: match.id,
            reason: request.body.reason.trim(),
          },
        });

        await tx.match.update({
          where: { id: match.id },
          data: { status: "disputed" },
        });
      });

      return reply.code(201).send({
        message: "Dispute registered",
      });
    });

    app.get<{ Params: { id: string } }>(
      "/tournaments/:id/matches",
      async (request) => {
        return prisma.match.findMany({
          where: { tournamentId: request.params.id },
          include: { sets: true },
        });
      },
    );
  };
}
