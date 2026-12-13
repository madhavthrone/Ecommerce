import { z } from "zod";

const authEnvironmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url().optional(),
});

const databaseEnvironmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

export function getAuthEnvironment() {
  const result = authEnvironmentSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(
      "Authentication is not configured. Set DATABASE_URL and a 32-character BETTER_AUTH_SECRET.",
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
