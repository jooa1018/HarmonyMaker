# HarmonyMaker v0 implementation handoff

> 이 문서의 `KEEP_WAG_V1_0_1`과 v1.0.1 hash는 역사 기록이며, 현재 권위는 WAG 1.1.0이다(설계: `docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md`). 아래 본문은 역사 증거로 수정하지 않는다.

## Accepted implementation boundary

HarmonyMaker v0 implementation Segments A–D are complete in-repository at Segment D code checkpoint `713a5d02f1091df9d273ef16f4fb5eb7108561fc`, with test-only CI-stabilization checkpoint `6834f1f2df7733785bd99724be5697244dd7d4b9`, descended exactly from the accepted Segment C handoff-inclusive base `bfadfad1d4bc04e11d348c1270976802a1dc4acc` on `codex/harmonymaker-v0-segment-d`.

The Segment D P1/P2 verification closure starts additively from remote HEAD `caf5953e0c8fde9511aee020f6d4a4fd04e57a6c` and has code checkpoint `9132731c960793e24bb83544a685949733f19cdd`.

The final handoff-inclusive remote HEAD is the additive documentation commit containing this handoff and is reported after its remote CI/Vercel checks pass. This document does not self-assert its containing commit SHA.

## Segment A — authority and substrate decisions

- `KEEP_WAG_V1_0_1` remains the accepted musical decision.
- Frozen WAG ZIP, contract, configuration, preset, and diagnostic authority remain byte/semantic-identical.
- Governance/substrate identities, timestamps, nonces, row/object IDs, tokens, and encryption bytes are excluded from musical semantic projections and tie-breaks.
- Production persistence is PostgreSQL plus a private S3-compatible object store and fails closed without configuration.

## Segment B — deterministic WAG execution

- The accepted production selector, lifecycle, Solver, marginal/pair assembly, Validator, rendering authority, and deterministic candidate ordering remain unchanged.
- The full repository suite preserves the 101-complete-execution determinism gate.
- No v1.0.2 experiment or new musical strategy is merged.

## Segment C — Product Core

- Accepted MusicXML/MXL import and structured Quick Review materialize schema-v9 Source authority.
- Product Core connects deterministic generation, operational H1/H2 roles, score/practice playback, locks/regeneration, edited snapshots, MusicXML export, local project lifecycle, transfer, and PracticeShare/ShareStore.
- Anonymous session, same-origin CSRF, quotas/idempotency, AES-GCM at-rest storage, PostgreSQL/S3 boundaries, cleanup, and truthful retention remain authoritative.

## Segment D — provider-neutral Step 10 OMR Core

- Safe MusicXML/MXL bypass and PDF/JPEG/PNG classification; deterministic PDF.js raster and Sharp decode; quality report and retake/warn/pass UX.
- Durable provider-neutral application service and Vendor adapter; exact quota/global-credit/idempotency/ownership/CSRF controls; needs-input, status, cancel, expiry, delete, cleanup, and retention truth.
- Deterministic fixture/reference lifecycle that is explicitly prohibited in production and makes no recognition-accuracy claim.
- Vendor MusicXML digest verification and normalization through the accepted importer; semantic readiness gate.
- Fixed-point evidence frames/transforms, canonical digest, explicit mapping, fallback, archive, remap, and browser overlay.
- Deterministic review alternatives/repairs, every v0 typed patch including structural barline split/merge, Source revisions/remaps/history, Quick Review, workspace, and unchanged Product Core handoff.
- Versioned evaluation ground truth, corpus manifest, metric report, Dev/sealed leakage/category validation, threshold-freeze boundary, and sealed-report codec.
- Per-item review authority, immutable import-target mapping, row-locked/fenced durable recovery and reconciliation, truthful independent deletion retry, pre-allocation raster bounds and original-scale quality parity, cross-measure tie validation, capability-snapshot consent, and structural barline Source remapping.

## Final verified implementation evidence

- Local: typecheck, lint, 59 files/558 tests, build, diff check, frozen audit, secret scan, and zero-vulnerability audit pass.
- Determinism: existing Segment B 101-run and new OMR 101-run pass.
- Browser: reference OMR through complete workspace/generation, deletion truth, two-page live PDF.js raster, and phone layout pass.
- Code-checkpoint remote: GitHub Actions run `32000608829`/job `95300072553` success; Vercel deployment `5939923221` and Preview Comments success.
- CI-stabilized verification checkpoint: GitHub Actions run `32001540954`/job `95302682451` success; Vercel deployment `5940071810`/status `16901345450` and Preview Comments success. The checkpoint changes only two nondeterministic test fixtures and no production behavior.
- P1/P2 verification-closure checkpoint `9132731c960793e24bb83544a685949733f19cdd`: local direct typecheck/lint, 61 files/573 tests, production build, diff check, 9-file/51-test focused campaign, Segment B 101-run, OMR 101-run, item-scoped browser review, IndexedDB workspace reload, and complete Product Core generation pass.
- Closure remote: GitHub Actions run `32008741642`/quality job `95323564571` success with exact `npm ci` and all five workflow gates; Vercel deployment `5941245985`/status `16904469707` success; preview `https://harmony-maker-p0s3or6d0-ecctom1.vercel.app`.

The six frozen files, their semantic digests, the 99-code registry, selector, lifecycle, Solver, marginal/pair assembly, Validator, and `src/product` have zero diff from closure base `caf5953e0c8fde9511aee020f6d4a4fd04e57a6c`.

## Campaign boundary

Campaign status is `HARMONYMAKER_V0_COMPLETE_WITH_EXTERNAL_VERIFICATION_REMAINING`, not `HARMONYMAKER_V0_COMPLETE`, because no paid/real provider was authorized and no rights-safe real Dev/sealed recognition corpus, live PostgreSQL/S3 deployment, or physical iPhone/Kakao device was supplied.

This handoff does not begin Step 11, select a provider, perform OCR/ML research, redesign Product Core, alter frozen musical semantics, or perform the separate final Ultra audit. The next operation is the independently authorized Ultra audit of the exact final handoff-inclusive remote HEAD reported with Segment D completion.

## Final Segment D correctness closure

An additive final closure starts from accepted remote HEAD `871b79ce7aa2efa90591e0998ed2bc194c08b2bb` and produces code checkpoint `85c6e2a78cb7e87010169b1062895870baf5ae0c`.

This checkpoint makes create-response recovery semantic/byte stable, distinguishes definitive rejection from uncertain provider outcome, and restores idempotent uncertain creates while fencing non-idempotent uncertainty behind reconciliation. Operation request digests and dedicated result, page, and cleanup leases fence concurrent completion/delete/worker races. Status reads are side-effect free. Mapping artifacts bind the exact result and provider bundle; selected MusicXML part/staff/voice identities bridge to Source only after melody selection; frame pages/digests bind the uploaded canonical page. Server preflight is the authoritative quality gate. Correction history records original and resolved targets and verifies remaps, projections, order, and revisions after reload. The remaining result-overlay, unsupported-diagnostic acknowledgment, and IndexedDB failure-count semantics are connected.

Verification for that exact checkpoint passed locally through direct installed tools: 61 Vitest files/582 tests, typecheck, ESLint with zero warnings/errors, Next.js production build, audit with zero vulnerabilities, diff check, Segment B 101-run, OMR 101-run, focused response-loss/uncertainty/concurrency/evidence/quality/history campaigns, persisted browser OMR-to-generation, and the frozen-authority audit. This Windows host could not spawn lifecycle children from exact `npm ci`/npm scripts (`EPERM`); `npm ci --ignore-scripts` installed the exact 447-package lock graph, and exact unmodified npm gates passed remotely.

Remote code-checkpoint evidence is GitHub Actions run `32017117803`/quality job `95348852985` success and Vercel deployment `5942664716`/status `16908237205` success. Preview: `https://harmony-maker-e6rpor2yt-ecctom1.vercel.app`.

The final handoff-inclusive remote HEAD is the additive commit containing this update and is reported only after its own CI and Vercel checks reach terminal success. Campaign status remains `HARMONYMAKER_V0_COMPLETE_WITH_EXTERNAL_VERIFICATION_REMAINING`; reference-adapter results are not accuracy evidence, and no real-provider, rights-safe corpus, live PostgreSQL/S3, or physical-device result is claimed. Step 11 and the separate Ultra audit were not begun.

## Final persisted-integrity closure

The additive closure from accepted remote HEAD `c10ee4b43a5a25a64c3d5eae9804d2c5ef2e3f99` has code checkpoint `8e17373b9815e17dc5c659ab535db0b46e25c71d`.

Persisted Source/project integrity now requires a zero-error OMR correction-history replay in the shared asynchronous Source validator while preserving the synchronous shape check. Because HarmonyProject transfer and IndexedDB/local-store reload both use `importHarmonyProject()`, tampered before-projection, correction ID, resolved revision target, correction order, or review-target/remap linkage fails every persisted load. A valid sequential mixed chord/voice/measure history survives export/import and reload.

