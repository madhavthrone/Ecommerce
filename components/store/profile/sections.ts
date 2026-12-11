export type ProfileUser = {
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  createdAt?: string;
};

export const profileSections = [
  { id: "orders", label: "Orders" },
  { id: "wishlist", label: "Wishlist" },
  { id: "addresses", label: "Addresses" },
  { id: "details", label: "Details" },
] as const;

export type ProfileSectionId = (typeof profileSections)[number]["id"];

export function isProfileSection(value: string): value is ProfileSectionId {
  return profileSections.some((section) => section.id === value);
}

export function readProfileSection(): ProfileSectionId {
  if (typeof window === "undefined") return "orders";
  const hash = window.location.hash.replace(/^#/, "");
  return isProfileSection(hash) ? hash : "orders";
}
