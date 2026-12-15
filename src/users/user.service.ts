import { ConflictError, NotFoundError } from "../shared/errors/AppError.js";
import { logger } from "../shared/logger.js";
import type {
  CreateUserInput,
  IUserRepository,
  UserRecord,
  UserStats,
} from "./user.types.js";

export class UserService {
  constructor(private readonly userRepository: IUserRepository) {}

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const normalizedEmail = input.email.trim().toLowerCase();
    logger.info({ email: normalizedEmail }, "Creating user");

    const existing = await this.userRepository.findByEmail(normalizedEmail);
    if (existing !== null) {
      throw new ConflictError("User with this email already exists");
    }

    const user = await this.userRepository.create({
      email: normalizedEmail,
      name: input.name ?? null,
    });

    logger.info({ userId: user.id }, "User created");
    return user;
  }

  async getUserStats(userId: string): Promise<UserStats> {
    logger.debug({ userId }, "Calculating user stats");

    const activity = await this.userRepository.findWithActivityById(userId);
    if (activity === null) {
      throw new NotFoundError("User not found");
    }

    let matchesPlayed = 0;
    let wins = 0;
    let losses = 0;

    for (const match of activity.matches) {
      if (
        match.status !== "completed" ||
        match.scorePlayer1 === null ||
        match.scorePlayer2 === null
      ) {
        continue;
      }

      matchesPlayed += 1;

      const isPlayer1 = match.player1Id === userId;
      const userScore = isPlayer1 ? match.scorePlayer1 : match.scorePlayer2;
      const opponentScore = isPlayer1 ? match.scorePlayer2 : match.scorePlayer1;

      if (userScore > opponentScore) {
        wins += 1;
      } else if (userScore < opponentScore) {
        losses += 1;
      }
    }

    const winRate =
      matchesPlayed === 0 ? 0 : Number((wins / matchesPlayed).toFixed(4));

    const stats: UserStats = {
      userId: activity.user.id,
      email: activity.user.email,
      name: activity.user.name,
      tournamentsParticipated: activity.tournamentsParticipated,
      matchesPlayed,
      wins,
      losses,
      winRate,
    };

    logger.debug(
      { userId, matchesPlayed, wins, losses, winRate },
      "User stats calculated",
    );
    return stats;
  }
}
