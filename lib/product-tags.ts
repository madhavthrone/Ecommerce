export function parseProductTags(value: string) {
  return [
    ...new Set(
      value
        .split(",")
        .map((tag) => tag.trim().normalize("NFKC").toLowerCase())
        .filter(Boolean),
    ),
  ];
}
