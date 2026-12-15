export const FLAG_REASONS = ["copyright_ip", "malware_spam", "broken_repo"] as const;

export type FlagReason = (typeof FLAG_REASONS)[number];

export function isFlagReason(value: string): value is FlagReason {
  return (FLAG_REASONS as readonly string[]).includes(value);
}

const BRANDS: { label: string; pattern: RegExp }[] = [
  { label: "Microsoft Office", pattern: /(^|[^a-z0-9])microsoft\s+office([^a-z0-9]|$)/i },
  { label: "QuickBooks", pattern: /(^|[^a-z0-9])quickbooks([^a-z0-9]|$)/i },
  { label: "Photoshop", pattern: /(^|[^a-z0-9])photoshop([^a-z0-9]|$)/i },
  { label: "Illustrator", pattern: /(^|[^a-z0-9])illustrator([^a-z0-9]|$)/i },
  { label: "Premiere", pattern: /(^|[^a-z0-9])premiere([^a-z0-9]|$)/i },
  { label: "AutoCAD", pattern: /(^|[^a-z0-9])autocad([^a-z0-9]|$)/i },
  { label: "Adobe", pattern: /(^|[^a-z0-9])adobe([^a-z0-9]|$)/i },
  { label: "Figma", pattern: /(^|[^a-z0-9])figma([^a-z0-9]|$)/i },
];

const INFRINGEMENT: { label: string; pattern: RegExp }[] = [
  { label: "leaked source", pattern: /leaked\s+source/i },
  { label: "stolen source", pattern: /stolen\s+source/i },
  { label: "cracked", pattern: /(^|[^a-z0-9])cracked([^a-z0-9]|$)/i },
  { label: "pirated", pattern: /(^|[^a-z0-9])pirated([^a-z0-9]|$)/i },
  { label: "warez", pattern: /(^|[^a-z0-9])warez([^a-z0-9]|$)/i },
  { label: "keygen", pattern: /(^|[^a-z0-9])keygen([^a-z0-9]|$)/i },
  { label: "nulled", pattern: /(^|[^a-z0-9])nulled([^a-z0-9]|$)/i },
  { label: "decompiled", pattern: /(^|[^a-z0-9])decompiled([^a-z0-9]|$)/i },
];

export function trademarkInTitle(title: string): string | null {
  for (const brand of BRANDS) {
    if (brand.pattern.test(title)) return brand.label;
  }
  return null;
}

export function infringementTerm(text: string): string | null {
  for (const term of INFRINGEMENT) {
    if (term.pattern.test(text)) return term.label;
  }
  return null;
}

export function screenSubmission(input: {
  title: string;
  pitch: string;
  replaces: string | null;
  spec: string;
  tasks: { title: string; acceptance: string }[];
}): string | null {
  const brand = trademarkInTitle(input.title);
  if (brand) {
    return `Give this clean-room project an original name. Put “${brand}” in the Replaces / Alternative to field instead of the title.`;
  }
  const blob = [
    input.title,
    input.pitch,
    input.replaces ?? "",
    input.spec,
    ...input.tasks.flatMap((task) => [task.title, task.acceptance]),
  ].join("\n");
  const term = infringementTerm(blob);
  if (term) {
    return `This listing was rejected because it includes “${term}”. treasury21 only lists clean-room open-source work.`;
  }
  return null;
}
