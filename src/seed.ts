import type { TaskStatus } from "./types";

export interface SeedTask {
  title: string;
  acceptance: string;
  status: TaskStatus;
  claimedBy?: string;
  prUrl?: string;
  prAuthor?: string;
}

export interface SeedProject {
  slug: string;
  title: string;
  category: "creative" | "finance" | "devtools" | "productivity" | "crypto" | "utilities";
  pitch: string;
  replaces: string | null;
  repoUrl: string;
  testCommand: string;
  spec: string;
  seedVotes: number;
  createdAt: string;
  tasks: SeedTask[];
}

function repo(name: string): string {
  return `https://github.com/treasury21-community/${name}`;
}

function pull(name: string, number: number): string {
  return `https://github.com/treasury21-community/${name}/pull/${number}`;
}

function spec(paragraphs: string[]): string {
  return paragraphs.join("\n\n");
}

// Sort leaders for this seed: top quorum, newest anvil, most open framecut, most active ledgerline.
export const SEED: SeedProject[] = [
  {
    slug: "quorum",
    title: "Quorum",
    category: "crypto",
    pitch: "A clean-room post-quantum toolkit: ML-KEM, ML-DSA, and a small CLI built only from public NIST specs.",
    replaces: null,
    repoUrl: repo("quorum"),
    testCommand: "npm test",
    seedVotes: 128,
    createdAt: "2026-09-02T15:00:00.000Z",
    spec: spec([
      "Quorum is a TypeScript library and CLI for two public NIST post-quantum standards: FIPS 203 (ML-KEM) and FIPS 204 (ML-DSA). v0 implements ML-KEM-768 and ML-DSA-44 and checks them against known-answer vectors committed in the repo.",
      "Write the math from the FIPS documents. Do not fork OpenSSL, do not vendor a copied reference implementation, and do not decompile another library. Fixtures should be generated or transcribed from published test vectors, with the source of each file named in the README.",
      "Out of scope: TLS, certificates, and any shim that links a proprietary crypto module. The CLI prints machine-readable output and exits non-zero on bad lengths.",
    ]),
    tasks: [
      {
        title: "Parse ML-KEM-768 known-answer vectors",
        acceptance: "A JSON fixture loader reads published vector fields and npm test checks at least two encaps/decaps pairs.",
        status: "merged",
        prAuthor: "riverforge",
        prUrl: pull("quorum", 1),
      },
      {
        title: "Add a deterministic SHAKE256 helper",
        acceptance: "SHAKE256 matches published test vectors and has no dependency on a closed-source digest.",
        status: "merged",
        prAuthor: "sandpiper",
        prUrl: pull("quorum", 2),
      },
      {
        title: "CLI command for ML-KEM-768 keygen",
        acceptance: "quorum kem keygen --alg ml-kem-768 writes a keypair and npm test covers the happy path plus a bad algorithm name.",
        status: "pr_submitted",
        prAuthor: "quartzline",
        prUrl: pull("quorum", 3),
      },
      {
        title: "Implement ML-DSA-44 sign and verify",
        acceptance: "Sign and verify match a published ML-DSA-44 vector, and a flipped bit fails verification.",
        status: "open",
      },
      {
        title: "Reject malformed key lengths",
        acceptance: "Wrong key sizes throw a typed error, and npm test asserts the message and the exit code.",
        status: "open",
      },
    ],
  },
  {
    slug: "lumen",
    title: "Lumen",
    category: "creative",
    pitch: "A clean-room photo editor: open a PNG, stack non-destructive adjustments, and write a new PNG.",
    replaces: "Adobe Photoshop",
    repoUrl: repo("lumen"),
    testCommand: "npm test",
    seedVotes: 111,
    createdAt: "2026-09-30T15:00:00.000Z",
    spec: spec([
      "Lumen is a local photo editor with no account. v0 opens a PNG, applies a stack of adjustments, and writes a new PNG. Pixel operations are original code checked against hand-built fixtures.",
      "Follow the public PNG specification. Do not read a commercial plug-in SDK, decompile a closed editor, or copy filter kernels. UI names must be original. The Replaces line is a hint for people, not a name or icon the app may use.",
      "Ship a tiny fixture PNG generated in-repo so tests never need a sample file from another product.",
    ]),
    tasks: [
      {
        title: "Round-trip an uncompressed PNG",
        acceptance: "Load and save a fixture PNG and npm test asserts the pixel buffer matches.",
        status: "merged",
        prAuthor: "packetwitch",
        prUrl: pull("lumen", 1),
      },
      {
        title: "Crop against a golden hash",
        acceptance: "Cropping a fixture to a known rectangle matches a committed hash.",
        status: "merged",
        prAuthor: "packetwitch",
        prUrl: pull("lumen", 2),
      },
      {
        title: "Levels adjustment against a gray-ramp fixture",
        acceptance: "A gray ramp maps through black/white points to the expected bytes, covered by npm test.",
        status: "claimed",
        claimedBy: "motefox",
      },
      {
        title: "Non-destructive layer stack",
        acceptance: "Two layers in normal blend composite to a fixture, and toggling a layer off restores the base.",
        status: "open",
      },
      {
        title: "Export an sRGB PNG from the adjustment stack",
        acceptance: "The export path writes a PNG that reloads to the same pixels, with npm test covering it.",
        status: "open",
      },
      {
        title: "Document original keyboard shortcuts",
        acceptance: "README lists the shortcuts this app invented. It does not copy another product's shortcut map.",
        status: "open",
      },
    ],
  },
  {
    slug: "ledgerline",
    title: "Ledgerline",
    category: "finance",
    pitch: "Double-entry bookkeeping for a small shop: balanced journals, a P&L, and invoices without a subscription.",
    replaces: "QuickBooks",
    repoUrl: repo("ledgerline"),
    testCommand: "npm test",
    seedVotes: 97,
    createdAt: "2026-10-12T15:00:00.000Z",
    spec: spec([
      "Ledgerline is local double-entry bookkeeping. v0 has a chart of accounts, journal entries that must balance, a profit-and-loss report, and invoices rendered with an original PDF writer.",
      "Build the PDF from the public PDF specification. Do not copy a commercial accounting engine, report layout, or help text. Account names should follow public tax guidance in original wording.",
      "A single JSON or SQLite file is the database. No phone-home, no account, no bank credentials stored by this board.",
    ]),
    tasks: [
      {
        title: "Refuse unbalanced journal entries",
        acceptance: "Posting a journal whose debits do not equal credits throws, and npm test covers both the rejection and a balanced post.",
        status: "merged",
        prAuthor: "riverforge",
        prUrl: pull("ledgerline", 1),
      },
      {
        title: "Seed a sole-proprietor chart of accounts",
        acceptance: "The default chart includes original labels for cash, income, and expenses, and npm test lists the account types.",
        status: "merged",
        prAuthor: "riverforge",
        prUrl: pull("ledgerline", 2),
      },
      {
        title: "Profit-and-loss for a fixture month",
        acceptance: "A fixture month produces the expected income, expense, and net figures.",
        status: "merged",
        prAuthor: "packetwitch",
        prUrl: pull("ledgerline", 3),
      },
      {
        title: "CSV bank import with a documented column map",
        acceptance: "A sample CSV imports into draft journal lines, and the README documents every column.",
        status: "pr_submitted",
        prAuthor: "quartzline",
        prUrl: pull("ledgerline", 4),
      },
      {
        title: "Render an invoice with an original PDF writer",
        acceptance: "An invoice fixture writes a PDF whose extracted text contains the total, using code written from the public PDF spec.",
        status: "open",
      },
    ],
  },
  {
    slug: "framecut",
    title: "Framecut",
    category: "creative",
    pitch: "A clean-room cutter for short videos: trim clips, order a timeline, and export an edit list.",
    replaces: "Adobe Premiere",
    repoUrl: repo("framecut"),
    testCommand: "npm test",
    seedVotes: 84,
    createdAt: "2026-10-28T15:00:00.000Z",
    spec: spec([
      "Framecut is a timeline for short cuts. v0 imports an MP4, trims clips, orders them, and exports an edit decision list plus a tiny rendered fixture.",
      "Parse containers from the public ISO/IEC 14496-12 base media file format. Do not copy another editor's project XML, keyboard map, or closed-source decoder. Tests use a synthetic clip generated in this repo.",
      "The Replaces line tells a human what job this is for. The app's own name, icon, and file extension stay original.",
    ]),
    tasks: [
      {
        title: "Hash four synthetic frames",
        acceptance: "The fixture runner hashes a 4-frame clip generated by the test suite.",
        status: "merged",
        prAuthor: "packetwitch",
        prUrl: pull("framecut", 1),
      },
      {
        title: "Project file JSON schema",
        acceptance: "A timeline round-trips through JSON and a migration test covers a missing field.",
        status: "pr_submitted",
        prAuthor: "sandpiper",
        prUrl: pull("framecut", 2),
      },
      {
        title: "List MP4 tracks from public ISOBMFF boxes",
        acceptance: "A fixture MP4 yields the expected track count using a parser written from the public box layout.",
        status: "open",
      },
      {
        title: "Timeline trim, order, and ripple delete",
        acceptance: "Unit tests cover trim, reorder, and ripple delete without mutating the source media.",
        status: "open",
      },
      {
        title: "Export an EDL from the timeline",
        acceptance: "The edit list text matches a fixture for a two-clip timeline.",
        status: "open",
      },
      {
        title: "Waveform peaks from a PCM fixture",
        acceptance: "A PCM fixture produces the expected peak JSON and npm test locks the numbers.",
        status: "open",
      },
    ],
  },
  {
    slug: "keystone",
    title: "Keystone",
    category: "productivity",
    pitch: "Local-first notes: a folder of markdown, backlinks, and search, with no account.",
    replaces: "Notion",
    repoUrl: repo("keystone"),
    testCommand: "npm test",
    seedVotes: 76,
    createdAt: "2026-11-22T15:00:00.000Z",
    spec: spec([
      "Keystone stores notes as markdown files in a folder you pick. v0 indexes backlinks and searches that folder. There is no sync service and no account.",
      "The format is CommonMark plus a small original front-matter convention documented in the README. Do not clone another app's block model or proprietary export. Interop is markdown in, markdown out.",
    ]),
    tasks: [
      {
        title: "Atomic markdown writes",
        acceptance: "Saving a note uses a temp file and rename, and npm test interrupts neither the old nor the new contents.",
        status: "merged",
        prAuthor: "linenbench",
        prUrl: pull("keystone", 1),
      },
      {
        title: "Backlink index",
        acceptance: "Linking A to B makes B list A, and removing the link updates the index.",
        status: "pr_submitted",
        prAuthor: "linenbench",
        prUrl: pull("keystone", 2),
      },
      {
        title: "Full-text search over fixtures",
        acceptance: "Search returns the fixture note for a unique word and ignores a word that is not there.",
        status: "open",
      },
      {
        title: "Daily note date parser",
        acceptance: "ISO dates and a documented natural form both resolve to the same note path.",
        status: "open",
      },
    ],
  },
  {
    slug: "vectora",
    title: "Vectora",
    category: "creative",
    pitch: "A clean-room vector editor for logos and diagrams, with SVG as the public interchange format.",
    replaces: "Adobe Illustrator",
    repoUrl: repo("vectora"),
    testCommand: "npm test",
    seedVotes: 69,
    createdAt: "2026-11-09T15:00:00.000Z",
    spec: spec([
      "Vectora edits cubic paths and basic shapes. v0 imports and exports a documented subset of SVG 1.1 (paths, rects, groups) and can union two simple polygons.",
      "Implement the geometry yourself. Do not port a commercial editor and do not copy icon outlines from a commercial set. SVG is the interchange format because the specification is public.",
    ]),
    tasks: [
      {
        title: "Import a tiny SVG subset",
        acceptance: "A fixture with one rect and one path loads into the document model.",
        status: "claimed",
        claimedBy: "motefox",
      },
      {
        title: "Cubic path hit testing",
        acceptance: "Hit tests return the nearest point on a fixture curve within a stated tolerance.",
        status: "open",
      },
      {
        title: "Boolean union of two polygons",
        acceptance: "Union of two overlapping squares matches a fixture polygon, covered by unit tests.",
        status: "open",
      },
      {
        title: "SVG export that reimports",
        acceptance: "Exporting a fixture and importing it again preserves path commands.",
        status: "open",
      },
    ],
  },
  {
    slug: "folio",
    title: "Folio",
    category: "utilities",
    pitch: "A clean-room PDF studio for merging, splitting, and extracting text from documents you already have.",
    replaces: "Adobe Acrobat",
    repoUrl: repo("folio"),
    testCommand: "python -m pytest",
    seedVotes: 58,
    createdAt: "2026-12-04T15:00:00.000Z",
    spec: spec([
      "Folio speaks PDF 1.7 as documented in the public ISO 32000-1 specification. v0 parses a cross-reference, merges pages, and extracts text when a ToUnicode map is present.",
      "Ship hand-built fixture PDFs with known object graphs. Do not copy font programs out of commercial PDF products. Generate any character map inside this repo and document it.",
    ]),
    tasks: [
      {
        title: "Extract text using a fixture ToUnicode map",
        acceptance: "pytest extracts the expected sentence from a hand-built PDF fixture.",
        status: "pr_submitted",
        prAuthor: "linenbench",
        prUrl: pull("folio", 1),
      },
      {
        title: "Parse a PDF 1.7 cross-reference",
        acceptance: "A hand-built fixture reports the expected object count and generation numbers.",
        status: "open",
      },
      {
        title: "Merge two fixture PDFs",
        acceptance: "Merging two single-page fixtures yields a two-page document and pytest checks the page count.",
        status: "open",
      },
      {
        title: "Split a fixture back into pages",
        acceptance: "Splitting the merged fixture returns two documents whose page counts are 1.",
        status: "open",
      },
    ],
  },
  {
    slug: "anvil",
    title: "Anvil",
    category: "devtools",
    pitch: "A local test runner that reruns failures first and writes JUnit XML, with no cloud account.",
    replaces: null,
    repoUrl: repo("anvil"),
    testCommand: "npm test",
    seedVotes: 41,
    createdAt: "2026-12-11T15:00:00.000Z",
    spec: spec([
      "Anvil runs a command, records the exit code and duration, caches by content hash, and reruns failures first. v0 is a CLI with a short original config file documented in the README.",
      "JUnit XML should follow the widely published schema. Do not copy a hosted CI vendor's config format. No account, no telemetry, no remote cache.",
    ]),
    tasks: [
      {
        title: "CLI exit codes for pass and fail",
        acceptance: "Anvil exits 0 when the command passes and 1 when it fails, covered by npm test.",
        status: "claimed",
        claimedBy: "sandpiper",
      },
      {
        title: "Watch-mode debounce",
        acceptance: "Two changes inside the debounce window cause one rerun, and npm test fakes the clock.",
        status: "open",
      },
      {
        title: "JUnit XML writer",
        acceptance: "A passing and a failing test produce XML with the expected testcase counts.",
        status: "open",
      },
      {
        title: "Cache key from file hashes",
        acceptance: "Changing a hashed input misses the cache, and an unchanged input hits it.",
        status: "open",
      },
    ],
  },
];