Prepared OMR pages separately retain raw upload SHA-256 and the server-preflight canonical decoded-page digest. Create/upload binding uses the former; client duplicate detection uses the latter. Two raw-distinct, canonically identical JPEG fixtures require duplicate acknowledgment and then complete upload successfully in both the durable service and browser flow.

Local direct verification passed TypeScript, ESLint, 61 Vitest files/584 tests, the Next.js build, diff check, both 101-run determinism campaigns, focused history/duplicate/project reload campaigns, persisted browser OMR-to-generation, and the frozen-authority audit. Exact local npm child spawning remains host-limited (`EPERM`); `npm ci --ignore-scripts` installed 451 packages and audited 452 with zero vulnerabilities, while the unmodified remote workflow passed exact npm commands.

Remote evidence for the code checkpoint is GitHub Actions run `32021883373`/quality job `95363100218` success and Vercel deployment `5943490925`/status `16910436295` success. Preview: `https://harmony-maker-2etxsaj0a-ecctom1.vercel.app`.

Campaign status remains `HARMONYMAKER_V0_COMPLETE_WITH_EXTERNAL_VERIFICATION_REMAINING`. The final handoff-only descendant is reported after its own CI/Vercel checks pass. No Step 11, Ultra audit, paid-provider selection, accuracy claim, or frozen musical-authority change is included.

## Final persisted OMR-context integrity closure

The additive closure from accepted remote HEAD `c01f53f316ae99502d1d999cd584180b2af2aaa3` has code checkpoint `8dc0f8eedad7b5c075a95efbb4a36c707a21cd18`.

The shared asynchronous Source integrity boundary now requires complete canonical OMR provenance, review, evidence index, and archive context. It cross-binds the Vendor ID/result digest, current Source revision, provider granularity, mapped/unmapped evidence membership, shared frame/transform graph, and all index/archive/provider-bundle digests. Correction validation additionally replays each typed patch, enforces repeated-target before/after continuity through remaps, rejects orphan or multiply referenced corrections, and proves accepted auto-repair target linkage.

Tamper coverage includes every requested provenance/evidence/history mutation, while sequential same-target and mixed-target records pass Source/project transfer and reload. The live browser reference campaign exposed all three actual review targets, resolved them individually, handed off through Quick Review, reloaded the persisted IndexedDB project, and generated one independently validated candidate. Reference/duplicate fixture controls require an explicit non-production reference-mode flag and are absent with no flag, in real-provider mode, and in production.

Local direct verification passed TypeScript, ESLint, 62 Vitest files/587 tests, Next.js production build, diff check, both 101-run campaigns, persisted context/reload and mapping/archive campaigns, the browser OMR-to-generation campaign, and the frozen-authority audit. Exact local npm lifecycle child creation remains host-limited (`EPERM`); `npm ci --ignore-scripts` installed 451 packages and audited 452 with zero vulnerabilities. The unchanged remote workflow passed exact `npm ci` and all npm gates.

Remote code-checkpoint evidence is GitHub Actions run `32025713245`/quality job `95374571925` success and Vercel deployment `5944166770`/status `16912233530` success. Preview: `https://harmony-maker-3akfdt50a-ecctom1.vercel.app`.

Campaign status remains `HARMONYMAKER_V0_COMPLETE_WITH_EXTERNAL_VERIFICATION_REMAINING`. The additive handoff-only descendant is reported after its own remote checks pass. No Step 11, Ultra audit, provider selection, accuracy claim, or frozen musical-authority change is included.

## Broad final Segment D authority and provider-safety closure

This additive closure starts exactly from accepted remote HEAD `6d8f0d17d0758d7118e7895f300cd0bdca23fa84` and produces code checkpoint `16421f532721dcd4843717658a21f709ffcd5b81`. The final handoff-inclusive remote HEAD is the additive documentation commit containing this section; because a commit cannot contain its own SHA, its immutable SHA and exact remote CI/Vercel records are reported in the completion response.

All seven reported P1 findings are closed in repository code:

- Persisted OMR Source/project validation requires complete review, runtime readiness, and durable warning acknowledgement; generation revalidates the whole project before entering the unchanged WAG path.
- Parser-time immutable MusicXML identities survive Quick Review insertion, deletion, reordering, multi-part, and multi-staff selection. Every original identity is explicitly mapped-one, mapped-many, or deleted through Source revisions, and evidence-target swaps fail closed.
- `replace-event` cannot move onset/duration; auto-repair acceptance compares the current remapped projection with its stored original; real insert/delete-barline transforms the complete structural graph and history.
- Every durable job stores its creation-time `providerBindingId` and adapter contract version. Replay and every existing-job operation resolve that binding before any current-provider preflight; new jobs alone use the active provider.
- Reconciliation and bounded retry states retain session/IP/credit exposure. Transient provider or object-store failures persist retry metadata and backoff; explicit Vendor failure and contract/integrity failure remain terminal.
- Capability, consent, and snapshot semantics bind the actual canonical `image/png` Vendor transfer, not the user's raw JPEG/PNG encoding.

All five reported P2 findings are also closed: per-item evidence granularity is bounded by the bundle declaration; duplicate page admission is transactionally fenced; provider XML/evidence/frame/transform/mapping/string payloads have pre-canonicalization hard limits; page authorization precedes body reading; and legitimate runtime-warning acknowledgement persists and is integrity-validated.

Fresh verification at the code checkpoint used npm 11.6.2 against the committed lockfile: `npm ci` installed 451 packages and audited 452 with zero vulnerabilities; typecheck, ESLint, 63 Vitest files/599 tests, Next.js production build, and `git diff --check` all passed. Separate named execution passed the Segment B 101-complete-execution and OMR 101-permutation determinism campaigns. The six frozen files retain their exact SHA-256 values; frozen grammar/diagnostic authority paths have zero diff; the 99-code registry, WAG v1.0.1 selector/lifecycle/Solver/marginal/pair/Validator path, and accepted musical selection remain unchanged. The only Product Core production change is a common project-integrity precondition before generation.

In-repository verdict: `UNRESOLVED_P0=0`, `UNRESOLVED_P1=0`, `UNRESOLVED_P2=0`, `SEGMENT_D_ACCEPTED=YES`, and `ULTRA_AUDIT_READY=YES`. Overall campaign classification remains `HARMONYMAKER_V0_COMPLETE_WITH_EXTERNAL_VERIFICATION_REMAINING`: no real provider was selected, and no rights-safe Dev/sealed corpus, live PostgreSQL/S3 service, or physical iPhone/Kakao result is claimed. Step 11, the separate Ultra audit, and real-provider integration were not begun.

## Targeted P1-04 / P1-06 final closure

The independent follow-up audit reopened P1-04 and P1-06 after remote HEAD `782e0b39dc9c0172acce82de240210407acb1fc5`. This additive closure supersedes earlier acceptance claims for those two findings. Its immutable implementation-and-test checkpoint is `c53a2d7f1c7b7bbffbedcb5290cd4757cd4e1735`; the containing documentation commit is reported as the final handoff-inclusive remote HEAD after exact-SHA CI and Vercel verification.

P1-04 is closed at the production composition root. A production provider registry now separates the active registration from available historical registrations, derives a stable collision-resistant binding from provider identity, non-secret configuration generation, and adapter-contract version, and resolves existing jobs only on exact binding/version/vendor identity. The generic `configured-real` identity and active-adapter fallback were removed. Missing historical bindings fail closed into reconciliation; create-response recovery resolves the stored A binding before any active-B preflight.

P1-06 is closed by one provider-failure classifier. Vendor terminal rejection and provider contract/integrity violations become terminal `failed` records with released credit and cleared retry metadata. Only provider transport/read failures and local storage persistence failures enter durable bounded retry. Mapping schema/digest errors, malformed evidence graphs, result/bundle binding mismatches, capability violations, page/evidence integrity errors, and payload hard-limit violations no longer reach retry exhaustion.

Fresh local verification used npm 11.6.2 and the committed lockfile: `npm ci` added 451 packages and audited 452 with zero vulnerabilities; typecheck, lint, 64 Vitest files/607 tests, production build, and `git diff --check` passed. Separate named execution passed the Segment B 101-complete-execution and OMR 101-permutation campaigns. The six frozen SHA-256 values remain exact, the 99-code authority tests pass, and the protected grammar/diagnostic/Product Core musical paths have zero diff from the scope base.

Repository verdict after this targeted implementation and verification is again `UNRESOLVED_P0=0`, `UNRESOLVED_P1=0`, `UNRESOLVED_P2=0`, `SEGMENT_D_ACCEPTED=YES`, and `ULTRA_AUDIT_READY=YES`. Real-provider selection/integration, corpus calibration, live PostgreSQL/S3, physical-device verification, Step 11, and the Ultra audit remain outside this closure and were not started.

## Final P1-04 delete/cleanup sibling closure

