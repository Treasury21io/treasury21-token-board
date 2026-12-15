-- Seed starter listings for treasury21.
-- Generated from src/seed.ts. Do not edit by hand.

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('quorum', 'Quorum', 'crypto', 'A clean-room post-quantum toolkit: ML-KEM, ML-DSA, and a small CLI built only from public NIST specs.', NULL, 'https://github.com/treasury21-community/quorum', 'npm test', 'Quorum is a TypeScript library and CLI for two public NIST post-quantum standards: FIPS 203 (ML-KEM) and FIPS 204 (ML-DSA). v0 implements ML-KEM-768 and ML-DSA-44 and checks them against known-answer vectors committed in the repo.

Write the math from the FIPS documents. Do not fork OpenSSL, do not vendor a copied reference implementation, and do not decompile another library. Fixtures should be generated or transcribed from published test vectors, with the source of each file named in the README.

Out of scope: TLS, certificates, and any shim that links a proprietary crypto module. The CLI prints machine-readable output and exits non-zero on bad lengths.', 1, 128, '2026-09-02T15:00:00.000Z', '2026-09-02T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Parse ML-KEM-768 known-answer vectors', 'A JSON fixture loader reads published vector fields and npm test checks at least two encaps/decaps pairs.', 'merged', 'riverforge', '2026-09-02T15:00:00.000Z', 'https://github.com/treasury21-community/quorum/pull/1', 'riverforge', '2026-09-02T15:00:00.000Z', '2026-09-02T15:00:00.000Z'
FROM projects WHERE slug = 'quorum';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Add a deterministic SHAKE256 helper', 'SHAKE256 matches published test vectors and has no dependency on a closed-source digest.', 'merged', 'sandpiper', '2026-09-02T15:00:00.000Z', 'https://github.com/treasury21-community/quorum/pull/2', 'sandpiper', '2026-09-02T15:00:00.000Z', '2026-09-02T15:00:00.000Z'
FROM projects WHERE slug = 'quorum';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'CLI command for ML-KEM-768 keygen', 'quorum kem keygen --alg ml-kem-768 writes a keypair and npm test covers the happy path plus a bad algorithm name.', 'pr_submitted', 'quartzline', '2026-09-02T15:00:00.000Z', 'https://github.com/treasury21-community/quorum/pull/3', 'quartzline', '2026-09-02T15:00:00.000Z', '2026-09-02T15:00:00.000Z'
FROM projects WHERE slug = 'quorum';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Implement ML-DSA-44 sign and verify', 'Sign and verify match a published ML-DSA-44 vector, and a flipped bit fails verification.', 'open', NULL, NULL, NULL, NULL, '2026-09-02T15:00:00.000Z', '2026-09-02T15:00:00.000Z'
FROM projects WHERE slug = 'quorum';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Reject malformed key lengths', 'Wrong key sizes throw a typed error, and npm test asserts the message and the exit code.', 'open', NULL, NULL, NULL, NULL, '2026-09-02T15:00:00.000Z', '2026-09-02T15:00:00.000Z'
FROM projects WHERE slug = 'quorum';

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('lumen', 'Lumen', 'creative', 'A clean-room photo editor: open a PNG, stack non-destructive adjustments, and write a new PNG.', 'Adobe Photoshop', 'https://github.com/treasury21-community/lumen', 'npm test', 'Lumen is a local photo editor with no account. v0 opens a PNG, applies a stack of adjustments, and writes a new PNG. Pixel operations are original code checked against hand-built fixtures.

Follow the public PNG specification. Do not read a commercial plug-in SDK, decompile a closed editor, or copy filter kernels. UI names must be original. The Replaces line is a hint for people, not a name or icon the app may use.

Ship a tiny fixture PNG generated in-repo so tests never need a sample file from another product.', 1, 111, '2026-09-30T15:00:00.000Z', '2026-09-30T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Round-trip an uncompressed PNG', 'Load and save a fixture PNG and npm test asserts the pixel buffer matches.', 'merged', 'packetwitch', '2026-09-30T15:00:00.000Z', 'https://github.com/treasury21-community/lumen/pull/1', 'packetwitch', '2026-09-30T15:00:00.000Z', '2026-09-30T15:00:00.000Z'
FROM projects WHERE slug = 'lumen';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Crop against a golden hash', 'Cropping a fixture to a known rectangle matches a committed hash.', 'merged', 'packetwitch', '2026-09-30T15:00:00.000Z', 'https://github.com/treasury21-community/lumen/pull/2', 'packetwitch', '2026-09-30T15:00:00.000Z', '2026-09-30T15:00:00.000Z'
FROM projects WHERE slug = 'lumen';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Levels adjustment against a gray-ramp fixture', 'A gray ramp maps through black/white points to the expected bytes, covered by npm test.', 'claimed', 'motefox', '2026-09-30T15:00:00.000Z', NULL, NULL, '2026-09-30T15:00:00.000Z', '2026-09-30T15:00:00.000Z'
FROM projects WHERE slug = 'lumen';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Non-destructive layer stack', 'Two layers in normal blend composite to a fixture, and toggling a layer off restores the base.', 'open', NULL, NULL, NULL, NULL, '2026-09-30T15:00:00.000Z', '2026-09-30T15:00:00.000Z'
FROM projects WHERE slug = 'lumen';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Export an sRGB PNG from the adjustment stack', 'The export path writes a PNG that reloads to the same pixels, with npm test covering it.', 'open', NULL, NULL, NULL, NULL, '2026-09-30T15:00:00.000Z', '2026-09-30T15:00:00.000Z'
FROM projects WHERE slug = 'lumen';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Document original keyboard shortcuts', 'README lists the shortcuts this app invented. It does not copy another product''s shortcut map.', 'open', NULL, NULL, NULL, NULL, '2026-09-30T15:00:00.000Z', '2026-09-30T15:00:00.000Z'
FROM projects WHERE slug = 'lumen';

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('ledgerline', 'Ledgerline', 'finance', 'Double-entry bookkeeping for a small shop: balanced journals, a P&L, and invoices without a subscription.', 'QuickBooks', 'https://github.com/treasury21-community/ledgerline', 'npm test', 'Ledgerline is local double-entry bookkeeping. v0 has a chart of accounts, journal entries that must balance, a profit-and-loss report, and invoices rendered with an original PDF writer.

Build the PDF from the public PDF specification. Do not copy a commercial accounting engine, report layout, or help text. Account names should follow public tax guidance in original wording.

A single JSON or SQLite file is the database. No phone-home, no account, no bank credentials stored by this board.', 1, 97, '2026-10-12T15:00:00.000Z', '2026-10-12T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Refuse unbalanced journal entries', 'Posting a journal whose debits do not equal credits throws, and npm test covers both the rejection and a balanced post.', 'merged', 'riverforge', '2026-10-12T15:00:00.000Z', 'https://github.com/treasury21-community/ledgerline/pull/1', 'riverforge', '2026-10-12T15:00:00.000Z', '2026-10-12T15:00:00.000Z'
FROM projects WHERE slug = 'ledgerline';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Seed a sole-proprietor chart of accounts', 'The default chart includes original labels for cash, income, and expenses, and npm test lists the account types.', 'merged', 'riverforge', '2026-10-12T15:00:00.000Z', 'https://github.com/treasury21-community/ledgerline/pull/2', 'riverforge', '2026-10-12T15:00:00.000Z', '2026-10-12T15:00:00.000Z'
FROM projects WHERE slug = 'ledgerline';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Profit-and-loss for a fixture month', 'A fixture month produces the expected income, expense, and net figures.', 'merged', 'packetwitch', '2026-10-12T15:00:00.000Z', 'https://github.com/treasury21-community/ledgerline/pull/3', 'packetwitch', '2026-10-12T15:00:00.000Z', '2026-10-12T15:00:00.000Z'
FROM projects WHERE slug = 'ledgerline';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'CSV bank import with a documented column map', 'A sample CSV imports into draft journal lines, and the README documents every column.', 'pr_submitted', 'quartzline', '2026-10-12T15:00:00.000Z', 'https://github.com/treasury21-community/ledgerline/pull/4', 'quartzline', '2026-10-12T15:00:00.000Z', '2026-10-12T15:00:00.000Z'
FROM projects WHERE slug = 'ledgerline';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Render an invoice with an original PDF writer', 'An invoice fixture writes a PDF whose extracted text contains the total, using code written from the public PDF spec.', 'open', NULL, NULL, NULL, NULL, '2026-10-12T15:00:00.000Z', '2026-10-12T15:00:00.000Z'
FROM projects WHERE slug = 'ledgerline';

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('framecut', 'Framecut', 'creative', 'A clean-room cutter for short videos: trim clips, order a timeline, and export an edit list.', 'Adobe Premiere', 'https://github.com/treasury21-community/framecut', 'npm test', 'Framecut is a timeline for short cuts. v0 imports an MP4, trims clips, orders them, and exports an edit decision list plus a tiny rendered fixture.

Parse containers from the public ISO/IEC 14496-12 base media file format. Do not copy another editor''s project XML, keyboard map, or closed-source decoder. Tests use a synthetic clip generated in this repo.

The Replaces line tells a human what job this is for. The app''s own name, icon, and file extension stay original.', 1, 84, '2026-10-28T15:00:00.000Z', '2026-10-28T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Hash four synthetic frames', 'The fixture runner hashes a 4-frame clip generated by the test suite.', 'merged', 'packetwitch', '2026-10-28T15:00:00.000Z', 'https://github.com/treasury21-community/framecut/pull/1', 'packetwitch', '2026-10-28T15:00:00.000Z', '2026-10-28T15:00:00.000Z'
FROM projects WHERE slug = 'framecut';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Project file JSON schema', 'A timeline round-trips through JSON and a migration test covers a missing field.', 'pr_submitted', 'sandpiper', '2026-10-28T15:00:00.000Z', 'https://github.com/treasury21-community/framecut/pull/2', 'sandpiper', '2026-10-28T15:00:00.000Z', '2026-10-28T15:00:00.000Z'
FROM projects WHERE slug = 'framecut';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'List MP4 tracks from public ISOBMFF boxes', 'A fixture MP4 yields the expected track count using a parser written from the public box layout.', 'open', NULL, NULL, NULL, NULL, '2026-10-28T15:00:00.000Z', '2026-10-28T15:00:00.000Z'
FROM projects WHERE slug = 'framecut';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Timeline trim, order, and ripple delete', 'Unit tests cover trim, reorder, and ripple delete without mutating the source media.', 'open', NULL, NULL, NULL, NULL, '2026-10-28T15:00:00.000Z', '2026-10-28T15:00:00.000Z'
FROM projects WHERE slug = 'framecut';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Export an EDL from the timeline', 'The edit list text matches a fixture for a two-clip timeline.', 'open', NULL, NULL, NULL, NULL, '2026-10-28T15:00:00.000Z', '2026-10-28T15:00:00.000Z'
FROM projects WHERE slug = 'framecut';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Waveform peaks from a PCM fixture', 'A PCM fixture produces the expected peak JSON and npm test locks the numbers.', 'open', NULL, NULL, NULL, NULL, '2026-10-28T15:00:00.000Z', '2026-10-28T15:00:00.000Z'
FROM projects WHERE slug = 'framecut';

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('keystone', 'Keystone', 'productivity', 'Local-first notes: a folder of markdown, backlinks, and search, with no account.', 'Notion', 'https://github.com/treasury21-community/keystone', 'npm test', 'Keystone stores notes as markdown files in a folder you pick. v0 indexes backlinks and searches that folder. There is no sync service and no account.

The format is CommonMark plus a small original front-matter convention documented in the README. Do not clone another app''s block model or proprietary export. Interop is markdown in, markdown out.', 1, 76, '2026-11-22T15:00:00.000Z', '2026-11-22T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Atomic markdown writes', 'Saving a note uses a temp file and rename, and npm test interrupts neither the old nor the new contents.', 'merged', 'linenbench', '2026-11-22T15:00:00.000Z', 'https://github.com/treasury21-community/keystone/pull/1', 'linenbench', '2026-11-22T15:00:00.000Z', '2026-11-22T15:00:00.000Z'
FROM projects WHERE slug = 'keystone';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Backlink index', 'Linking A to B makes B list A, and removing the link updates the index.', 'pr_submitted', 'linenbench', '2026-11-22T15:00:00.000Z', 'https://github.com/treasury21-community/keystone/pull/2', 'linenbench', '2026-11-22T15:00:00.000Z', '2026-11-22T15:00:00.000Z'
FROM projects WHERE slug = 'keystone';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Full-text search over fixtures', 'Search returns the fixture note for a unique word and ignores a word that is not there.', 'open', NULL, NULL, NULL, NULL, '2026-11-22T15:00:00.000Z', '2026-11-22T15:00:00.000Z'
FROM projects WHERE slug = 'keystone';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Daily note date parser', 'ISO dates and a documented natural form both resolve to the same note path.', 'open', NULL, NULL, NULL, NULL, '2026-11-22T15:00:00.000Z', '2026-11-22T15:00:00.000Z'
FROM projects WHERE slug = 'keystone';

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('vectora', 'Vectora', 'creative', 'A clean-room vector editor for logos and diagrams, with SVG as the public interchange format.', 'Adobe Illustrator', 'https://github.com/treasury21-community/vectora', 'npm test', 'Vectora edits cubic paths and basic shapes. v0 imports and exports a documented subset of SVG 1.1 (paths, rects, groups) and can union two simple polygons.

Implement the geometry yourself. Do not port a commercial editor and do not copy icon outlines from a commercial set. SVG is the interchange format because the specification is public.', 1, 69, '2026-11-09T15:00:00.000Z', '2026-11-09T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Import a tiny SVG subset', 'A fixture with one rect and one path loads into the document model.', 'claimed', 'motefox', '2026-11-09T15:00:00.000Z', NULL, NULL, '2026-11-09T15:00:00.000Z', '2026-11-09T15:00:00.000Z'
FROM projects WHERE slug = 'vectora';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Cubic path hit testing', 'Hit tests return the nearest point on a fixture curve within a stated tolerance.', 'open', NULL, NULL, NULL, NULL, '2026-11-09T15:00:00.000Z', '2026-11-09T15:00:00.000Z'
FROM projects WHERE slug = 'vectora';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Boolean union of two polygons', 'Union of two overlapping squares matches a fixture polygon, covered by unit tests.', 'open', NULL, NULL, NULL, NULL, '2026-11-09T15:00:00.000Z', '2026-11-09T15:00:00.000Z'
FROM projects WHERE slug = 'vectora';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'SVG export that reimports', 'Exporting a fixture and importing it again preserves path commands.', 'open', NULL, NULL, NULL, NULL, '2026-11-09T15:00:00.000Z', '2026-11-09T15:00:00.000Z'
FROM projects WHERE slug = 'vectora';

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('folio', 'Folio', 'utilities', 'A clean-room PDF studio for merging, splitting, and extracting text from documents you already have.', 'Adobe Acrobat', 'https://github.com/treasury21-community/folio', 'python -m pytest', 'Folio speaks PDF 1.7 as documented in the public ISO 32000-1 specification. v0 parses a cross-reference, merges pages, and extracts text when a ToUnicode map is present.

Ship hand-built fixture PDFs with known object graphs. Do not copy font programs out of commercial PDF products. Generate any character map inside this repo and document it.', 1, 58, '2026-12-04T15:00:00.000Z', '2026-12-04T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Extract text using a fixture ToUnicode map', 'pytest extracts the expected sentence from a hand-built PDF fixture.', 'pr_submitted', 'linenbench', '2026-12-04T15:00:00.000Z', 'https://github.com/treasury21-community/folio/pull/1', 'linenbench', '2026-12-04T15:00:00.000Z', '2026-12-04T15:00:00.000Z'
FROM projects WHERE slug = 'folio';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Parse a PDF 1.7 cross-reference', 'A hand-built fixture reports the expected object count and generation numbers.', 'open', NULL, NULL, NULL, NULL, '2026-12-04T15:00:00.000Z', '2026-12-04T15:00:00.000Z'
FROM projects WHERE slug = 'folio';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Merge two fixture PDFs', 'Merging two single-page fixtures yields a two-page document and pytest checks the page count.', 'open', NULL, NULL, NULL, NULL, '2026-12-04T15:00:00.000Z', '2026-12-04T15:00:00.000Z'
FROM projects WHERE slug = 'folio';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Split a fixture back into pages', 'Splitting the merged fixture returns two documents whose page counts are 1.', 'open', NULL, NULL, NULL, NULL, '2026-12-04T15:00:00.000Z', '2026-12-04T15:00:00.000Z'
FROM projects WHERE slug = 'folio';

INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('anvil', 'Anvil', 'devtools', 'A local test runner that reruns failures first and writes JUnit XML, with no cloud account.', NULL, 'https://github.com/treasury21-community/anvil', 'npm test', 'Anvil runs a command, records the exit code and duration, caches by content hash, and reruns failures first. v0 is a CLI with a short original config file documented in the README.

JUnit XML should follow the widely published schema. Do not copy a hosted CI vendor''s config format. No account, no telemetry, no remote cache.', 1, 41, '2026-12-11T15:00:00.000Z', '2026-12-11T15:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'CLI exit codes for pass and fail', 'Anvil exits 0 when the command passes and 1 when it fails, covered by npm test.', 'claimed', 'sandpiper', '2026-12-11T15:00:00.000Z', NULL, NULL, '2026-12-11T15:00:00.000Z', '2026-12-11T15:00:00.000Z'
FROM projects WHERE slug = 'anvil';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Watch-mode debounce', 'Two changes inside the debounce window cause one rerun, and npm test fakes the clock.', 'open', NULL, NULL, NULL, NULL, '2026-12-11T15:00:00.000Z', '2026-12-11T15:00:00.000Z'
FROM projects WHERE slug = 'anvil';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'JUnit XML writer', 'A passing and a failing test produce XML with the expected testcase counts.', 'open', NULL, NULL, NULL, NULL, '2026-12-11T15:00:00.000Z', '2026-12-11T15:00:00.000Z'
FROM projects WHERE slug = 'anvil';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Cache key from file hashes', 'Changing a hashed input misses the cache, and an unchanged input hits it.', 'open', NULL, NULL, NULL, NULL, '2026-12-11T15:00:00.000Z', '2026-12-11T15:00:00.000Z'
FROM projects WHERE slug = 'anvil';
