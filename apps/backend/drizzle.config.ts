/* eslint-disable @typescript-eslint/no-non-null-assertion */

import { defineConfig } from "drizzle-kit";

function readRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

const REQUIRED_POSTGRES_ENV_NAMES = [
  "POSTGRES_HOST",
  "POSTGRES_PORT",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "POSTGRES_DB",
] as const;

const DATABASE_URL_TEMPLATE_PATTERN =
  /\$\{[A-Z_][A-Z0-9_]*(?::-[^}]*)?\}|\$\([A-Z_][A-Z0-9_]*\)/i;

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

function hasTemplatePlaceholders(value: string): boolean {
  return DATABASE_URL_TEMPLATE_PATTERN.test(value);
}

function canBuildDatabaseUrlFromParts(): boolean {
  return REQUIRED_POSTGRES_ENV_NAMES.every((name) => !!process.env[name]);
}

function buildRawDatabaseUrlFromParts(): string {
  const protocol = process.env.POSTGRES_PROTOCOL || "postgresql";
  const host = readRequiredEnv("POSTGRES_HOST");
  const port = readRequiredEnv("POSTGRES_PORT");
  const user = readRequiredEnv("POSTGRES_USER");
  const password = readRequiredEnv("POSTGRES_PASSWORD");
  const database = readRequiredEnv("POSTGRES_DB");

  return `${protocol}://${user}:${password}@${host}:${port}/${database}`;
}

function buildDatabaseUrlFromParts(): string {
  const protocol = process.env.POSTGRES_PROTOCOL || "postgresql";
  const host = readRequiredEnv("POSTGRES_HOST");
  const port = readRequiredEnv("POSTGRES_PORT");
  const user = readRequiredEnv("POSTGRES_USER");
  const password = readRequiredEnv("POSTGRES_PASSWORD");
  const database = readRequiredEnv("POSTGRES_DB");

  const url = new URL(`${protocol}://${host}:${port}`);
  url.username = user;
  url.password = password;
  url.pathname = `/${database}`;
  return url.toString();
}

function getDatabaseUrl(): string {
  const explicitUrl = process.env.DATABASE_URL?.trim();

  if (!explicitUrl) {
    return buildDatabaseUrlFromParts();
  }

  if (hasTemplatePlaceholders(explicitUrl)) {
    if (!canBuildDatabaseUrlFromParts()) {
      throw new Error(
        "DATABASE_URL contains template placeholders, but POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER, POSTGRES_PASSWORD, and POSTGRES_DB are not fully set",
      );
    }

    return buildDatabaseUrlFromParts();
  }

  if (
    canBuildDatabaseUrlFromParts() &&
    trimTrailingSlashes(explicitUrl) ===
      trimTrailingSlashes(buildRawDatabaseUrlFromParts())
  ) {
    return buildDatabaseUrlFromParts();
  }

  try {
    return trimTrailingSlashes(new URL(explicitUrl).toString());
  } catch {
    throw new Error(
      "DATABASE_URL is invalid. Percent-encode reserved characters in the username and password, or keep DATABASE_URL derived from POSTGRES_* so MetaMCP can rebuild it safely.",
    );
  }
}

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: getDatabaseUrl(),
  },
});