The follow-up audit reopened only the unavailable-historical-binding delete/cleanup path at exact remote HEAD `193585008ddd00fc2ffef4a65bd7f5e5e7ac1674`. The new implementation-and-test checkpoint is `f4dded0ea5ac80e0f50e730e0bc993c046e038ec`; its additive documentation descendant is the final handoff-inclusive remote HEAD reported with terminal CI/Vercel evidence in the completion response.

The defect was a synchronous second `adapterFor(job)` call inside a Promise `.catch()` fallback. When historical A was unavailable, that call escaped `deleteRecord()` before HarmonyMaker-owned object deletion, durable Vendor retry persistence, or cleanup-lease completion. Delete now resolves the existing-job adapter exactly once. An unavailable binding produces a truthful sanitized `OMR_PROVIDER_BINDING_UNAVAILABLE` Vendor failure and future retry while local page/result cleanup proceeds independently. The A binding, adapter contract, and encrypted A Vendor job ID remain until exact historical A is restored and Vendor deletion succeeds; active B is never used as fallback.

Production-composition tests cover user delete, expired cleanup, lease release, local page/result removal, binding/envelope retention, exact A restoration, zero B Vendor calls, same-A retention after transient delete failure, and final deletion. Existing normal A routing and independent Vendor/local retry tests remain green. Fresh verification passed npm 11.6.2 `npm ci` (451 added, 452 audited, zero vulnerabilities), typecheck, lint, 64 files/610 tests, Next.js build, diff check, both 101-run determinism campaigns, six exact frozen hashes, the 99-code authority, and zero protected-path changes.

Repository counts are `UNRESOLVED_P0=0`, `UNRESOLVED_P1=0`, `UNRESOLVED_P2=0`; `SEGMENT_D_ACCEPTED=YES` and `ULTRA_AUDIT_READY=YES`. Real-provider/corpus/live-service/device evidence remains external. Ultra, Step 11, provider selection/integration, corpus calibration, and physical-device verification were not started.

## Final create-outcome certainty and expiry-reconciliation closure

The independent audit reopened one new P1 at exact remote HEAD `d943a0121913149c28fb8c3ebeee2519850c9899`: an absent Vendor-job-ID envelope was being treated as proof that no Vendor side effect existed. The additive implementation-and-test checkpoint is `e81c6b16d317ce00e37e3629aa57bd7461550bfb`; the final handoff-inclusive documentation descendant and its exact terminal CI/Vercel evidence are reported in the completion response.

Durable OMR records now persist `vendorCreateOutcomeState` as `not-attempted`, `definitive-no-job`, `outcome-uncertain`, or `confirmed`. Additive migration 008 backfills from the encrypted Vendor ID and durable create-idempotency authority, adds a PostgreSQL CHECK constraint, and preserves Memory/PostgreSQL parity. A create is marked conservatively uncertain immediately before the Vendor call, becomes confirmed only with durable Vendor-ID persistence, and becomes definitive-no-job only after authoritative rejection.

Expiry cleanup never infers no-job from envelope absence. Idempotent uncertainty resolves the exact creation-time provider binding, contract version, canonical page count, and persisted Vendor create idempotency key; it durably recovers the same Vendor job ID before deleting through that same adapter. Missing historical A makes zero B calls and retains uncertainty, A identity, retry authority, and reserved credit. Non-idempotent uncertainty is never replayed or falsely deleted. HarmonyMaker-owned objects still clean independently and cleanup leases complete with a future reconciliation retry.

Fresh clean-install verification passed npm 11.6.2 `npm ci` (451 added, 452 audited, zero vulnerabilities), typecheck, lint, 64 Vitest files/614 tests, Next.js production build, and `git diff --check`. The focused create/cleanup/store campaign passed 4 files/54 tests. Separate Segment B 101-execution and OMR 101-permutation campaigns passed. All six frozen SHA-256 values, semantic/99-code authority tests, and protected musical-path diff remain exact/zero. P1-04 delete/cleanup and P1-06 taxonomy regressions remain closed.

The repository verdict is `UNRESOLVED_P0=0`, `UNRESOLVED_P1=0`, `UNRESOLVED_P2=0`, `SEGMENT_D_ACCEPTED=YES`, and `ULTRA_AUDIT_READY=YES`. Real-provider selection/integration, rights-safe corpus calibration, live PostgreSQL/S3, and physical-device verification remain external. Ultra and Step 11 were not started.

## Final replay-certainty and quota/credit authority closure

The final targeted audit starts from exact remote HEAD `bd109fe552d193bfd9236c0b1403c544bbcafa0d`, preserves prior code checkpoint `e81c6b16d317ce00e37e3629aa57bd7461550bfb`, and produces implementation-and-test checkpoint `a299ebb39d36d51396d0b7afcaa14b2e00d431ac`. The additive documentation commit containing this section is identified with exact terminal CI/Vercel evidence in the completion response.

An ordinary create replay rejection is now explicitly non-authoritative for historical side effects. Once a create is `outcome-uncertain`, a later definitive rejection keeps that state, reserved credit, the original provider binding/version/create key, a failed Vendor-delete result, a future reconciliation retry, and a non-deleted lifecycle. The general historical no-job mutation method was removed. Only the first attempt's authoritative definitive rejection can record `definitive-no-job` and release an unused reservation.

One centralized exposure rule is shared by the Memory implementation and PostgreSQL query parameters: normal active lifecycle work counts; every uncertain create counts regardless of cleanup lifecycle; and a confirmed Vendor effect counts while `expired`/`delete-pending` cleanup remains operationally unresolved. A normally completed retained result does not permanently consume concurrency before cleanup begins. Settled credit remains settled through user deletion, Vendor deletion, expiry, and final local tombstoning; same-day daily accounting therefore cannot be bypassed by deletion. Reserved uncertainty continues to count across accounting-day boundaries, while definitive no-job remains releasable.

Create pre-call, definitive failure, and completion writes are fenced by expected lifecycle, expected outcome, create lease, cleanup lease, and absent prior authority. Inactive cleanup rows cannot resume through the create endpoint. A persisted confirmed envelope wins over a different stale response. Cleanup claims now reselect `expired` rows after a crashed worker's lease expires, while local cleanup remains independent from Vendor reconciliation.

No migration is required: the existing four-state create-outcome and three-state credit model expresses the corrected authority. Fresh npm 11.6.2 verification passed `npm ci` (451 added, 452 audited, zero vulnerabilities), typecheck, lint, 64 Vitest files/622 tests, production build, and `git diff --check`. The focused Memory/PostgreSQL campaign passed 2 files/50 tests; separate Segment B and OMR 101-run campaigns passed; all six frozen hashes and the 99-code authority remain exact with zero protected-path change.

Final in-repository counts are `UNRESOLVED_P0=0`, `UNRESOLVED_P1=0`, and `UNRESOLVED_P2=0`; `SEGMENT_D_ACCEPTED=YES` and `ULTRA_AUDIT_READY=YES`. Real-provider historical-reconciliation capability, authoritative refund evidence, rights-safe corpus work, live PostgreSQL/S3, and physical-device verification remain external. Ultra and Step 11 were not begun.

## Residual create-reconciliation lifecycle and fencing closure

This targeted additive closure starts from exact remote HEAD `f73f53bf53ac2ae25a098e51f1d903a0218d4c44`, retains prior implementation checkpoint `a299ebb39d36d51396d0b7afcaa14b2e00d431ac` in its ancestry, and produces implementation-and-test checkpoint `61dbe29e93d7a8a9857becb342090c61ff2a8981`. The documentation-only descendant and its exact terminal GitHub Actions/Vercel evidence are identified in the completion response.

The residual defect had two parts. A successful same-key create replay persisted `confirmed`, the encrypted Vendor job ID, and completed idempotency, but left a create-reconciliation job in `reconciliation-required` with stale public failure metadata, so the returned and subsequently replayed handle was unusable. Separately, a delayed replay rejection used a general lifecycle transition and could overwrite a newer worker's confirmed authority.

Vendor creation completion now has explicit `public-handle-recovery` and `cleanup-reconciliation` modes. Public recovery atomically requires the current active create authority and pending idempotency, then commits `created`, `confirmed`, the envelope, cleared reconciliation/failure metadata, and completed idempotency. Cleanup recovery requires inactive `delete-pending` cleanup authority, preserves that lifecycle and the cleanup lease, and lets the worker delete the exact recovered Provider A job before final local/Vendor cleanup. `markVendorCreationUnresolved()` replaces the general replay-rejection transition and fences job, expected create lifecycle, uncertain outcome, exact create lease, absent envelope, active handle, absent cleanup lease, and pending idempotency. Any newer confirmation, no-job authority, cleanup ownership, completed idempotency, or deletion supersedes the stale write.

Fresh npm 11.6.2 verification passed `npm ci` (451 packages added, 452 audited, zero vulnerabilities), typecheck, lint, 64 Vitest files/627 tests, production build, and `git diff --check`. The focused Memory/PostgreSQL campaign passed 2 files/55 tests. Separate Segment B and OMR 101-run campaigns passed. The six frozen hashes remain exact, the 99-code authority remains unchanged, and protected WAG/diagnostic/Segment B/C musical paths have zero diff. No migration is required.

