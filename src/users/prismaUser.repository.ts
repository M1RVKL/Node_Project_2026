import type { PrismaClient } from "@prisma/client";
import { logger } from "../shared/logger.js";
import type {
  CreateUserInput,
  IUserRepository,
  UserMatchParticipation,
  UserRecord,
  UserWithActivity,
} from "./user.types.js";

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    logger.debug({ email }, "PrismaUserRepository.findByEmail started");

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    logger.debug(
      { email, found: user !== null },
      "PrismaUserRepository.findByEmail completed",
    );
    return user;
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    logger.info({ email: input.email }, "PrismaUserRepository.create started");

    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        name: input.name ?? null,
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    logger.info(
      { userId: user.id, email: user.email },
      "PrismaUserRepository.create completed",
    );
    return user;
  }

  async findWithActivityById(userId: string): Promise<UserWithActivity | null> {
    logger.debug(
      { userId },
      "PrismaUserRepository.findWithActivityById started",
    );

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        _count: {
          select: {
            registrations: true,
          },
        },
        matchesAsPlayer1: {
          where: {
            status: "completed",
            scorePlayer1: { not: null },
            scorePlayer2: { not: null },
          },
          select: {
            player1Id: true,
            player2Id: true,
            scorePlayer1: true,
            scorePlayer2: true,
            status: true,
          },
        },
        matchesAsPlayer2: {
          where: {
            status: "completed",
            scorePlayer1: { not: null },
            scorePlayer2: { not: null },
          },
          select: {
            player1Id: true,
            player2Id: true,
            scorePlayer1: true,
            scorePlayer2: true,
            status: true,
          },
        },
      },
    });

    if (user === null) {
      logger.debug(
        { userId, found: false },
        "PrismaUserRepository.findWithActivityById completed",
      );
      return null;
    }

    const matches: UserMatchParticipation[] = [
      ...user.matchesAsPlayer1,
      ...user.matchesAsPlayer2,
    ];

    logger.debug(
      {
        userId,
        tournamentsParticipated: user._count.registrations,
        completedMatchesCount: matches.length,
      },
      "PrismaUserRepository.findWithActivityById completed",
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
      },
      tournamentsParticipated: user._count.registrations,
      matches,
    };
  }
}
