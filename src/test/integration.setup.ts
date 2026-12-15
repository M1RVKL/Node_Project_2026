import { assertSafeTestDatabaseUrl } from "./assertTestDatabase.js";

process.env.NODE_ENV = "test";
assertSafeTestDatabaseUrl(process.env.DATABASE_URL);