The required sequential campaign proves actual Provider A side effect plus response loss, later same-key replay rejection, a still-later same-key success returning the original Vendor job ID, atomic restoration to a usable `created` handle, normal upload/start/status progression, and identical post-recovery handle replay with one logical job and zero Provider B calls. The delayed-worker race proves a newer lease can confirm the handle while the earlier rejection, completion, and failure writes are all rejected without changing the confirmed envelope, cleared metadata, or completed idempotency. The expiry-cleanup campaign proves successful reconciliation remains `delete-pending` and inactive with its lease until exact A deletion and final cleanup.

Current authoritative gate status, superseding earlier acceptance/readiness declarations for the present handoff, is:

```text
TARGETED_CREATE_RECONCILIATION_P1 = CLOSED
SEGMENT_D_SATURATION_AUDIT_READY = YES
SEGMENT_D_ACCEPTED = NO
ULTRA_AUDIT_READY = NO
```

## Final late-Put / cleanup publication closure

The residual closure started from exact clean remote HEAD `1a5ab906581807c8fa1b7c6ffb7d8be46c407f86` at 0/0 divergence. Prior implementation checkpoint `9dea42214d87dd32c4ad5b2be02fd014937d36a1`, audit base `2d9fd69de1cdd0e02aba0a45b2fbcf79a566ba0b`, and Segment C base `bfadfad1d4bc04e11d348c1270976802a1dc4acc` are ancestors. Implementation-and-test checkpoint `deb61929bb260608d91999d4b4e20a1053c88dfb` closes `P1-RESAT-02-B`.

The reopened race treated publication-lease expiry as if the original `PutObject` had quiesced. Cleanup could delete the key, terminalize the row, and clear its token before the blocked Put materialized the object. The publication model now has a monotonic generation, `publicationPutMayStillComplete`, a retained predecessor token/generation, `tombstone-pending`, delete-confirmation time, and an exact cleanup token/lease. Cleanup may issue the first delete after lease expiry, but terminal `deleted` is forbidden while the current Put or a predecessor may still finish. A returning exact worker either activates the authorized generation or requests a second exact-key delete. A restarted worker can observe an object that appeared after a confirmed first delete, settle that exact generation, and perform the retryable second delete. Generation B may adopt the stable logical key only after generation A's first delete is confirmed and no cleanup claim is active; A then only clears its predecessor authority and cannot delete or activate over B.

Additive migration `010_object_publication_late_put_fencing.sql` adds the generation, late-Put, predecessor, delete-confirmation, and cleanup-authority fields plus lifecycle/authority constraints and the cleanup index. Its migration checksum is `5109c4fa0272eb7ab4de1566ce7a1055739a120e5dd2d2ce403cee1f53f63505`; migrations 1–9 are byte-unchanged. Full PostgreSQL 17.9 apply from 1 through 10 passed.

Controllable Fake S3 tests block generation A, run cleanup and the first delete, then release the Put. They prove the tombstone remains discoverable, the exact key is deleted a second time, final external object count is zero, and terminal state appears only after confirmed deletion. Separate campaigns cover process replacement plus Head-based rediscovery, second-delete failure and restart retry, concurrent PostgreSQL cleanup-claim exclusion, and generation B activation before delayed A returns. Existing normal put/get/delete, acknowledgement-loss recovery, page/result publication and commit acknowledgement, and cleanup batching remain green.

Fresh local verification passed `npm ci` (451 packages added, 452 audited, zero vulnerabilities), typecheck, lint, 66 files/678 tests, actual PostgreSQL 17.9 1 file/13 tests, Next.js 16.3.0 build, and `git diff --check`. Segment B and OMR 101-run campaigns passed; frozen authority passed 2 files/7 tests with all six hashes and 99 codes exact; protected production musical-path diff from Segment C is zero. Code-checkpoint Actions run `32213077022`, quality job `95949405828`, passed all required steps at exact SHA `deb61929bb260608d91999d4b4e20a1053c88dfb`. Vercel deployment `BNj5Ak6vdAoBbo6o7YTM3iiWrPsR`, GitHub deployment `5975594683`, and commit status `52480310191` succeeded; preview is `https://harmony-maker-46cmr2wei-ecctom1.vercel.app`. The containing four-file documentation-only descendant is the final handoff-inclusive SHA and receives its own exact-SHA terminal evidence.

```text
P1_RESAT_01 = CLOSED
P1_RESAT_02_LATE_PUT_CLEANUP = CLOSED
P1_RESAT_02 = CLOSED
P1_RESAT_03 = CLOSED
P2_RESAT_01 = CLOSED
P2_RESAT_02 = CLOSED
P2_RESAT_03 = CLOSED
P2_RESAT_04 = CLOSED
ADDITIONAL_NEW_P0 = 0
ADDITIONAL_NEW_P1 = 0
ADDITIONAL_NEW_P2 = 0
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
SEGMENT_D_RESATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_ACCEPTED = YES
ULTRA_AUDIT_READY = YES
```

Ultra, Step 11, real-provider integration, corpus calibration, production live PostgreSQL/S3, and physical-device verification were not started. Provider selection/credentials/accuracy/pricing/refund/retention/idempotency evidence, rights-safe Dev `>=36` and sealed `>=24` corpora, production live services, iPhone Safari, and Kakao in-app verification remain external.

## Segment D re-saturation findings final closure

This implementation closure started from exact remote HEAD `2d9fd69de1cdd0e02aba0a45b2fbcf79a566ba0b`; implementation checkpoint `fc9ce7f930cf31f29a458b7d81f0306b26156529` and Segment C base `bfadfad1d4bc04e11d348c1270976802a1dc4acc` remain ancestors. Code/test checkpoint `9dea42214d87dd32c4ad5b2be02fd014937d36a1` closes all seven audit findings.

`P1-RESAT-01` now uses exact durable status-observation tokens and atomic result-capture failure completion in both Memory and PostgreSQL. Expired authorities are reclaimable after restart, status-to-capture transfer is atomic, and stale failure/release writes cannot change a newer lease or completed result. `P1-RESAT-02` stages a durable `upload-pending` publication before S3 put, binds a stable logical publication to one exact key, recovers insert/activation acknowledgement loss by exact read-back, and makes failed put/delete cleanup restart-discoverable. Publication/capture lease identities prevent stale compensation from deleting an adopted object. `P1-RESAT-03` replaces the optional-field import shape with manual/MusicXML/OMR discriminants and adds a separate `sourceProvenanceDigest`; the musical source digest is unchanged. Legacy sources require the explicit `upgradeSourceProvenance` path and are never silently coerced.

`P2-RESAT-01` adds a versioned, digested browser create envelope and explicit reset for malformed/obsolete/mismatched local state while retaining valid keys across network/5xx ambiguity. `P2-RESAT-02` persists and compares a canonical Vendor-input semantic digest. `P2-RESAT-03` defines an int32 per-job ceiling, a safe-integer daily/aggregate domain, checked Memory accounting, bigint PostgreSQL aggregation, and boundary validation. `P2-RESAT-04` applies then throws from the real `completeOperation` boundary for start/input/cancel and verifies durable replay after restart.

Additive migration `009_omr_resaturation_closure.sql` adds status-observation authority, accepted-input digest, staged object-publication authority, indexes/checks, and the exact credit bound. Migrations 1–8 are unchanged. The actual PostgreSQL 17.9 campaign applied migrations 1–9 and passed 1 file/12 tests. Fake S3 covered put-applied/ack-lost, activation/reference acknowledgement loss, exact-key restart, delete failure, retry, and active-object fencing.

Fresh local validation passed npm 10.8.2 on Node 24: `npm ci` added 451 and audited 452 packages with zero vulnerabilities; typecheck, lint, 66 files/674 tests, PostgreSQL 1 file/12 tests, Next.js 16.3.0 build, and `git diff --check` passed. Separate Segment B and OMR 101-run campaigns and the six-hash/99-code frozen authority campaign passed; protected production musical paths have zero diff from Segment C.

Code-checkpoint GitHub Actions run `32207987858`, quality job `95934820489`, passed every required step with 66/674 and PostgreSQL 1/12. Vercel deployment `DA6H9gRB7gnHraaQxrjZJKSVR181` succeeded for the same SHA (GitHub deployment `5974748420`, status `52477537126`, preview `https://harmony-maker-nedbdqmty-ecctom1.vercel.app`). The exact documentation-inclusive SHA is the documentation-only commit containing this section and is resolved and verified in the final external report, avoiding a self-referential hash in committed content.

```text
P1_RESAT_01 = CLOSED
P1_RESAT_02 = CLOSED
P1_RESAT_03 = CLOSED
P2_RESAT_01 = CLOSED
P2_RESAT_02 = CLOSED
P2_RESAT_03 = CLOSED
P2_RESAT_04 = CLOSED
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
SEGMENT_D_RESATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_ACCEPTED = YES
ULTRA_AUDIT_READY = YES
```

