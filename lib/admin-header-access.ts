type AdminSessionUser = {
  role?: string | null;
  emailVerified?: boolean | null;
};

export function hasVerifiedAdminAccess(
  user: AdminSessionUser | null | undefined,
): boolean {
  return user?.role === "admin" && user.emailVerified === true;
}
