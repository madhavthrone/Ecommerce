import { z } from "zod";

const authEnvironmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
});

const databaseEnvironmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

export function getAuthEnvironment() {
  const result = authEnvironmentSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(
      "Authentication is not configured. Set DATABASE_URL, BETTER_AUTH_SECRET (at least 32 characters), and BETTER_AUTH_URL.",
    );
  }

  return result.data;
}

export function hasAuthEnvironment() {
  return authEnvironmentSchema.safeParse(process.env).success;
}

export function hasDatabaseEnvironment() {
  return databaseEnvironmentSchema.safeParse(process.env).success;
}