Ultra, Step 11, real-provider integration, corpus calibration, production live PostgreSQL/S3, and physical-device verification were not started.

`UNRESOLVED_P0=0`, `UNRESOLVED_P1=0`, `UNRESOLVED_P2=0`, and no additional P0/P1/P2 was found. Acceptance remains deliberately withheld because a separate full Segment D saturation audit is the next authorized stage. That audit, Ultra, Step 11, real-provider integration, corpus calibration, live PostgreSQL/S3, and physical-device verification were not started.

## Segment D saturation-findings targeted closure

The independent saturation audit at exact remote HEAD `3367e7775b029f42fc7b3372cde46e5027fee67f` reported `P1-SAT-01`, `P1-SAT-02`, `P1-SAT-03`, and `P2-SAT-04`. This implementation-only closure produces code checkpoint `456312527684d419cb3ee54c3e4f031d4c2cd613`. Its additive documentation descendant is the final handoff-inclusive remote HEAD reported after exact-SHA CI and Vercel verification; this document does not self-assert its containing commit SHA.

- Completed create-idempotency replay now uses one shared handle-usability authority inside the Memory critical section or the PostgreSQL idempotency/job row-lock transaction. Active, unexpired public handles still replay exactly. Inactive, cryptographically expired, `delete-pending`, or `deleted` handles return sanitized `OMR_CREATE_REPLAY_UNAVAILABLE`; the completed key is not reopened and no second Vendor create or job occurs.
- OMR audit events are explicitly lower authority than business completion. A best-effort server-visible audit helper is used across create, page, start, sync/input, result capture, cancel, and delete/cleanup decisions. After `completePage=true` or `completeResultCapture=true`, the referenced object is no longer compensatable; audit failure cannot delete it, change completed/settled authority, or enter retry. Pre-commit and superseded-result compensation remains intact.
- `utcAccountingWindow()` supplies explicit UTC `[dayStart,nextDayStart)` timestamps to both stores. Reserved credit remains counted across days, settled credit only in its original UTC day, and released credit is excluded. PostgreSQL SQL no longer calls session-timezone-dependent `date_trunc`.
- JSON mutation bodies are read from `Request.body` with a bounded raw-byte stream reader. It validates `Content-Length`, independently counts streamed bytes, cancels immediately after the limit is crossed, retains at most the bound, and applies fatal UTF-8 decoding before `JSON.parse`. Origin/session/CSRF authorization still precedes body consumption.

No schema change was required. Fresh local npm 11.6.2 verification passed `npm ci` (451 added, 452 audited, zero vulnerabilities), typecheck, lint, 65 Vitest files/646 tests, production build, and `git diff --check`. Separate Segment B and OMR 101-run campaigns passed; the six frozen hashes and 99-code authority remain exact and protected musical-path diff is zero.

Actual repository-controlled PostgreSQL evidence ran against PostgreSQL 17 in GitHub Actions with a non-UTC `Asia/Seoul` session and a UTC session. All 5 integration tests passed: same-UTC-day settled denial across a local calendar boundary, previous-UTC-day exclusion, cross-day reserved exposure, UTC-session parity, and locked active/retired create replay. Code-checkpoint remote evidence is Actions run `32158587762`, quality job `95781697271`, and Vercel deployment `6Nkn2y6FEmgSXYimyLC856XmV1DZ`, all successful. This ephemeral CI result is not production live-PostgreSQL verification.

```text
P1_SAT_01 = CLOSED
P1_SAT_02 = CLOSED
P1_SAT_03 = CLOSED
P2_SAT_04 = CLOSED

UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0

TARGETED_SATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_RESATURATION_AUDIT_READY = YES
SEGMENT_D_ACCEPTED = NO
ULTRA_AUDIT_READY = NO
```

This gate supersedes every earlier Segment D acceptance or Ultra-readiness statement. A separate audit-only re-saturation pass is still required. Real-provider selection/credentials/accuracy/refund authority, rights-safe Dev `>=36` and sealed `>=24` corpora, production live PostgreSQL/S3, and physical iPhone/Kakao verification remain external and incomplete. Re-saturation, Ultra, Step 11, and real-provider integration were not started here.

## Browser replay recovery and durable commit-ack closure

This residual closure starts from exact remote HEAD `bd0f95a4fa3dd7678cb1a2eaddc8140454b94223` and produces implementation-and-test checkpoint `7e56e7e408f0a00aea50355943bc6c1b24bdd895`. The additive documentation commit containing this section is reported as the final handoff-inclusive HEAD after exact-SHA CI and Vercel verification.

The browser now retains HTTP status plus sanitized `error.code` and `error.messageKo` in `OmrApiRequestError`. A stored handle is removed from automatic recovery only for exact `404 OMR_JOB_UNAVAILABLE`; network and 5xx ambiguity retain it. A retired create key is removed only for exact `409 OMR_CREATE_REPLAY_UNAVAILABLE`; timeouts, response loss, and other errors retain the original key. Both authoritative cases stop without blind Vendor creation and expose an explicit `새 작업 시작` action. That action remains gated by the current rights and provider-transfer consent, clears the input-scoped stale keys, generates one fresh `crypto.randomUUID()` key, and performs one create attempt guarded against duplicate clicks.

Durable page/result completion errors now trigger additive store inspections instead of unconditional object deletion. Memory performs the inspection inside its serialized atomic section. PostgreSQL locks the exact job and page/result rows transactionally. Page authority requires exact job, page ordinal, canonical page digest, upload idempotency hash, uploaded state, and candidate object reference. Result authority requires completed state, settled credit, exact result object and Vendor-result digest, provider-bundle digest, and normalization-mapping artifact digest. A candidate referenced by any conflicting durable row is never deleted or adopted. Exact commit preserves the object and returns the durable outcome; definitive noncommit retains existing retry compensation; an unreferenced superseded candidate is deleted; read failure or conflicting reference is `unknown`, preserves the object and lease, and permits later crash-safe recovery.

Clean-install verification used npm 11.6.2: 451 packages added, 452 audited, zero vulnerabilities; typecheck, lint, 66 files/659 tests, production build, and `git diff --check` passed. Separate Segment B and OMR 101-run campaigns and the 2-file/7-test frozen-authority campaign passed; protected musical paths have zero diff. GitHub Actions run `32194650587`, quality job `95896062793`, passed the same gates plus PostgreSQL 17 migrations 1–8 and 1 file/7 actual PostgreSQL tests. Code-checkpoint Vercel deployment `AD1VqDimnC17Y8nSuN7oJd1j25sN` and GitHub deployment `5972714806` succeeded.

```text
P1_SAT_01_BROWSER_RECOVERY = CLOSED
P1_SAT_02_COMMIT_ACK = CLOSED
ADDITIONAL_NEW_P0 = 0
ADDITIONAL_NEW_P1 = 0
ADDITIONAL_NEW_P2 = 0
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
TARGETED_SATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_RESATURATION_AUDIT_READY = YES
SEGMENT_D_ACCEPTED = NO
ULTRA_AUDIT_READY = NO
```

This was not a full re-saturation audit. Real-provider selection/credentials/accuracy/pricing/refund/retention/idempotency evidence, rights-safe Dev `>=36` and sealed `>=24` corpora, production live PostgreSQL/S3, and physical iPhone Safari/Kakao verification remain external. Ultra, Step 11, real-provider integration, corpus calibration, and live-service/device verification were not started.

## Browser explicit fresh-start ambiguity closure

A follow-up independent audit found one caller-state residual after the prior browser replay closure: an explicit fresh click generated and persisted K1, but `freshStartReason` was cleared only after acquisition success. A lost response, timeout, or 5xx therefore left explicit mode armed; the next sequential click used `forceFresh=true`, deleted ambiguous K1, and generated K2. This narrow closure starts from exact documentation-inclusive remote HEAD `ad0d8c5295a2a0fc0ed618d8473bedc38a4f71ab` with prior code checkpoint `7e56e7e408f0a00aea50355943bc6c1b24bdd895`, and produces implementation-and-test checkpoint `fc9ce7f930cf31f29a458b7d81f0306b26156529`.

The client now represents fresh-start authority as a small `normal` / `explicit-required` state machine. The accepted click consumes `explicit-required` synchronously, before session lookup or create network work, and passes `forceFresh=true` exactly once. Ambiguous failure leaves the state normal and the serialized canonical K1 request intact, so the next click uses `forceFresh=false` and replays K1 with the original capability snapshot, rights metadata, page identity, and idempotency key. Only exact `409 OMR_CREATE_REPLAY_UNAVAILABLE` removes K1 and re-arms an explicit action; it performs no automatic K2 request. The existing in-flight ref is retained through tested begin/finish helpers, so same-tick and rapid clicks admit one active create.

