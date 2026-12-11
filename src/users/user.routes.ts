import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { UserService } from "./user.service.js";

const createUserBodySchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(1).max(100).optional(),
});

const userIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export function registerUserRoutes(
  app: FastifyInstance,
  userService: UserService,
): void {
  app.post("/users", async (request, reply) => {
    const body = createUserBodySchema.parse(request.body);
    const user = await userService.createUser(body);
    return reply.status(201).send(user);
  });

  app.get("/users/:id/stats", async (request, reply) => {
    const { id } = userIdParamsSchema.parse(request.params);
    const stats = await userService.getUserStats(id);
    return reply.status(200).send(stats);
  });
}
