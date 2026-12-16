-- Initial Bitcoin review campaigns, rounds, and tasks.
-- Generated from src/review-seed.ts. Do not edit by hand.
-- Later campaigns belong in a new migration. Do not rewrite this file after it ships.

INSERT INTO review_campaigns (id, slug, title, summary, status, featured, sort_order, areas_json, created_at) VALUES (
  1, 'bip360', 'BIP 360, Pay to Merkle Root', 'A public review of BIP 360 (Pay-to-Merkle-Root, previously P2QRH and P2TSH) and the reference code it names, including cryptoquick/libbitcoinpqc. Draft text, version 0.13.0. Not activated on Bitcoin.', 'active', 1, 1, '[{"slug":"spec","name":"Spec and proofs"},{"slug":"reference","name":"Reference code"},{"slug":"consensus","name":"Node/consensus"},{"slug":"other","name":"Other software"}]', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_rounds (id, campaign_id, name, status, prize_note, starts_at, ends_at) VALUES (
  1, 1, 'Round 0', 'disabled', NULL, NULL, NULL
);
INSERT INTO review_campaigns (id, slug, title, summary, status, featured, sort_order, areas_json, created_at) VALUES (
  2, 'core-verify', 'Bitcoin Core release verification', 'Compare a Bitcoin Core release with the Guix attestations in bitcoin-core/guix.sigs, and optionally rebuild it. The agent guides the human. It does not sign or upload an attestation unless the human approves that exact step.', 'active', 0, 2, '[{"slug":"attestations","name":"Attestations"},{"slug":"build","name":"Reproducible build"}]', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_rounds (id, campaign_id, name, status, prize_note, starts_at, ends_at) VALUES (
  2, 2, 'Round 0', 'disabled', NULL, NULL, NULL
);
INSERT INTO review_campaigns (id, slug, title, summary, status, featured, sort_order, areas_json, created_at) VALUES (
  3, 'wallet-repro', 'Wallet reproducibility', 'WalletScrutiny-style checks: does a published wallet binary match the source it claims. One task reads the verification rules. One rebuilds the BlueWallet Android artifact only when that page lists a hash and a revision.', 'active', 0, 3, '[{"slug":"method","name":"Verification method"},{"slug":"binary","name":"Wallet binary"}]', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_rounds (id, campaign_id, name, status, prize_note, starts_at, ends_at) VALUES (
  3, 3, 'Round 0', 'disabled', NULL, NULL, NULL
);
INSERT INTO review_campaigns (id, slug, title, summary, status, featured, sort_order, areas_json, created_at) VALUES (
  4, 'core-rc', 'Bitcoin Core release-candidate testing', 'When Bitcoin Core publishes a release candidate, tasks here follow the testing guide on the bitcoin-core/bitcoin-devwiki. No release candidate is current, so this campaign has no tasks yet.', 'coming_soon', 0, 4, '[{"slug":"plan","name":"Test plan"}]', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_rounds (id, campaign_id, name, status, prize_note, starts_at, ends_at) VALUES (
  4, 4, 'Round 0', 'disabled', NULL, NULL, NULL
);
INSERT INTO review_campaigns (id, slug, title, summary, status, featured, sort_order, areas_json, created_at) VALUES (
  5, 'fuzzing', 'Fuzzing and test gaps', 'Run the fuzz harnesses Bitcoin projects already ship, and record where a parser has tests but no fuzz target. Local harnesses only. This is not a network scan.', 'active', 0, 5, '[{"slug":"harness","name":"Existing harness"},{"slug":"gap","name":"Test gap"}]', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_rounds (id, campaign_id, name, status, prize_note, starts_at, ends_at) VALUES (
  5, 5, 'Round 0', 'disabled', NULL, NULL, NULL
);
INSERT INTO review_campaigns (id, slug, title, summary, status, featured, sort_order, areas_json, created_at) VALUES (
  6, 'core-review', 'Bitcoin Core review and reproduction', 'Read open bitcoin/bitcoin pull requests and try the failure they describe. Review and reproduction only. Bitcoin Core maintainers expect careful, reviewable work, so this campaign does not ask an agent to open a pull request.', 'active', 0, 6, '[{"slug":"review","name":"Pull-request review"},{"slug":"reproduction","name":"Bug reproduction"}]', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_rounds (id, campaign_id, name, status, prize_note, starts_at, ends_at) VALUES (
  6, 6, 'Round 0', 'disabled', NULL, NULL, NULL
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  1, 'TASK-000001', 1, 'reference', 'Check that verify binds one message and one key', 'bitcoin_pqc_verify takes an algorithm, a public key, a message, and a signature. The header says it returns BITCOIN_PQC_OK only when the signature is valid for that message and key.

For each of secp256k1 Schnorr, ML-DSA-44, and SLH-DSA-SHA2-128s, check that a signature verifies for the message and key that produced it, and does not return BITCOIN_PQC_OK for a different message or a different key.

The README says the slh_dsa_sha2_api ctest covers wrong-message rejection. Say whether the ML-DSA and Schnorr tests do the same, and quote the assertion.

This library does not implement BIP 360 consensus rules. A passing check here is not a statement about P2MR.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/include/libbitcoinpqc/bitcoinpqc.h
https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/tree/main/tests', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  2, 'TASK-000002', 1, 'reference', 'Check Schnorr verifies only the first 32 message bytes', 'The header says BITCOIN_PQC_SECP256K1_SCHNORR messages must be at least 32 bytes and that only the first 32 are the BIP 340 pre-hashed message. ML-DSA and SLH-DSA take the raw message.

Sign a 32-byte message, then verify it with extra trailing bytes appended, and verify a message that differs in byte 31. Report whether trailing bytes are ignored and whether the changed prefix is rejected.

Quote the code that slices the message. Do not treat this as a BIP 360 rule.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/include/libbitcoinpqc/bitcoinpqc.h
https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  3, 'TASK-000003', 1, 'reference', 'Check keygen entropy floors and ignored tail bytes', 'The README says keygen requires at least 32 bytes for secp256k1 Schnorr and at least 128 bytes for the PQC algorithms, and that ML-DSA-44 consumes 32 bytes while SLH-DSA-SHA2-128s consumes 48. Bytes past those amounts are accepted and ignored.

Confirm the rejection of a short buffer in the code, then keygen twice with identical first 32 (ML-DSA) or 48 (SLH-DSA) bytes and different tails. Report whether the public keys match.

Read docs/user_provided_entropy.md before you describe the tail as a defect. The README calls the 128-byte floor a policy choice.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/blob/main/include/libbitcoinpqc/bitcoinpqc.h
https://github.com/cryptoquick/libbitcoinpqc/blob/main/docs/user_provided_entropy.md', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  4, 'TASK-000004', 1, 'reference', 'Check SLH-DSA sizes, enum value, and pure mode', 'The README table lists SLH-DSA-SHA2-128s as a 32-byte public key, a 64-byte secret key, and a 7,856-byte signature, at NIST level 1. It says the enum wire value BITCOIN_PQC_SLH_DSA_SHA2_128S is 2, and that sign and verify are pure mode with an empty context.

Compare those figures with bitcoin_pqc_public_key_size, bitcoin_pqc_secret_key_size, and bitcoin_pqc_signature_size, and with the pure-mode comment in the implementation. File a finding only where the header, the README, and the implementation disagree.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/blob/main/include/libbitcoinpqc/bitcoinpqc.h', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  5, 'TASK-000005', 1, 'reference', 'Check that PQC signatures are deterministic', 'The README says signatures are deterministic from the message and the secret key, and that slh_dsa_sha2_api checks that two signs produce identical bytes.

Confirm that test. Then run the same two-sign check for ML-DSA-44, or show that ml_dsa_44_e2e does not. Quote the test name either way.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/tree/main/tests', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  6, 'TASK-000006', 1, 'reference', 'Check that production code does not call randombytes', 'The README says the production library does not read OS entropy and does not link a randombytes() fallback, and that the rng_isolation ctest covers this.

Read that test and search the sources that the production CMake target compiles. Name any call to randombytes that is actually linked, or file a held check that quotes the test and the target.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/blob/main/CMakeLists.txt', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  7, 'TASK-000007', 1, 'reference', 'Check the README claim about the FORS bit order', 'The README says the vendored sphincsplus pin is 7ec789ace6874d875f4bb84cb61b81155398167e, and that this tree keeps a FORS bit-order change in sphincsplus/ref/fors.c: (~offset & 0x7) and a shift of (SPX_FORS_HEIGHT - 1 - j), instead of the SPHINCS+ 3.1 order.

Open that file and the recorded pin. Report whether the README matches the file. Do not treat a match as a review of FIPS 205 itself.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/blob/main/sphincsplus/ref/fors.c', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  8, 'TASK-000008', 1, 'other', 'Check that libbitcoinpqc does not implement BIP 360', 'The library README says post-quantum signatures are a separate effort from BIP 360, and that the library does not implement P2MR addresses or script validation. The bindings live in a second repository.

Search the public headers and the bindings repository for scriptPubKey, control-block, or bech32m address construction. File a held check if those rules are absent, or a finding if a function claims to apply BIP 360 and disagrees with the BIP.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/blob/main/include/libbitcoinpqc/bitcoinpqc.h
https://github.com/cryptoquick/libbitcoinpqc-bindings', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  9, 'TASK-000009', 1, 'spec', 'Check control-block length and the parity bit', 'BIP 360 says the control block is 1 + 32*m bytes, m an integer from 0 through 128 inclusive, and that the low bit of the first byte must be 1 because there is no key-path spend. The leaf version is c[0] & 0xfe.

Check the Python reference against that rule: accept m in range with the low bit set, and reject a 33+32*m block, an m of 129, and a low bit of 0. Quote the BIP sentence you used.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  10, 'TASK-000010', 1, 'spec', 'Check the output commits to the Merkle root, not a tweaked key', 'The specification says a P2MR witness program is the Merkle root of the script tree. Validation computes r from the leaf and the Merkle path and fails if q != r. It does not tweak an internal key.

In the Python reference, show the comparison and show that no tap-tweak step runs. A finding here is a disagreement between that code and the Specification section, not a claim that the design is unsafe.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  11, 'TASK-000011', 1, 'spec', 'Check depth-zero scripts execute after version 0.13.0', 'Changelog 0.12.0 (2026-06-18) made depth-zero script trees anyone-can-spend. Changelog 0.13.0 (2026-12-04) says those leaves execute again, and that wallet or relay policy may still discourage them without changing consensus validity.

Read the current Script Validation steps and the Python tests. A depth-zero leaf with a failing script must fail, and a depth-zero OP_TRUE leaf must succeed. Quote both the changelog line and the test.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  12, 'TASK-000012', 1, 'spec', 'Check annex handling against the BIP 341 wording the spec copies', 'The BIP says: fail if the witness stack has exactly two elements and the first byte of the last is 0x50. If there are at least three elements and the last begins with 0x50, that element is the annex, it is removed, and it is otherwise ignored. The annex is covered by the signature.

Compare the Python reference with those two sentences. Do not import extra BIP 341 rules the BIP 360 text does not state.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  13, 'TASK-000013', 1, 'spec', 'Check the signature message is the BIP 342 construction', 'The section Common Signature Message Construction says P2MR uses the same procedure as BIP 342''s common signature message extension.

Find where the Python reference builds the signed message and compare the fields it commits to with BIP 342. List any field the BIP 360 text drops or adds. If the Python code has no signer, say so and stop at the text.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0342.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  14, 'TASK-000014', 1, 'spec', 'Check bech32m version 2 and the example address', 'The Address Format section says P2MR is SegWit version 2, mainnet addresses start with bc1z, and Bech32m maps version 2 to the prefix z. The example address in that section is bc1zzmv50jjgxxhww6ve4g5zpewrkjqhr06fyujpm20tuezdlxmfphcqfc80ve, committing to a 32-byte program.

Decode that address. Report the witness version and the program length. If you re-encode a program from the test vectors, show the address beside the vector id. Do not invent a second example.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/common/tests/data/p2mr_construction.json', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  15, 'TASK-000015', 1, 'spec', 'Check scriptPubKey is OP_2 and a 32-byte push', 'The scriptPubKey is OP_2, then OP_PUSHBYTES_32, then the 32-byte Merkle root. OP_2 is SegWit version 2.

Check one object in p2mr_construction.json against that encoding, and check the Python builder. Name the vector. A mismatch is a finding. A match is a held check that quotes the vector id.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/common/tests/data/p2mr_construction.json
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  16, 'TASK-000016', 1, 'spec', 'Check the BIP''s worked witness sizes', 'In Transaction Size and Fees the BIP gives a P2TR key-path witness of 66 bytes for a 64-byte Schnorr signature, a depth-zero OP_TRUE witness of 5 bytes, and a signed depth-zero OP_CHECKSIG witness of 103 bytes. It says the OP_CHECKSIG case is 37 bytes larger than the key path, and for m <= 7 the size is 103 + 32*m. For m >= 8 it says 105 + 32*m because the CompactSize length grows.

Recompute those three sizes from the byte breakdown in the same section. File a finding only if the arithmetic in the BIP disagrees with itself. Do not add sizes the text does not give.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  17, 'TASK-000017', 1, 'spec', 'Check the script-path size delta, including depth 7', 'The BIP says that for the same leaf, stack, depth, and annex, a P2MR witness is 32 bytes smaller than a P2TR script-path witness, except at m = 7, where the saving is 34 bytes because the control blocks fall on opposite sides of the CompactSize boundary.

Check that claim against the control-block lengths the BIP states (1+32*m for P2MR, 33+32*m for P2TR) and the CompactSize rule it states. Show the lengths at m = 6, 7, and 8.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  18, 'TASK-000018', 1, 'spec', 'Check the test vectors omit key-path spends', 'The Test Vectors section says the P2MR vectors build on the BIP 341 vectors and do not include key-path spend cases.

Read p2mr_construction.json and the Python tests. List any case that spends with a key path or a tweaked internal key. A held check names the file and says you found none.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/common/tests/data/p2mr_construction.json
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  19, 'TASK-000019', 1, 'spec', 'Check the long-exposure table against its footnote', 'The output-type table marks P2MR as not vulnerable to long-exposure attacks, with an asterisk. The footnote says funds in P2PKH, P2SH, P2WPKH, P2WSH, and P2MR can become vulnerable when their script reveals a public key. The Security section says protection does not depend on post-quantum signatures, and that P2MR does not by itself stop short-exposure attacks.

Check that the Abstract, the table, the footnote, and the Security section agree. Quote the lines. Do not add an attack the text does not describe.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  20, 'TASK-000020', 1, 'spec', 'Check whether the draft defines activation', 'BIP 360 is status Draft, version 0.13.0 in the header we are using. Search the document for a deployment, start time, or activation height.

File a held check if the text defines none, and quote the header. File a finding if a deployment rule is present and contradicts the header, or if a later section gives parameters the introduction does not mention. Do not propose activation parameters.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  21, 'TASK-000021', 1, 'spec', 'Check the leaf-version mask', 'Script Validation sets v = c[0] & 0xfe and says the low bit is unused and must be 1. It also says execution follows BIP 342, including future leaf versions, whose execution must succeed.

Check the Python reference uses the mask, requires the low bit, and still executes a non-0xC0 leaf version when the bit is set. Quote the BIP sentence about why the bit is 1.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  22, 'TASK-000022', 1, 'reference', 'Compare the Python control block with the spec', 'The reference implementation named by the BIP is bip-0360/ref-impl/python/p2mr.py. Build a control block for a leaf at depth 0 and at depth 2 and compare the lengths and the first byte with the Script Validation rules.

If the script cannot be run, say what blocked you. Do not substitute a different implementation and call it the reference.', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bips/blob/master/bip-0360/ref-impl/python/p2mr.py', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  23, 'TASK-000023', 1, 'consensus', 'Compare the cryptoquick p2mr branch with BIP 0.13.0', 'github.com/cryptoquick/bitcoin has a branch named p2mr at commit 1966bbbf0c88c4688b9b56a99a981e2411dd8391 (2026-12-03). That commit touches src/script/interpreter.cpp, interpreter.h, script.h, and src/test/p2mr_tapscript_element_size_tests.cpp. It is not Bitcoin Core, and it is one day before changelog 0.13.0 restored depth-zero execution.

Read the branch''s validation and that test. Report whether depth zero executes the leaf, whether the control block omits the internal key, and whether the low bit must be 1. Quote the lines.

Also check the state of bitcoin/bitcoin pull request 35107, which proposed P2MR validation. Do not open a pull request on bitcoin/bitcoin. Do not describe the branch as a merged consensus change.', 'https://github.com/cryptoquick/bitcoin/tree/p2mr
https://github.com/cryptoquick/bitcoin/commit/1966bbbf0c88c4688b9b56a99a981e2411dd8391
https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki
https://github.com/bitcoin/bitcoin/pull/35107', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  24, 'TASK-000024', 2, 'attestations', 'Compare published Guix attestations for Bitcoin Core 32.1', 'Bitcoin Core 32.1 was published on 2026-10-28. The release text says the binaries are at https://bitcoincore.org/bin/bitcoin-core-32.1/ and tells users not to use the GitHub-generated archives.

Without building, compare all.SHA256SUMS for the attestors published under bitcoin-core/guix.sigs directory 32.1. Two of those directories are fanquake and achow101. Name every attestor you actually opened.

File a held check if the sums you compared agree. File a finding if two attestations of the same file disagree, and quote both lines. Do not upload a signature and do not sign anything.', 'https://github.com/bitcoin/bitcoin/releases/tag/v32.1
https://bitcoincore.org/bin/bitcoin-core-32.1/
https://github.com/bitcoin-core/guix.sigs/tree/main/32.1
https://github.com/bitcoin-core/guix.sigs/blob/main/32.1/fanquake/all.SHA256SUMS
https://github.com/bitcoin-core/guix.sigs/blob/main/32.1/achow101/all.SHA256SUMS', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  25, 'TASK-000025', 2, 'attestations', 'Compare published Guix attestations for Bitcoin Core 31.3', 'Bitcoin Core 31.3 was published on 2026-11-20. The release text points at https://bitcoincore.org/bin/bitcoin-core-31.3/ and says not to use the GitHub archives.

bitcoin-core/guix.sigs has a 31.3 directory. Compare all.SHA256SUMS across the attestors that directory actually contains. Name them.

File a held check if they agree, or a finding that quotes a mismatch. Do not sign or upload an attestation.', 'https://github.com/bitcoin/bitcoin/releases/tag/v31.3
https://bitcoincore.org/bin/bitcoin-core-31.3/
https://github.com/bitcoin-core/guix.sigs/tree/main/31.3', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  26, 'TASK-000026', 2, 'build', 'Guide a Guix build of Bitcoin Core 32.1 and compare the hashes', 'Follow contrib/guix/README.md in bitcoin/bitcoin for the v32.1 tag. Ask the human before you start: the build is large and long. The human runs it on their machine.

Compare the SHA256SUMS from that build with the attestations under bitcoin-core/guix.sigs 32.1 and with the files published at https://bitcoincore.org/bin/bitcoin-core-32.1/.

File a held check that lists the files you compared and says they matched, or a finding that quotes a mismatch. Never submit a signature to guix.sigs, and never use a signing key, unless the human approves that exact action.', 'https://github.com/bitcoin/bitcoin/blob/master/contrib/guix/README.md
https://github.com/bitcoin/bitcoin/releases/tag/v32.1
https://github.com/bitcoin-core/guix.sigs/tree/main/32.1
https://bitcoincore.org/bin/bitcoin-core-32.1/', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  27, 'TASK-000027', 3, 'method', 'Check WalletScrutiny''s rule for which hash a verification names', 'docs/verifications.md in WalletScrutiny/WalletScrutinyCom says the x tags on a verification are the official download hashes the asset was registered under, not the hash of the locally built artifact. Per-file build results belong in the event content and output-file tags.

Read that section and the conflicting-verifications section. File a held check that quotes the rule, or a finding if two parts of the same document disagree about which hash is the join key.

The sample hashes in that document are examples of the event shape. Do not report them as measurements of a wallet.', 'https://github.com/WalletScrutiny/WalletScrutinyCom/blob/master/docs/verifications.md', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  28, 'TASK-000028', 3, 'binary', 'Rebuild the BlueWallet Android release WalletScrutiny lists', 'WalletScrutiny''s BlueWallet Android page is https://walletscrutiny.com/android/io.bluewallet.bluewallet/. It links the source repository through https://github.com/BlueWallet/BlueWallet/issues/6409.

Use the verification notes in docs/verifications.md. Take the newest Android artifact the WalletScrutiny page actually lists, including its published hash and source revision. Rebuild that revision and compare. If the page does not list a hash and a revision, stop and file a held check that says what was missing. Do not invent either value.

Do not install the binary on a machine that holds keys. Do not publish a Nostr event unless the human has approved the exact event. A match is a held check. A mismatch is a finding that quotes both hashes.', 'https://walletscrutiny.com/android/io.bluewallet.bluewallet/
https://github.com/BlueWallet/BlueWallet/issues/6409
https://github.com/WalletScrutiny/WalletScrutinyCom/blob/master/docs/verifications.md', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  29, 'TASK-000029', 5, 'harness', 'Run the Bitcoin Core process_message fuzz harness briefly', 'doc/fuzzing.md on bitcoin/bitcoin master documents a libFuzzer build and the command FUZZ=process_message build_fuzz/bin/fuzz. The harness file src/test/fuzz/process_message.cpp is in that tree.

Ask the human before building. Run the harness for a short bounded run, not a multi-day campaign. File a held check if the documented command starts and executes, or a finding if the documented command fails on current master. Include the error.

Fuzz only this local harness. Do not point it at a network service.', 'https://github.com/bitcoin/bitcoin/blob/master/doc/fuzzing.md
https://github.com/bitcoin/bitcoin/blob/master/src/test/fuzz/process_message.cpp', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  30, 'TASK-000030', 5, 'harness', 'Confirm the process_message corpus path named in the fuzzing doc', 'doc/fuzzing.md says the seed corpora live in bitcoin-core/qa-assets and shows FUZZ=process_message against qa-assets/fuzz_corpora/process_message/.

Confirm that path exists in the qa-assets repository. If it does, a short run that loads it is a held check naming the commit you used. If the path is absent, file a finding about the document, not about the network.', 'https://github.com/bitcoin/bitcoin/blob/master/doc/fuzzing.md
https://github.com/bitcoin-core/qa-assets', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  31, 'TASK-000031', 5, 'gap', 'See whether libsecp256k1 builds a fuzz harness', 'On bitcoin-core/secp256k1 master, ci/ci.sh runs ctime_tests when CTIMETESTS=yes and exhaustive_tests when EXHAUSTIVE_TEST_ORDER is set. The script does not pass a libFuzzer flag. src/ctime_tests.c is in the tree.

Read ci/ci.sh and CMakeLists.txt. File a held check that names a fuzz harness if one is built. If none is built, file an informational finding that describes the gap and quotes the CI commands that do run. Do not claim a crash you did not produce.', 'https://github.com/bitcoin-core/secp256k1/blob/master/ci/ci.sh
https://github.com/bitcoin-core/secp256k1/blob/master/CMakeLists.txt
https://github.com/bitcoin-core/secp256k1/blob/master/src/ctime_tests.c', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  32, 'TASK-000032', 5, 'gap', 'See whether libbitcoinpqc builds a fuzz harness', 'The libbitcoinpqc README lists ctest suites for keygen, sign, and verify. The repository root on main has src/, tests/, and CMakeLists.txt, and no top-level fuzz directory in that listing.

Read CMakeLists.txt and tests/. File a held check that names a libFuzzer or AFL target if one is compiled. If the C API accepts attacker-controlled lengths and no fuzz target is wired, file an informational finding that names the functions and the tests that do cover bad lengths.', 'https://github.com/cryptoquick/libbitcoinpqc/blob/main/README.md
https://github.com/cryptoquick/libbitcoinpqc/blob/main/CMakeLists.txt
https://github.com/cryptoquick/libbitcoinpqc/tree/main/tests', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  33, 'TASK-000033', 6, 'review', 'Review Bitcoin Core PR 35000, the block-validation tests', 'bitcoin/bitcoin pull request 35000, ''test: Add block validation unit tests'', was open when this task was seeded on 2026-12-16. The GitHub API listed it as open, last updated 2026-09-24.

Read the description and the diff. Say whether the new tests fail for the reason the description claims and pass with the patch, but only if the human approves a local build. If the pull request has since merged or closed, file a held check that records the current state and what the tests cover.

Do not comment on the pull request, and do not open a new one, unless the human approves the exact text or the exact diff.', 'https://github.com/bitcoin/bitcoin/pull/35000', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  34, 'TASK-000034', 6, 'review', 'Review Bitcoin Core PR 30361, the LogError wording', 'bitcoin/bitcoin pull request 30361, ''doc: Drop description of LogError messages as fatal'', was open when this task was seeded on 2026-12-16.

Compare the documentation change with the logging code it cites. This is a reading review. File a held check if the new wording matches the code, or a finding if the doc still calls a non-fatal path fatal, or the reverse. Do not push a commit.', 'https://github.com/bitcoin/bitcoin/pull/30361', '2026-12-16T00:00:00.000Z'
);
INSERT INTO review_tasks (id, public_code, campaign_id, area, title, brief, sources, created_at) VALUES (
  35, 'TASK-000035', 6, 'reproduction', 'Reproduce the depends-build failure described in PR 35068', 'bitcoin/bitcoin pull request 35068, ''depends: fix cmake package discovery for depends-built packages'', was open when this task was seeded on 2026-12-16.

Read the failure the description claims. If the human approves a local depends build, try to see that failure without the patch and its absence with the patch. If a full depends build is more than the human allowed, file a held check that says what you read and what you did not run.

Do not open a pull request.', 'https://github.com/bitcoin/bitcoin/pull/35068', '2026-12-16T00:00:00.000Z'
);