The caller-state two-attempt campaigns begin with an exact stale recovery handle, consume one explicit action, create one logical job under K1, then lose the response by `TypeError` or sanitized 503. Each second click records force-fresh history `[false,true,false]`, posts `[K1,K1]`, calls the random request factory once, creates one logical job, returns the original handle, removes the create record only on success, and installs that handle as recovery authority. A separate exact retired-K1 campaign re-arms explicit mode after one request and proves no automatic K2. Focused browser/backend/commit-ack/UTC/streaming regression passed 4 files/90 tests.

Fresh local npm 11.6.2 verification passed `npm ci` (451 packages added, 452 audited, zero vulnerabilities), typecheck, lint, 66 Vitest files/663 tests, a real ephemeral PostgreSQL 17.9 run with migrations 1–8 and 1 file/7 tests, Next.js 16.3.0 production build, and `git diff --check`. Separate Segment B and OMR 101-run campaigns passed; frozen WAG/diagnostic authority passed 2 files/7 tests with zero protected-path diff. The additive documentation commit containing this section is the final handoff-inclusive SHA reported with its own exact-SHA Actions and Vercel terminal evidence.

```text
P1_SAT_01_BROWSER_RECOVERY = CLOSED
P1_SAT_02_COMMIT_ACK = CLOSED
ADDITIONAL_NEW_P0 = 0
ADDITIONAL_NEW_P1 = 0
ADDITIONAL_NEW_P2 = 0
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
TARGETED_SATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_RESATURATION_AUDIT_READY = YES
SEGMENT_D_ACCEPTED = NO
ULTRA_AUDIT_READY = NO
```

This section supersedes the earlier browser-closure claim only for the newly identified caller-state ambiguity. It does not claim a full re-saturation audit. Re-saturation, Ultra, Step 11, real-provider integration, corpus calibration, production live services, and physical-device verification were not started.

## Full Segment D software-correctness re-saturation audit

The independent, audit-only re-saturation started from exact remote HEAD `59fc68573f8bef2ba48568bf23d23e726dfac300`, with implementation checkpoint `fc9ce7f930cf31f29a458b7d81f0306b26156529` and Segment C base `bfadfad1d4bc04e11d348c1270976802a1dc4acc` both present in its ancestry. All three required passes and all eleven lifecycle matrices were completed. This was a software correctness/reliability audit; no cybersecurity assessment was performed.

The audit found no P0, three P1, and four P2 residuals:

- `P1-RESAT-01`: unfenced generic status/result-capture failure transitions can let a stale worker overwrite a newer result-capture lease and discard a valid completion;
- `P1-RESAT-02`: an S3 put followed by governance-reference failure and failed compensation delete leaves an object with no durable cleanup authority;
- `P1-RESAT-03`: `ImportInfo.sourceKind` is not enforced as a provenance discriminant, so incomplete OMR context can be relabelled `musicxml` and pass project readiness/generation;
- `P2-RESAT-01`: malformed or obsolete persisted browser create JSON has no bounded, explicit recovery path for the same input;
- `P2-RESAT-02`: accepted Vendor input replay uses order-sensitive `JSON.stringify`, diverging from PostgreSQL JSONB semantic key ordering;
- `P2-RESAT-03`: the declared JavaScript safe-integer credit domain is wider than PostgreSQL `integer` and `::int` aggregation, and Memory summation has no overflow guard;
- `P2-RESAT-04`: start/input/cancel tests inject failure before `completeOperation`; they do not exercise a real durable apply followed by acknowledgement loss.

Four temporary fault-injection tests reproduced both stale-worker variants, the untracked S3 orphan, and the OMR provenance discriminant bypass. A read-only PostgreSQL 17.9 query also confirmed JSONB key reordering. Every temporary source edit was removed before this documentation-only handoff.

Fresh verification passed `npm ci` (447 packages added, 448 audited, zero vulnerabilities), typecheck, lint, 66 files/663 default tests, an actual ephemeral PostgreSQL 17.9 run with migrations 1–8 and 1 file/7 tests, Next.js 16.3.0 production build, and `git diff --check`. Separate Segment B and OMR 101-run campaigns passed, as did the 2-file/7-test frozen-authority campaign. The five manifest-listed byte hashes are exact, the freeze manifest is unchanged, the 99-code registry is exact, and protected musical-authority paths have zero diff from Segment C. The only Product Core production delta remains the legitimate common integrity/readiness precondition.

The prior targeted findings remain closed on their original invariants, but they do not close these independent roots. The full audit is complete; because P1 residuals remain, `SEGMENT_D_ACCEPTED=NO` and `ULTRA_AUDIT_READY=NO`. The containing additive documentation-only commit is the final audit HEAD reported with exact-SHA GitHub Actions and Vercel evidence.

```text
AUDIT_TYPE = SOFTWARE_CORRECTNESS_RELIABILITY_ONLY
CYBER_SECURITY_AUDIT = NOT_PERFORMED
P0_RESAT_COUNT = 0
P1_RESAT_COUNT = 3
P2_RESAT_COUNT = 4
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 3
UNRESOLVED_P2 = 4
SEGMENT_D_RESATURATION_AUDIT_COMPLETE = YES
SEGMENT_D_ACCEPTED = NO
ULTRA_AUDIT_READY = NO
```

## Authoritative final Segment D gate

The later implementation closures, culminating in `Final late-Put / cleanup publication closure` and code checkpoint `deb61929bb260608d91999d4b4e20a1053c88dfb`, supersede the audit-era open counts immediately above.

```text
P1_RESAT_02_LATE_PUT_CLEANUP = CLOSED
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
SEGMENT_D_RESATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_ACCEPTED = YES
ULTRA_AUDIT_READY = YES
```

## Final cross-generation publication attribution closure

This narrow reliability closure started from exact remote HEAD `263adfbfeddb49d56c3e6a6bfa9e25101b3aa36e`, with clean worktree, `0/0` divergence, and the required code/Segment C ancestors. Additive code checkpoint `6fdab1189dbe403b1e515f6607f0fe0ebbaec104` closes `P1-RESAT-02-C`.

The residual was a stable-key attribution error: while generation A and generation B `PutObject` calls were both in flight, an A object discovered by an unqualified `HeadObject` could be used to settle B. B could then materialize after terminal deletion with no remaining cleanup authority. Every Put now carries `hm-publication-generation` and a domain-separated `hm-publication-authority-digest` binding owner/session, stable logical object key, content type, content digest, byte size, exact generation, and the high-entropy publication token. Cleanup Head inspection classifies only exact current, exact predecessor, unknown/malformed, or not-found materialization. A live continuation propagates its own token/generation; it can never select the row's current generation implicitly. Unknown or un-attributable materialization remains under a durable tombstone.

The existing generation/predecessor/tombstone fields from migration 10 were sufficient, so migrations 1–10 are byte-unchanged and no migration 011 exists. Completion and settlement store contracts now additionally fence the exact object key in both Memory and PostgreSQL.

Controllable Fake S3 tests independently block A and B, run each first delete, release A, prove B's token/generation and `mayStillComplete` remain intact, then release B and prove two attributed materializations are deleted with final object count zero. Separate tests cover A and B process replacement, metadata-based predecessor/current recovery, B's attributed delete failure and retry, malformed metadata fail-closed behavior, and the existing B-active/A-late regression. Actual PostgreSQL 17.11 repeats the two-generation row transitions, both process-restart variants, and delete-failure recovery.

```text
npm ci                         PASS — npm 11.6.2, 451 added, 452 audited, 0 vulnerabilities
npm run typecheck              PASS
npm run lint                   PASS
npm test                       PASS — 66 files/683 tests
npm run test:postgres          PASS — PostgreSQL 17.11, migrations 1–10, 1 file/17 tests
npm run build                  PASS — Next.js 16.3.0
git diff --check               PASS
Segment B 101-run              PASS — 1 targeted test, 101 complete executions
OMR 101-run                    PASS — 1 file/1 test, 101 permutations
frozen/99-code authority       PASS — 2 files/7 tests, six exact hashes, protected production diff 0
```

Code-checkpoint Actions run `32216013561`, quality job `95957569928`, succeeded at exact SHA `6fdab1189dbe403b1e515f6607f0fe0ebbaec104` with 66/683 and PostgreSQL 1/17. Vercel deployment `F7WD9sse2iJ8HYh8c4jEXBxxrQks`, GitHub deployment `5976068679`, deployment status `16997856308`, and commit status `52481874207` succeeded; preview is `https://harmony-maker-mqlnlbdel-ecctom1.vercel.app`. The containing four-file documentation-only descendant is `FINAL_HANDOFF_INCLUSIVE_REMOTE_HEAD` and is verified separately at its exact SHA after push.

```text
P1_RESAT_02_CROSS_GENERATION_ATTRIBUTION = CLOSED
P1_RESAT_02 = CLOSED
ADDITIONAL_NEW_P0 = 0
ADDITIONAL_NEW_P1 = 0
ADDITIONAL_NEW_P2 = 0
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
SEGMENT_D_RESATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_ACCEPTED = YES
ULTRA_AUDIT_READY = YES
```

