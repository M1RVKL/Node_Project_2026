import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { validateSetScore } from "../rules-engine/index.js";

type SetScore = {
  player1: number;
  player2: number;
};

function validSet(set: SetScore): boolean {
  return validateSetScore(set).valid;
}

const matchRoutes: FastifyPluginAsync = async (app) => {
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
      request.body.sets.length === 0 ||
      !request.body.sets.every(validSet)
    ) {
      return reply.code(400).send({ error: "Invalid set scores" });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
    });

    if (!match) {
      return reply.code(404).send({ error: "Match not found" });
    }

    const payload = JSON.stringify(request.body);

    const previous = await prisma.idempotencyKey.findUnique({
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
        return reply.code(409).send({
          error: "Idempotency key conflict",
        });
      }

      return {
        message: "Request already processed",
        match: await prisma.match.findUnique({
          where: { id: matchId },
          include: { sets: true },
        }),
      };
    }

    const updatedMatch = await prisma.$transaction(async (tx) => {
      await tx.idempotencyKey.create({
        data: {
          key,
          userId,
          matchId,
          status: "IN_PROGRESS",
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      await tx.matchSet.deleteMany({
        where: { matchId },
      });

      await tx.matchSet.createMany({
        data: request.body.sets.map((set, index) => ({
          matchId,
          setNumber: index + 1,
          player1: set.player1,
          player2: set.player2,
        })),
      });

      const updated = await tx.match.update({
        where: { id: matchId },
        data: { status: "completed" },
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

      return updated;
    });

    return {
      message: "Score saved",
      match: updatedMatch,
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

export default matchRoutes;
