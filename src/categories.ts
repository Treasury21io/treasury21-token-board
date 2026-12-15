export const CATEGORIES = [
  { slug: "creative", name: "Creative & Design" },
  { slug: "finance", name: "Finance & Ops" },
  { slug: "devtools", name: "Dev Tools" },
  { slug: "productivity", name: "Productivity" },
  { slug: "crypto", name: "Crypto & Security" },
  { slug: "utilities", name: "Utilities" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export function isCategory(value: string): value is CategorySlug {
  return CATEGORIES.some((category) => category.slug === value);
}

export function categoryName(slug: string): string {
  return CATEGORIES.find((category) => category.slug === slug)?.name ?? slug;
}