No Ultra, Step 11, real provider, corpus calibration, production live service, or physical-device work was started.

## Final ambiguous Put-rejection closure

This reliability-only closure started from exact remote HEAD `448105417052b87e49e8adc75a0828d03db500e6`, with a clean worktree, `0/0` divergence, and the required implementation/Segment C ancestors. Additive implementation-and-test checkpoint `9684b3fd230bb52e4b4a6664aeff3d9beabfea2e` closes `P1-RESAT-02-D`.

The residual inference was `client.send(PutObjectCommand) rejected => the remote generation is quiescent`. A timeout, reset, 5xx, response decode failure, response loss, abort after dispatch, or unknown SDK error can reject while the request is applied, still running, or able to materialize later. The catch path nevertheless called `settleObjectPublicationPut`, cleared the lease, set `publicationPutMayStillComplete=false`, and let an absent-key cleanup terminally delete the only durable authority before a late object appeared.

Put failures now have an explicit `definitive-not-dispatched` / `outcome-uncertain` taxonomy. Only a failure before `client.send` begins may settle the generation as locally non-dispatched. Every generic rejection after invocation begins remains outcome-uncertain: the durable token, generation, authority-digest identity, lease record, and `publicationPutMayStillComplete=true` remain intact. Retrying the same upload-pending publication never dispatches another Put while that authority may still complete; it performs exact generation-attributed Head inspection and activates only a matching current generation. Not-found and unknown/malformed Head observations preserve a nonterminal tombstone. A later exact metadata match settles only that generation, deletes the stable key, and re-evaluates terminal authority. Delete failure releases only its cleanup claim and is restart-retryable.

The existing migration-10 generation/token/predecessor/tombstone schema is sufficient; migrations 1–10 and their checksums are unchanged and migration 011 was not created. If a remote service never materializes an uncertain request and exposes no authoritative quiescence contract, v0 intentionally retains at most one durable tombstone for that logical publication. This is bounded fail-closed operational residue, not false deletion or an untracked external object.

The Fake S3 campaign separates immediate Promise rejection from an independently deferred remote materialization. Memory tests prove reject-now/materialize-later restart recovery, an absent-key first delete without terminalization, A/B reject-before-materialize attribution, and failed exact late-object deletion with retry. Actual PostgreSQL 17.11 proves the same row transitions, process replacement, two-generation ordering, delete retry, and atomic one-of-two cleanup claim fencing.

```text
npm ci                         PASS — npm 11.6.2, 451 added, 452 audited, 0 vulnerabilities
npm run typecheck              PASS
npm run lint                   PASS
npm test                       PASS — 66 files/686 tests
npm run test:postgres          PASS — PostgreSQL 17.11, migrations 1–10, 1 file/20 tests
npm run build                  PASS — Next.js 16.3.0
git diff --check               PASS
Segment B 101-run              PASS — 1 targeted test, 101 complete executions
OMR 101-run                    PASS — 1 file/1 test, 101 permutations
frozen/99-code authority       PASS — 2 files/7 tests, six exact hashes, protected production diff 0
```

Code-checkpoint Actions run `32218299321`, quality job `95963827595`, succeeded at exact SHA `9684b3fd230bb52e4b4a6664aeff3d9beabfea2e` with 66/686 and PostgreSQL 1/20. Vercel deployment `2QkeJcYTVGkKtWERX9s7Svk53eno`, GitHub deployment `5976430155`, deployment status `16998806574`, and commit status `52483102528` succeeded; preview is `https://harmony-maker-4ngg7awo1-ecctom1.vercel.app`. The containing four-file documentation-only descendant is `FINAL_HANDOFF_INCLUSIVE_REMOTE_HEAD` and receives independent exact-SHA Actions/Vercel verification after push.

```text
P1_RESAT_02_AMBIGUOUS_PUT_REJECTION = CLOSED
P1_RESAT_02 = CLOSED
ADDITIONAL_NEW_P0 = 0
ADDITIONAL_NEW_P1 = 0
ADDITIONAL_NEW_P2 = 0
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
SEGMENT_D_RESATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_ACCEPTED = YES
ULTRA_AUDIT_READY = YES
```

No Ultra, Step 11, real provider, corpus calibration, production live service, or physical-device work was started. Provider/corpus/live-service/device evidence remains external.

## Segment D deployment contract freeze and final bounded acceptance audit

This audit-only freeze started from exact remote HEAD `80d598e6567a5d96e50604c561287b7f7cd94fb9`, clean worktree and `0/0` local/remote divergence. Production code remains exactly code checkpoint `85e8913c7095caacee6a41661fe20485343b3124`; the starting HEAD is its four-document-only direct descendant.

### V0_INITIAL_PRODUCTION_DEPLOYMENT_CONTRACT

1. Initial HarmonyMaker v0 production starts with a clean PostgreSQL database and clean S3-compatible storage.
2. Migrations `1` through current latest are applied sequentially before application traffic is admitted.
3. Persistent data from an intermediate pre-production migration, local development, or ephemeral CI fixture is outside the production compatibility contract.
4. The exact migration/version at the first live production start must be recorded as the future production upgrade baseline.
5. Every migration after that recorded baseline must preserve existing production durable-data compatibility.
6. Current repository acceptance covers fresh `1 -> latest`, the latest schema and application code, and repository-supported restart/retry/concurrency paths.
7. Hypothetical arbitrary data created at an undeployed historical intermediate schema is not a Segment D P0/P1 gate blocker.
8. Fresh-migration failure, current-schema corruption, supported-path loss/duplication/false authority, active-object loss, current restart/retry failure, or a post-baseline compatibility regression remains a gate blocker.

Deployment evidence contains one GitHub deployment labelled `Production` at SHA `6b579da524c802f92d5f6dd52d1e230640273cc0`; that tree contains only `docs/HARMONYMAKER_SPEC_v2.3.1.md`, predates every application, PostgreSQL, S3, and migration path, and its GitHub deployment record has `production_environment=false`. All 94 later recorded deployments are Vercel `Preview`; no release exists. Repository handoff/evidence consistently records production-live PostgreSQL/S3 as unperformed external verification. Therefore there is no repository/deployment evidence of pre-011 production PostgreSQL or S3 durable data and no supported pre-011 production baseline.

`P1-RESAT-02-F` is consequently `NOT_APPLICABLE_PRE_PRODUCTION_LEGACY_PATH`. Its hypothetical legacy-readability impact would be material if that unsupported durable state existed, but it is not reachable from the frozen deployment contract or current-schema creation lifecycle and requires unsupported historical state:

```text
SUPPORTED_DEPLOYMENT_REACHABLE = NO
CURRENT_SCHEMA_REACHABLE = NO
MATERIAL_PRODUCT_IMPACT = YES (conditional on the unsupported legacy premise)
REQUIRES_UNSUPPORTED_HISTORICAL_STATE = YES
```

A new Segment D gate finding must be reachable, current-schema reachable, materially affect the product, and not require unsupported historical state (`YES/YES/YES/NO`). The bounded audit covered create certainty/idempotency, browser recovery, provider binding, page/start/input/cancel, status/result capture, commit acknowledgement, generation-isolated object publication with ambiguous Put/Delete and cleanup restart, quota/credit, persisted OMR readiness, Memory/PostgreSQL parity, fresh migrations `1 -> 11`, and frozen musical authority. No supported P0/P1 or nonblocking new P2 was found.

```text
npm ci                         PASS — 451 added, 452 audited, 0 vulnerabilities
npm run typecheck              PASS
npm run lint                   PASS — zero warnings/errors
npm test                       PASS — 66 files/689 tests
npm run test:postgres          PASS — actual PostgreSQL 17.11, fresh migrations 1–11, 1 file/22 tests
npm run build                  PASS — Next.js 16.3.0
git diff --check               PASS
Segment B 101-run              PASS — 1 targeted test, 5 skipped
OMR 101-run                    PASS — 1 file/1 test
frozen authority               PASS — 2 files/7 tests, six hashes and 99 codes exact
production diff from 85e8913  0
```

```text
P1_RESAT_02_F = NOT_APPLICABLE_PRE_PRODUCTION_LEGACY_PATH
SUPPORTED_P0 = 0
SUPPORTED_P1 = 0
NONBLOCKING_P2 = 0
HISTORICAL_NA_FINDINGS = 1
SEGMENT_D_FINAL_SUPPORTED_PATH_AUDIT = COMPLETE
SEGMENT_D_GATE_FROZEN = YES
SEGMENT_D_ACCEPTED = YES
ULTRA_AUDIT_READY = YES
```

The additive commit containing this section changes only the four authorized documents; its exact SHA and terminal GitHub Actions/Vercel evidence are reported after push. Gate reopening now requires a concrete reproducible defect in an actually supported path, P0/P1 material impact, and exact current-code evidence. Ultra and Step 11 were not started. Real-provider/commercial contract, rights-safe corpus, production-live PostgreSQL/S3, and physical iPhone/Kakao verification remain external.

