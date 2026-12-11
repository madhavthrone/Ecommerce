import { z } from "zod";

const authEnvironmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEON_AUTH_BASE_URL: z.url(),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
}).refine(
  (environment) =>
    Boolean(environment.NEON_AUTH_COOKIE_SECRET ?? environment.BETTER_AUTH_SECRET),
  "Set a 32-character Neon auth cookie secret.",
);

const databaseEnvironmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
});

export function getAuthEnvironment() {
  const result = authEnvironmentSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(
      "Authentication is not configured. Set DATABASE_URL, NEON_AUTH_BASE_URL, and a 32-character auth cookie secret.",
    );
  }

  const cookieSecret =
    result.data.NEON_AUTH_COOKIE_SECRET ?? result.data.BETTER_AUTH_SECRET;
  if (!cookieSecret) {
    throw new Error("Authentication requires a 32-character auth cookie secret.");
  }

  return { ...result.data, BETTER_AUTH_SECRET: cookieSecret };
}

export function hasAuthEnvironment() {
  return authEnvironmentSchema.safeParse(process.env).success;
}

export function hasDatabaseEnvironment() {
  return databaseEnvironmentSchema.safeParse(process.env).success;
}
