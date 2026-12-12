import type { FastifyInstance } from "fastify";
import {
  createTournamentBodySchema,
  listTournamentsQuerySchema,
  tournamentIdParamsSchema,
} from "./schemas.js";
import type { TournamentService } from "./service.js";

export function registerTournamentRoutes(
  app: FastifyInstance,
  service: TournamentService,
): void {
  app.post("/tournaments", async (request, reply) => {
    const body = createTournamentBodySchema.parse(request.body);
    const tournament = await service.createTournament(body);
    return reply.code(201).send(tournament);
  });

  app.get("/tournaments", async (request) => {
    const query = listTournamentsQuerySchema.parse(request.query);
    const items = await service.listTournaments(query.status);
    return { items };
  });

  app.get("/tournaments/:id", async (request) => {
    const { id } = tournamentIdParamsSchema.parse(request.params);
    return service.getTournamentById(id);
  });

  app.post("/tournaments/:id/register", async (request, reply) => {
    const { id } = tournamentIdParamsSchema.parse(request.params);
    const registration = await service.registerPlayer(id);
    return reply.code(201).send(registration);
  });

  app.delete("/tournaments/:id/register", async (request, reply) => {
    const { id } = tournamentIdParamsSchema.parse(request.params);
    await service.cancelRegistration(id);
    return reply.code(204).send();
  });
}
