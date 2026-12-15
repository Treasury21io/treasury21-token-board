import type { CategorySlug } from "./categories";
import { isCategory } from "./categories";

export type TemplateId = "saas" | "devtools" | "utility";

export interface TaskDraft {
  title: string;
  acceptance: string;
}

export interface PostDraft {
  title: string;
  category: string;
  pitch: string;
  replaces: string;
  repoUrl: string;
  testCommand: string;
  spec: string;
  cleanRoom: boolean;
  tasks: TaskDraft[];
  errors: string[];
  notes: string[];
  template: TemplateId | null;
}

export const TEMPLATES: Record<
  TemplateId,
  {
    label: string;
    category: CategorySlug;
    pitch: string;
    testCommand: string;
    spec: string;
    tasks: TaskDraft[];
  }
> = {
  saas: {
    label: "Open-source SaaS alternative",
    category: "finance",
    pitch: "A clean-room, local-first alternative people can run when a subscription gets too expensive.",
    testCommand: "npm test",
    spec: [
      "A clean-room, local-first alternative to a hosted subscription product.",
      "Build it from public documentation and original design only. Do not copy the incumbent's source, assets, or trademarks. The optional Replaces field is a hint for humans, not a name you may put in the UI.",
      "v0 should include one core record type with create and list tests, a documented file format, and the test command passing on a fresh checkout.",
      "Replace this paragraph with the public specs or manuals the implementation will follow, and with the smallest slice a contributor can finish in an afternoon.",
    ].join("\n\n"),
    tasks: [
      {
        title: "Document the public specs this project follows",
        acceptance: "README lists each public spec or manual with a link, and states that no proprietary code is used.",
      },
      {
        title: "Test the core record create and list path",
        acceptance: "npm test passes and covers creating a record, listing it, and rejecting an invalid one.",
      },
    ],
  },
  devtools: {
    label: "Developer tool",
    category: "devtools",
    pitch: "A local developer tool with a short CLI, a documented config, and tests that fail for the right reason.",
    testCommand: "npm test",
    spec: [
      "A local developer tool. No account, no telemetry, no hosted control plane in v0.",
      "Invent a short original config format and document every field. Do not copy a vendor's config file. The CLI should be usable on a fresh checkout after reading the README.",
      "Replace this paragraph with the command the tool wraps, the public format it speaks, and the smallest vertical slice contributors should land first.",
    ].join("\n\n"),
    tasks: [
      {
        title: "CLI happy path and non-zero failure",
        acceptance: "The CLI exits 0 on a fixture success and non-zero on a fixture failure, both covered by npm test.",
      },
      {
        title: "Document the original config format",
        acceptance: "README shows a sample config, names every field, and states it is not a copy of a vendor format.",
      },
    ],
  },
  utility: {
    label: "Utility / Research",
    category: "utilities",
    pitch: "A small utility or research tool with fixtures, a public-spec citation, and a test a stranger can run.",
    testCommand: "python -m pytest",
    spec: [
      "A small utility or research tool. v0 does one job and proves it with fixtures.",
      "Cite the public papers, RFCs, or manuals the work follows. Do not copy proprietary implementations. Generated fixtures live in the repo so a contributor does not need a commercial sample.",
      "Replace this paragraph with the input, the output, and the theorem, format, or behavior the tests lock down.",
    ].join("\n\n"),
    tasks: [
      {
        title: "Lock a fixture input and output",
        acceptance: "pytest compares one fixture input to the expected output and fails if a byte changes.",
      },
      {
        title: "Cite the public sources",
        acceptance: "README links the public documents this tool implements and says contributors must not copy proprietary code.",
      },
    ],
  },
};

export function isTemplate(value: string | undefined): value is TemplateId {
  return value === "saas" || value === "devtools" || value === "utility";
}

export function draftFrom(input: Partial<PostDraft> = {}): PostDraft {
  const tasks = [...(input.tasks ?? [])];
  while (tasks.length < 5) tasks.push({ title: "", acceptance: "" });
  return {
    title: input.title ?? "",
    category: input.category && isCategory(input.category) ? input.category : "creative",
    pitch: input.pitch ?? "",
    replaces: input.replaces ?? "",
    repoUrl: input.repoUrl ?? "",
    testCommand: input.testCommand ?? "",
    spec: input.spec ?? "",
    cleanRoom: input.cleanRoom ?? false,
    errors: input.errors ?? [],
    notes: input.notes ?? [],
    template: input.template ?? null,
    tasks: tasks.slice(0, 5),
  };
}

export function draftForTemplate(template: TemplateId | null, category: string | undefined): PostDraft {
  if (!template) {
    return draftFrom({ category: category && isCategory(category) ? category : "creative" });
  }
  const chosen = TEMPLATES[template];
  return draftFrom({
    template,
    category: chosen.category,
    pitch: chosen.pitch,
    testCommand: chosen.testCommand,
    spec: chosen.spec,
    tasks: chosen.tasks,
  });
}
