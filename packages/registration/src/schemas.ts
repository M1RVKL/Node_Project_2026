import { z } from "zod";
import { DEFAULT_TOURNAMENTS_LIMIT, MAX_TOURNAMENTS_LIMIT } from "./ports.js";

export const tournamentStatusSchema = z.enum([
  "pending",
  "active",
  "completed",
  "cancelled",
]);

export const createTournamentBodySchema = z.object({
  title: z.string().trim().min(3).max(120),
  maxPlayers: z.number().int().min(2).max(256),
});

export const listTournamentsQuerySchema = z.object({
  status: tournamentStatusSchema.optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_TOURNAMENTS_LIMIT)
    .default(DEFAULT_TOURNAMENTS_LIMIT),
  offset: z.coerce.number().int().min(0).default(0),
});

export const tournamentIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const userIdSchema = z
  .string()
  .uuid("x-user-id header must be a valid UUID");

export type CreateTournamentInput = z.infer<typeof createTournamentBodySchema>;
export type ListTournamentsQuery = z.infer<typeof listTournamentsQuerySchema>;
