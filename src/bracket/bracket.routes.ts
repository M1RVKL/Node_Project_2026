import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { BracketService } from "./bracket.service.js";

const tournamentIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export function registerBracketRoutes(
  app: FastifyInstance,
  bracketService: BracketService,
): void {
  app.post("/tournaments/:id/bracket", async (request, reply) => {
    const { id } = tournamentIdParamsSchema.parse(request.params);
    const result = await bracketService.generateBracket(id);
    return reply.status(201).send(result);
  });

  app.get("/tournaments/:id/bracket", async (request, reply) => {
    const { id } = tournamentIdParamsSchema.parse(request.params);
    const bracket = await bracketService.getBracket(id);
    return reply.status(200).send(bracket);
  });
}
