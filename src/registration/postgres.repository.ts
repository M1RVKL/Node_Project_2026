import {
  type CreateTournamentData,
  DEFAULT_TOURNAMENTS_LIMIT,
  type ListTournamentsFilter,
  type Registration,
  RegistrationNotFoundError,
  type Tournament,
  type TournamentDetails,
  type TournamentRepository,
  type TournamentRuleCheck,
  type TournamentStatus,
} from "@node-project/registration";
import type { DbClient } from "../db.js";

interface LockedTournamentRow {
  id: string;
  title: string;
  max_players: number;
  current_players: number;
  status: string;
  created_at: Date;
}

export class PostgresTournamentRepository implements TournamentRepository {
  constructor(private readonly prisma: DbClient) {}

  public async create(data: CreateTournamentData): Promise<Tournament> {
    const created = await this.prisma.tournament.create({
      data: {
        title: data.title,
        maxPlayers: data.maxPlayers,
      },
    });

    return {
      id: created.id,
      title: created.title,
      maxPlayers: created.maxPlayers,
      currentPlayers: created.currentPlayers,
      status: created.status as TournamentStatus,
      createdAt: created.createdAt,
    };
  }

  public async findAll(filter?: ListTournamentsFilter): Promise<Tournament[]> {
    const status = filter?.status;
    const limit = filter?.limit ?? DEFAULT_TOURNAMENTS_LIMIT;
    const offset = filter?.offset ?? 0;

    const rows = await this.prisma.tournament.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
      select: {
        id: true,
        title: true,
        maxPlayers: true,
        currentPlayers: true,
        status: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      maxPlayers: row.maxPlayers,
      currentPlayers: row.currentPlayers,
      status: row.status as TournamentStatus,
      createdAt: row.createdAt,
    }));
  }

  public async findById(id: string): Promise<TournamentDetails | null> {
    const row = await this.prisma.tournament.findUnique({
      where: { id },
      include: {
        registrations: {
          orderBy: { registeredAt: "asc" },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      title: row.title,
      maxPlayers: row.maxPlayers,
      currentPlayers: row.registrations.length,
      status: row.status as TournamentStatus,
      createdAt: row.createdAt,
      registrations: row.registrations,
    };
  }

  public async registerPlayer(
    tournamentId: string,
    userId: string,
    validate: TournamentRuleCheck,
  ): Promise<Registration> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedTournamentRow[]>`
        SELECT id, title, max_players, current_players, status, created_at
        FROM tournaments
        WHERE id = ${tournamentId}
        FOR UPDATE
      `;

      const locked = rows[0];
      if (!locked) {
        validate(null);
        throw new RegistrationNotFoundError("Tournament not found", {
          tournamentId,
        });
      }

      const registrations = await tx.registration.findMany({
        where: { tournamentId },
        orderBy: { registeredAt: "asc" },
      });

      const details: TournamentDetails = {
        id: locked.id,
        title: locked.title,
        maxPlayers: locked.max_players,
        currentPlayers: registrations.length,
        status: locked.status as TournamentStatus,
        createdAt: locked.created_at,
        registrations,
      };

      validate(details);

      const registration = await tx.registration.create({
        data: { tournamentId, userId },
      });

      await tx.tournament.update({
        where: { id: tournamentId },
        data: { currentPlayers: registrations.length + 1 },
      });

      return registration;
    });
  }

  public async cancelRegistration(
    tournamentId: string,
    userId: string,
    validate: TournamentRuleCheck,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedTournamentRow[]>`
        SELECT id, title, max_players, current_players, status, created_at
        FROM tournaments
        WHERE id = ${tournamentId}
        FOR UPDATE
      `;

      const locked = rows[0];
      if (!locked) {
        validate(null);
        throw new RegistrationNotFoundError("Tournament not found", {
          tournamentId,
        });
      }

      const registrations = await tx.registration.findMany({
        where: { tournamentId },
        orderBy: { registeredAt: "asc" },
      });

      const details: TournamentDetails = {
        id: locked.id,
        title: locked.title,
        maxPlayers: locked.max_players,
        currentPlayers: registrations.length,
        status: locked.status as TournamentStatus,
        createdAt: locked.created_at,
        registrations,
      };

      validate(details);

      await tx.registration.delete({
        where: {
          tournamentId_userId: { tournamentId, userId },
        },
      });

      await tx.tournament.update({
        where: { id: tournamentId },
        data: { currentPlayers: Math.max(0, registrations.length - 1) },
      });
    });
  }
}
