import { randomUUID } from "node:crypto";
import type { InMemoryStore } from "../shared/inMemoryStore.js";
import { logger } from "../shared/logger.js";
import type {
  CreateUserInput,
  IUserRepository,
  UserMatchParticipation,
  UserRecord,
  UserWithActivity,
} from "./user.types.js";

export class InMemoryUserRepository implements IUserRepository {
  constructor(private readonly store: InMemoryStore) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    logger.debug({ email }, "InMemoryUserRepository.findByEmail");
    for (const user of this.store.users.values()) {
      if (user.email.toLowerCase() === email.toLowerCase()) {
        return { ...user };
      }
    }
    return null;
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    const user: UserRecord = {
      id: randomUUID(),
      email: input.email,
      name: input.name ?? null,
      createdAt: new Date(),
    };

    this.store.users.set(user.id, user);
    logger.info({ userId: user.id }, "InMemoryUserRepository.create");
    return { ...user };
  }

  async findWithActivityById(userId: string): Promise<UserWithActivity | null> {
    logger.debug({ userId }, "InMemoryUserRepository.findWithActivityById");
    const user = this.store.users.get(userId);
    if (!user) {
      return null;
    }

    const tournamentIds = new Set<string>();
    for (const registration of this.store.registrations.values()) {
      if (registration.userId === userId) {
        tournamentIds.add(registration.tournamentId);
      }
    }

    const matches: UserMatchParticipation[] = [];
    for (const match of this.store.matches.values()) {
      if (match.player1Id === userId || match.player2Id === userId) {
        matches.push({
          player1Id: match.player1Id,
          player2Id: match.player2Id,
          scorePlayer1: match.scorePlayer1,
          scorePlayer2: match.scorePlayer2,
          status: match.status,
        });
      }
    }

    return {
      user: { ...user },
      tournamentsParticipated: tournamentIds.size,
      matches,
    };
  }
}
