import { afterEach, describe, expect, it } from "vitest";

import { buildDatabaseUrlFromParts, getDatabaseUrl } from "./connection-string";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("database connection string helpers", () => {
  it("percent-encodes reserved characters when building from POSTGRES_* parts", () => {
    process.env.POSTGRES_HOST = "postgres";
    process.env.POSTGRES_PORT = "5432";
    process.env.POSTGRES_USER = "meta:user";
    process.env.POSTGRES_PASSWORD = "p/a@s:s word";
    process.env.POSTGRES_DB = "metamcp_db";

    const url = buildDatabaseUrlFromParts();

    expect(url).toBe(
      "postgresql://meta%3Auser:p%2Fa%40s%3As%20word@postgres:5432/metamcp_db",
    );
  });

  it("prefers an explicit DATABASE_URL when provided", () => {
    process.env.DATABASE_URL = "postgresql://user:pass@postgres:5432/metamcp_db";
    process.env.POSTGRES_HOST = "ignored";
    process.env.POSTGRES_PORT = "5432";
    process.env.POSTGRES_USER = "ignored";
    process.env.POSTGRES_PASSWORD = "ignored";
    process.env.POSTGRES_DB = "ignored";

    expect(getDatabaseUrl()).toBe(
      "postgresql://user:pass@postgres:5432/metamcp_db",
    );
  });

  it("rebuilds DATABASE_URL when it still contains env template placeholders", () => {
    process.env.DATABASE_URL =
      "postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}";
    process.env.POSTGRES_HOST = "postgres";
    process.env.POSTGRES_PORT = "5432";
    process.env.POSTGRES_USER = "meta:user";
    process.env.POSTGRES_PASSWORD = "p/a@s:s word";
    process.env.POSTGRES_DB = "metamcp_db";

    expect(getDatabaseUrl()).toBe(
      "postgresql://meta%3Auser:p%2Fa%40s%3As%20word@postgres:5432/metamcp_db",
    );
  });

  it("rebuilds DATABASE_URL when it matches raw POSTGRES_* parts and needs encoding", () => {
    process.env.POSTGRES_HOST = "postgres";
    process.env.POSTGRES_PORT = "5432";
    process.env.POSTGRES_USER = "metamcp_user";
    process.env.POSTGRES_PASSWORD = "p/a@s:s word";
    process.env.POSTGRES_DB = "metamcp_db";
    process.env.DATABASE_URL =
      "postgresql://metamcp_user:p/a@s:s word@postgres:5432/metamcp_db";

    expect(getDatabaseUrl()).toBe(
      "postgresql://metamcp_user:p%2Fa%40s%3As%20word@postgres:5432/metamcp_db",
    );
  });

  it("throws for an invalid explicit DATABASE_URL that does not match POSTGRES_* parts", () => {
    process.env.DATABASE_URL =
      "postgresql://metamcp_user:p/a@s:s word@postgres:5432/metamcp_db";
    process.env.POSTGRES_HOST = "postgres";
    process.env.POSTGRES_PORT = "5432";
    process.env.POSTGRES_USER = "other_user";
    process.env.POSTGRES_PASSWORD = "different";
    process.env.POSTGRES_DB = "other_db";

    expect(() => getDatabaseUrl()).toThrow(
      "DATABASE_URL is invalid. Percent-encode reserved characters in the username and password, or keep DATABASE_URL derived from POSTGRES_* so MetaMCP can rebuild it safely.",
    );
  });
});