## Final ambiguous Delete / physical-key isolation closure

This software-reliability-only closure started from exact remote HEAD `0da22cdb2f937a3fdcc063090c3a7d10b5217d6e`, with a clean worktree, `0/0` divergence, and verified ancestors `9684b3fd230bb52e4b4a6664aeff3d9beabfea2e` and `bfadfad1d4bc04e11d348c1270976802a1dc4acc`. Additive implementation-and-test checkpoint `85e8913c7095caacee6a41661fe20485343b3124` closes `P1-RESAT-02-E`.

The residual was that a rejected `DeleteObject` Promise was treated operationally like a non-effect. All generations shared one physical key, so a dispatched A delete whose outcome was still uncertain could apply after generation C reused that key and delete C while the database remained `active`. Logical publication identity is now separate from a generation-specific physical key. A generation retry keeps its exact key; every new generation derives a distinct key under `objects/{logical-digest}/generations/{generation}-{authority-digest}`. Therefore no previously dispatched A delete can target B or C.

Additive migration 011 introduces `logical_publication_key` and the durable `object_publication_generations` ledger. Each ledger row retains the exact physical key, generation/token authority, Put-may-still-complete state, cleanup lease, explicit Delete outcome (`not-started`, `acknowledged`, `outcome-uncertain`, or `definitive-not-dispatched`), and terminal timestamps. Existing active rows retain their current physical key; legacy pending/tombstone predecessor state cannot silently become reusable. Memory and PostgreSQL use exact-generation atomic claims and completions. Cleanup enumerates old generation rows without changing an active current lifecycle, and reference terminalization requires every generation authority to be terminal.

S3 `HeadObject`, `GetObject`, and `DeleteObject` use the exact ledger key. Current reads require exact generation metadata and authority-digest integrity. Any Delete rejection after `send()` is invoked records `outcome-uncertain` durably and clears only that exact cleanup lease. Restarted cleanup retries/inspects the same old key. A late old delete can remove only that old key, while current generation bytes and metadata remain readable.

Controllable Fake S3 tests separate client rejection from delayed remote Delete application. They prove A/B/C physical-key inequality; A delete applying after C activation; applied and non-applied single-generation response loss; three-generation process replacement; B delete retry failure and reclaim; exact current Head/Get; and no target against C. Actual PostgreSQL 17.11 repeats these transitions and verifies the logical row plus three generation rows directly.

```text
npm ci                         PASS — npm 11.6.2, 451 added, 452 audited, 0 vulnerabilities
npm run typecheck              PASS
npm run lint                   PASS — zero warnings/errors
npm test                       PASS — 66 files/689 tests
npm run test:postgres          PASS — PostgreSQL 17.11, migrations 1–11, 1 file/22 tests
npm run build                  PASS — Next.js 16.3.0
git diff --check               PASS
Segment B 101-run              PASS — 1 targeted test, 101 complete executions
OMR 101-run                    PASS — 1 file/1 test, 101 permutations
frozen/99-code authority       PASS — 2 files/7 tests, six exact hashes, protected production diff 0
```

Code-checkpoint Actions run `32223628536`, quality job `95978822774`, succeeded at exact SHA `85e8913c7095caacee6a41661fe20485343b3124` with 66/689 and PostgreSQL 1/22. Vercel deployment `7mLtFthrEcGb3bwrmfmHCoRFws3U`, GitHub deployment `5977312411`, deployment status `17001152094`, and commit status `52486050259` succeeded; preview is `https://harmony-maker-9ar7u7xkx-ecctom1.vercel.app`. The containing four-file documentation-only descendant is `FINAL_HANDOFF_INCLUSIVE_REMOTE_HEAD` and is verified separately at its exact SHA after push.

```text
P1_RESAT_02_AMBIGUOUS_DELETE_REJECTION = CLOSED
P1_RESAT_02 = CLOSED
ADDITIONAL_NEW_P0 = 0
ADDITIONAL_NEW_P1 = 0
ADDITIONAL_NEW_P2 = 0
UNRESOLVED_P0 = 0
UNRESOLVED_P1 = 0
UNRESOLVED_P2 = 0
SEGMENT_D_RESATURATION_FINDINGS_CLOSED = YES
SEGMENT_D_ACCEPTED = YES
ULTRA_AUDIT_READY = YES
```

No Ultra, Step 11, real provider, corpus calibration, production live service, or physical-device work was started. Provider/corpus/live-service/device evidence remains external.

### Final authority ordering

The later-written **Segment D deployment contract freeze and final bounded acceptance audit** section is the final gate authority over the preceding chronological closure record: `P1_RESAT_02_F=NOT_APPLICABLE_PRE_PRODUCTION_LEGACY_PATH`, `SUPPORTED_P0=0`, `SUPPORTED_P1=0`, `SEGMENT_D_FINAL_SUPPORTED_PATH_AUDIT=COMPLETE`, `SEGMENT_D_GATE_FROZEN=YES`, `SEGMENT_D_ACCEPTED=YES`, and `ULTRA_AUDIT_READY=YES`.

## Ultra 통합 closure 최종 authority 부록

이 부록은 current gate state의 가장 최신 authority다. 위 Segment D 기록의 chronological evidence는 보존하지만 Ultra discovery가 supported P1을 확정했으므로 acceptance gate를 reopen한다. 불변 discovery authority는 commit `d81d7dfb3f749a78cb2ebac45b8319dd865598a8`이며, independent adjudication은 `P2-ULTRA-13`을 `P1-ULTRA-10`으로 재분류하여 최종 finding authority를 `10 P1 + 14 P2 + 7 TG`로 확정했다.

Closure code checkpoint는 `fac726f7f56f73ebaab24916f88b6da7aba5a910`이다. Canonical commit은 `843e911`(Wave 1), `6e28c62`(Wave 2), `1cd7877`(Wave 3)이며, additive hardening commit은 `b4251de`, `75cdbc1`, `bcd3e53`, `13b036f`, `7181f25`, `0bcd19d`, `8c9e56c`, `6cb3759`, `f3de247`, `661a966`, `7abdd12`, `fac726f`이다. Finding별 전체 authority는 [`implementation/ULTRA_CLOSURE_REPORT.md`](implementation/ULTRA_CLOSURE_REPORT.md)에 기록했다.

```text
P1 = CLOSED 10/10
P2 = CLOSED 14/14
TG = CLOSED 7/7
TG_ULTRA_01 = CLOSED_TEST_GAP
TG_ULTRA_02 = CLOSED_FIX
TG_ULTRA_03 = CLOSED_FIX
TG_ULTRA_04 = CLOSED_FIX
TG_ULTRA_05 = CLOSED_FIX
TG_ULTRA_06 = CLOSED_TEST_GAP
TG_ULTRA_07 = CLOSED_FIX
UNRESOLVED_SUPPORTED_P0 = 0
UNRESOLVED_SUPPORTED_P1 = 0
UNRESOLVED_P2 = 0
UNRESOLVED_TG = 0
```

Migrations 1–11은 byte-unchanged이다. Additive inventory는 12 `share_moderation_lifecycle` (`68fae44f5fb02cbdf42bb0a4d510627a4a5b8b29b279378590ab41d776ed44d2`), 13 `omr_provider_delete_authority` (`d86e98a41a0e72f121e7bd12a89bbca7b8c7fa4578a9f09cec3a7778d7d3ccb5`), 14 `share_create_cross_session_recovery` (`bcb47b6c00099e24c215e829259def5e981f0e6757cc36e431f5f1b8f79f3140`)이다. Actual PostgreSQL 17 fresh `1 -> 14`를 통과했다.

```text
npm ci / typecheck / lint / build / git diff --check = PASS
npm test = PASS — 90 files / 882 tests
npm run test:postgres = PASS — PostgreSQL 17, 2 files / 35 tests
Segment B 101-run / OMR 101-run = PASS
required closure campaigns / Memory-PostgreSQL parity = PASS
frozen WAG v1.0.1 six hashes / 99-code registry = UNCHANGED
FROZEN_MUSICAL_AUTHORITY_CHANGED = NO
PROTECTED_PATH_DIFF = 0
```

Real OMR provider의 selection, credential, recognition accuracy, commercial pricing, refund, retention, deletion, idempotency/reconciliation contract, Dev `>=36`·sealed `>=24` rights-safe corpus, production-live PostgreSQL/S3, physical iPhone Safari, Kakao in-app browser, cybersecurity audit는 external remaining이며 PASS가 아니다. Containing documentation SHA와 exact-SHA GitHub Actions/Vercel Preview identifier는 해당 commit을 생성·push한 뒤에만 제공한다.

```text
ULTRA_CLOSURE_COMPLETE = YES
ULTRA_REAUDIT_READY = YES
ULTRA_ACCEPTED = NO
SEGMENT_D_ACCEPTED = NO
STEP_11_STARTED = NO
CYBER_SECURITY_AUDIT = NOT_PERFORMED
```
