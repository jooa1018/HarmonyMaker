# WAG v1.1 Implementation Evidence

> 문서 경로: `docs/implementation/WAG_v1.1_IMPLEMENTATION_EVIDENCE.md`
> 설계: `docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md` (M6)
> 기록일: 2026-11-30
> 상태: **구현·자동 검증 완료, 청취/브라우저 playback 수용은 product owner 대기** (WAG §30, 설계 Q4)

이 문서는 실제로 실행하고 확인한 것만 적는다. 실행하지 않은 것은 §7에 "미완/대기"로 따로 적는다.

---

# 1. 기준과 작업 상태

| 항목 | 값 |
|---|---|
| base commit | `29a5b94` (branch `codex/harmonymaker-source-boundary-v1`) |
| 작업 상태 | **base 위의 커밋되지 않은 working tree.** M0–M6의 모든 변경이 uncommitted이며 commit·stash·branch 변경·push는 하지 않았다 |
| 설계 문서 | 수정하지 않음 |
| `.github/workflows/runtime-closure.yml` | 수정하지 않음 (M4b는 §7) |
| `next-env.d.ts` | `next build`가 다시 쓴 뒤 원래 내용(sha256 `63b0cb4c…8d4`)으로 복원했고 `git status`에서 변경 없음으로 확인 |

---

# 2. 실행한 명령과 실제 결과

아래 결과는 repo root에서 실행한 실제 출력이다. `build`와 `regression`은 문구 정리(§6) 이전의 마지막 코드 수정 후 실행했고, 문구 정리는 contract md·`README_APPLY.md`·freeze manifest·`authority.test.ts`의 digest 상수와 이 문서만 바꿨다. `typecheck`, `lint`, `npm test`는 문구 정리 후에 다시 실행했고 결과는 같다(`npm test` 재실행은 87.32 s).

| 명령 | 결과 |
|---|---|
| `npm run typecheck` | exit 0 (`tsc --noEmit`, 오류 없음) |
| `npm run lint` | exit 0 (`eslint .`, 출력 없음) |
| `npm test` | exit 0 — **Test Files 132 passed \| 9 skipped (141), Tests 1364 passed \| 11 skipped (1375)**, 문구 정리 전 64.32 s, 후 87.32 s. skip은 기존 skip과 같은 9 files / 11 tests다 |
| `npm run build` | exit 0 (`next build`, 18 static pages 생성, 라우트 목록 정상 출력) |
| `npx vitest run src/grammar/regression` | exit 0 — 1 file, **11 tests passed** (5곡 × 5 voicing 회귀 수용 + golden + 결정성) |

테스트 수 변화: M0–M3 직후 131 files / 1350 tests → 이 작업 후 132 files / 1364 tests (신규 `project-transfer.test.ts` 12개, `product-core.test.ts` 1개, `phrase-planner-config.test.ts` 1개).

---

# 3. 버전 문자열과 frozen artifact digest

## 3.1 버전 (설계 §6.3)

| field | 값 |
|---|---|
| WAG semantic version | `1.1.0` |
| `grammarVersion` | `grammar-v1.1.0` |
| `plannerVersion` | `planner-v3-wag1-1-r1` |
| `activityPlannerVersion` | `activity-planner-v3-reachability-r1` |
| `anchorPlannerVersion` | `anchor-planner-v3-phrase-dp-r1` |
| `solverVersion` | `solver-v3-phrase-dp-r1` |
| `assemblerVersion` | `assembler-v3-conditioned-pair-r1` |
| `validatorVersion` | `validator-v3-lasi-nct-r1` |
| `metricsVersion` | `metrics-v3-lasi-nct-r1` |
| 불변 | `presetProfileVersion` `preset-profile-v2-b15-v0`, `diagnosticRegistryVersion` `diagnostic-registry-v3-wag1-v0`, `candidateProjectionVersion`, `editMaterializerVersion`, `domainSchemaVersion` 등 나머지 |

## 3.2 digest와 파일 sha256

`src/grammar/authority.test.ts`가 아래 6개 파일의 sha256을 읽어 검증한다(`npm test`에서 통과). 작성 시점에 `sha256sum`으로도 같은 값을 확인했다.

| 항목 | 값 | 크기 |
|---|---|---:|
| WAG config semantic digest (8개 WAG-owned digest 공통) | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` | — |
| config `src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json` sha256 | `ab5172d5d1e202fbd373bc68e75df2e4382b27fafcceb10aaa471528a4120b31` | 23092 B |
| contract `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md` sha256 | `259042ddb1591110cfd6b3823e4376cda448995d3925be69d7dcd9728025ba3c` | 123549 B |
| `README_APPLY.md` sha256 | `b06afa05652d8339fded625cf8938d11bb28abfd241029d9f19e9f9dfb686422` | 2171 B |
| `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.freeze.json` sha256 (`hm-wag-freeze-manifest-v6`) | `e3fccdfe445f077317487911361c2c5fd988676fc1c00b61209e98b2f7e24ea2` | 6694 B |
| diagnostic baseline sha256 (불변) | `0fa15cf0652e41b1509df0f8d140bfa165726a6799a83b19eed59b58dbbbab4c` | — |
| diagnostic extension sha256 (불변) | `4be25a0ae3cc28812b85da585e1ef6f0aa2f0ce5fc560e34177aa49eee06379b` | — |
| preset profile digest (불변) | `ae0fce2af71b10e7f387521b22fe737cb840f02881b95121761b2953154cd681` | — |
| full diagnostic registry digest (불변, 99 codes) | `0bdb9f5067cba55dad165d3679460a04f21e98b450a4624fa21eca1ffa3dcc77` | — |

세 hashed 문서는 LF 그대로이며(CR 0바이트, `.gitattributes` `-text`), digest는 각 파일의 마지막 수정 후 실제 바이트에서 계산했다(순서: contract → README_APPLY → freeze → test). config JSON은 변경하지 않았다.

`phrase-planner-config.ts`는 더 이상 JSON을 직접 import하지 않고 `loadFrozenWagAuthority().grammarConfig`를 읽는다. 따라서 위 config digest가 planner가 실제로 쓰는 값을 묶는다(`phrase-planner-config.test.ts`가 이를 단언).

---

# 4. 수용 기준 (설계 §1.2, §10.3) — 회귀 테스트 실측

`src/grammar/regression/wag-v1-1-regression.test.ts`, 5곡 × 5 voicing = 25 case, preset `standard`. 25개 case 모두 validator `valid=true`. 값은 테스트 하네스가 낸 raw 값이며 설계 Appendix B.5의 golden과 **정확히 일치**한다(golden 단언 통과; 비용 상수는 조정하지 않았다).

| # | 지표 | baseline (v1.0.1) | 목표 | 실측 (v1.1 엔진) | 판정 |
|---|---|---:|---:|---:|---|
| A1 | 2nd/7th share | 6.3% (69.5/1110) | ≤ 2.0% | 1.1% (12.5/1110) | 충족 |
| A2 | 3rd/6th share | 72.5% (805/1110) | ≥ 76.0% | 78.9% (876/1110) | 충족 |
| A3 | leap ≥5 while lead steps | 70 | ≤ 31 | 23 | 충족 |
| A4 | all leaps ≥5 | 119 | ≤ 71 | 53 | 충족 |
| A5 | harmony follows lead direction | 18.8% (167/890) | ≥ 45.0% | 52.0% (463/890) | 충족 |
| A6 | pair: <3 pitch classes share | 81.0% (256/316) | ≤ 20.0% | 18.0% (57/316) | 충족 |
| A7 | pair: parallel P8/P5 | 72.0% (85/118) | ≤ 10.0% | 6.0% (8/133) | 충족 |
| A8 | 다른 축 | — | §10.3 | tritone 3 (≤28), maxLeap 7 (≤9), held 140 (≤371), motion 1651 (≤1681), rests 3 (≤3), non-secondary hollow 96.5 (≤154), pooled hollow 218.5 (≤229.7), non-secondary final36 50 (≥49) · finalSmooth 45 (≥30), beats 1110 · moves 890 | 충족 |
| A9 | generated NCT invariant | — | 위반 0 | 위반 0 / NCT note 148 (lead-parallel 148, colour 0), 모든 case validator valid, off-chord 135.5/1110 (12.2% ≤ 20%) | 충족 |
| A10 | 결정성 | — | 101회 동일 | 회귀 25 case 2회 실행 JSON 동일; `segment-b.test.ts`와 NCT fixture(`wag-v1-1-fixtures.test.ts`)의 101회 실행 동일 테스트 통과 | 충족 |

비교 값: pooled non-secondary beats 792 / secondary 318, pair beats 316. 정보용 `full`: 3rd/6th 904.5, 2nd/7th 12, hollow 190.5, leaps≥5 53, NCT 180(lead-parallel 147, colour 33), pair doubled 54 / parallel 8 / joint moves 156 — Appendix B.5 golden과 일치.

이 표는 대리 지표(proxy)다. 청취 검증이 아니다(§7).

---

# 5. 구현 노트 (이전 구현자들이 보고한 발견; 이 문서가 독립 검증한 것은 아님)

1. `createWagFixtureInput`은 source를 normalize하기 전에 digest를 계산해서 비정수 onset 입력이 `SOURCE_REVISION_MISMATCH`로 실패했다. 이제 normalize 후 digest한다(설계 §10.2는 원인을 미확인으로 적었다).
2. `holdCount`/`holdDuration`(§7.4, "motion 0")은 한 phrase 안 인접한 sounding decision이 같은 MIDI인 연속으로 구현했다.
3. §2.4.4 / R8: 한 key의 음계 7음 중 하나라도 double accidental 이내로 철자할 수 없으면 그 key 전체에서 generated NCT를 끈다.
4. 예제 1의 d2 수치에는 phrase-final 항(`finalIndex`)이 포함돼 있으며 문서는 이를 명시하지 않았다.
5. `PlannerDecision`은 `index`/`range`/`chordSpanId`를 갖지 않고 호출자가 병렬 배열로 보관한다. 설계에 없는 planner export가 있다(`solveLayeredDp`, `runCandidateLayers`, `decisionTiming`, `classifyNct`, `RunPlan.candidateCounts`).
6. 측정 성능: 600-atom, 2 track, full preset 곡의 전체 파이프라인이 약 1.4 s (설계 §2.10은 추정만 했다).
7. fuzzing으로 찾은 기존 결함 두 가지 — base commit에도 있으며 **이 작업(M0–M6)에서 고치지 않았다**. 이후 (a)는 수정했고 (b)는 재현만 했다(§8). (b)는 그 뒤 §9에서 수정했다:
   - (a) preset simple에서 두 track을 배정한 다중 phrase 곡에서 phrase마다 다른 track이 선택될 수 있고, 그러면 단일 track marginal이 pipeline에서는 complete로 표시되지만 validator가 `H1_ROLE_MISSING`으로 거부해 생성이 막힌다(무작위 곡의 약 3%).
   - (b) pipeline의 marginal motion/leap 합은 phrase 경계를 넘어 계산되고 validator의 `independentStandaloneKey`는 phrase 안에서만 세므로, 동률 시 `CANDIDATE_ORDER_MISMATCH`가 날 수 있다(25-case 코퍼스에서는 관찰되지 않음).

---

# 6. M4–M6에서 한 변경 요약

- **Identity**: `algorithm-version-registry.ts`, `authority.ts`(config 경로·digest·`grammarVersion`·`WAG_VERSION_BINDINGS`), lifecycle `grammarRuleIds`(`WAG_V1_1_ROLE_PREVIEW`, `WAG_V1_1_SECTION_INTENSITY`), v1.0.1 config JSON 삭제, `.gitattributes` 갱신.
- **문구 정리(후속, 2026-11-30)**: 설계 §9 표만 적용했을 때 남았던 v1.0.1 시절 문구("selector", "rank tuple", "candidate family", `sourceColorPolicyOrdinal` 등)를 contract md에서 v1.1 표현으로 고쳤다. 새 규칙·숫자 변경 없음. `README_APPLY.md`의 검증 안내 문장은 존재하지 않는 v1.0.1 checksum 파일 대신 freeze manifest와 `authority.test.ts`를 가리키도록 고쳤다. contract md → README_APPLY → freeze manifest → `authority.test.ts` 순서로 digest를 다시 계산했고 §3.2의 값이 그 결과다. config JSON은 바이트 동일하다.
- **Spec**: `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md`를 설계 §9 표 행별로 개정. `README_APPLY.md`, freeze manifest v6, `README.md` 2행, handoff 두 문서의 머리 문단, `authority.test.ts` 갱신.
- **Migration (M5)**: `project-transfer.ts`의 `resetSupersededWagVariants`(알려진 superseded 값 `grammar-v1.0.1`만 reset, 나머지 불일치는 integrity 실패 유지). `workspace-controls.ts`는 anchor lock target을 `chord-tone` directive에만 만든다(planned-nct note는 solver PitchLock target으로 남음).
- **기존 테스트 기대값 변경**: `src/import/workspace/editor-contract.test.ts`의 "frozen public pre-editor proof" 테스트는 workspace history seal이 algorithm-version registry 전체를 덮기 때문에 registry bump로 실패했다. 기대 digest는 그대로 두고 그 proof가 생성된 시점의 registry(WAG 1.0.1 문자열)를 테스트 입력으로 고정했다. 설계 §10.1은 이 파일을 "유지 예상(unverified)"으로 적었고 그 예상은 틀렸다.
- **신규 테스트**: `src/product/project-transfer.test.ts`(실제 v1.0.1 export를 import → reset, diagnostic·discarded counts 4/1/1, 보존 필드 canonical 동일, 재export/import 멱등, `generateProjectVariant` 성공과 diagnostic 소멸, 미지 grammar version·손상 source 거부, 보존된 lock이 실현 불가능하면 정직한 block, `MemoryLocalProjectStore` 왕복), `product-core.test.ts`의 lock target 테스트, `phrase-planner-config.test.ts`의 authority 바인딩 테스트.

---

# 7. 미완 / 대기 (하지 않은 것)

- **브라우저 playback과 청취는 하지 않았다.** Lead/Upper/Lower mute·solo, held transition, NCT 포함 곡의 재생 확인(WAG §29 13번, 설계 M6)과 청취 서명은 **product owner acceptance 대기**다(WAG §30, 설계 Q4). 위 수용 표는 대리 지표다.
- **M4b CI pin은 대기**: commit SHA가 없어 `.github/workflows/runtime-closure.yml`을 바꾸지 않았다. 사용자가 M4 내용을 commit한 뒤 별도 commit으로 적용한다.
  - 현재: `git diff --exit-code 82c01d28a8e862ed96b48da8ab405589329a8553 -- docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.freeze.json src/grammar/worship-arrangement-grammar-v1.0.1.canonical.json`
  - 교체: `git diff --exit-code <M4 commit SHA> -- docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.freeze.json src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json`
- **`npm run test:postgres`는 실행하지 않았다.** 이번 변경은 서버 persistence 경로를 바꾸지 않는다고 설계가 밝혔지만 이 세션에서 확인하지 않았다.
- **commit 없음.** 모든 변경은 base `29a5b94` 위의 uncommitted working tree다.
- **실제 브라우저의 IndexedDB 경로는 실행하지 않았다.** 마이그레이션은 `importHarmonyProject`와 `MemoryLocalProjectStore`로만 검증했다. IndexedDB의 원본 bytes는 다음 save 때 덮어쓴다(설계 §8.3).
- **spec 문구**: 남은 "B1.5"·"selector"·"rank tuple"·"LEGAL_CONTINUATION" 표현은 역사적 서술(제목·부제, §0 선언 문단, §0.1 연구 head, §29.1, §29 끝 문단), 계보 명칭("B1.5형 Lead-coupled"), v1.0.1 출력 비교(Appendix C.2), 그리고 §7.2의 일반 명사 "note selector"뿐이다.
- **UI**: `WorkspaceClient.tsx`의 planned-nct 분기는 도달 불가 코드가 됐으나 UI 범위 밖이라 수정하지 않았다(설계 R10).
- 설계 Q1–Q3, Q5–Q7은 기본값으로 구현했고 Q4만 열려 있다.

---

# 8. 후속 수정 (2026-11-30): one-track 선택 결함 §5.7(a)

M0–M6 이후 별도 작업으로 §5.7(a)를 재현·수정했고 §5.7(b)는 재현만 했다. 여전히 base `29a5b94` 위의 uncommitted working tree이며 commit·push는 하지 않았다.

**재현.** `src/grammar/regression/single-track-selection.test.ts`. 코퍼스 곡 `stepwise-C`, voicing soprano+tenor, preset `simple`(effective `maxHarmonyTracks = 1`, phrase 2개)에서 수정 전 Intent role이 `track:h2=lower | track:h1=upper`였고, 두 one-track marginal이 모두 `complete`로 표시된 뒤 validator가 `WAG_V1_PARTIAL_REQUIRED_COVERAGE / H1_ROLE_MISSING` 2건으로 거부했다. 코퍼스 5곡 × 두 voicing 순서쌍 6개 = 30 case 중 9 case가 같은 방식으로 실패했다(수정 전 새 테스트 6개 전부 red 확인).

**원인.** (1) Intent가 one-track 선택에서 track을 phrase마다 독립적으로 골랐다. 그러면 어떤 one-harmony candidate도 모든 H1-required phrase에서 role을 갖지 못한다. (2) assembler(`pipeline.ts`)는 track이 role을 가진 phrase 안의 rest만 보고 `complete`를 붙였고, role이 없는 H1-required phrase를 보지 않았다. validator의 H1 coverage 규칙은 WAG §23.2와 일치하므로 바꾸지 않았다.

**수정.**

- `lifecycle.ts` `planWagIntent`: effective `maxHarmonyTracks = 1`이고 assigned track이 둘 이상이면 곡 전체에서 한 track만 role을 가진다. 고정 track은 가장 앞선 phrase의 placement-role IntentLock이 지정한 track, 없으면 role이 있는 첫 phrase의 승자 track이다. 이후 phrase는 그 track × role만 비교한다. 다른 track을 요구하는 placement-role lock은 `TRACK_ROLE_CONFLICT`로 block한다.
- `pipeline.ts`: one-track marginal은 그 track이 모든 H1-required phrase에서 role을 가질 때만 `complete`다. 아니면 `partial`이고 diagnostic details에 `missingPhraseCount`를 적는다(validator `H1_ROLE_MISSING`과 같은 규칙).
- contract `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md` §8.2에 single-track 고정 규칙 2행, §30 변경 이력 1행을 추가했다. version·config JSON·비용 상수는 바꾸지 않았다. digest chain(contract → `README_APPLY.md` → freeze manifest → `authority.test.ts`)을 다시 계산했고 §3.2 표가 그 결과다.

**결과.** 위 30 case 모두 한 track만 선택, result `complete`, validator `valid=true`. user cap 1인 `standard`도 같다. 서로 다른 track을 준 Intent plan(저장된 옛 plan 경로)은 marginal 둘 다 `partial`, result `partial`, validator `valid=true`다.

| 명령 | 결과 |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | exit 0 — Test Files 134 passed \| 9 skipped (143), Tests 1376 passed \| 11 skipped (1387), 185.81 s. 이 수정이 더한 것은 1 file / 6 tests이고, 나머지 증가분(1 file)은 같은 working tree에서 진행 중인 다른 작업의 `src/product/workspace-notices.test.ts`다 |
| `npx vitest run src/grammar` | exit 0 — 13 files, 290 tests (`wag-v1-1-regression.test.ts` golden 값 그대로 통과) |

**판단이 필요한 점.** WAG §30은 role mapping 변경에 version/config digest bump를 요구한다. 1.1.0이 아직 commit·배포되지 않았으므로 이 규칙을 1.1.0 안의 보정으로 넣고 version은 올리지 않았다. 고정 track은 첫 phrase 승자로 정하므로, 그 track이 뒤 phrase에서 rest가 많고 다른 track은 곡 전체를 덮을 수 있는 곡에서는 `partial`이 나올 수 있다(곡 전체를 보고 track을 고르는 규칙은 role mapping key 변경이라 넣지 않았다).

**§5.7(b)는 재현됨, 수정하지 않음.** `pipeline.ts`의 `marginalMetrics`는 `totalMotionSemitones`·`preferredLeapExcessSemitoneSum`을 phrase 경계를 넘어 합산하고 validator `independentStandaloneKey`는 같은 phrase 안에서만 합산한다. 같은 status의 marginal이 둘이고 pair가 없으며(실제로는 둘 다 `partial`) rest·hardOnly·preferredMiss bp가 같으면 두 순서가 갈려 `CANDIDATE_PROJECTION_INVALID / CANDIDATE_ORDER_MISMATCH`로 validation이 실패한다. 재현 입력(preset `standard`, key C major, phrase `[0,2],[2,4]`): measures `"E4:2 G4:2" | "F4:2 A4:2" | "C5:2 B4:2" | "G4:2 A3:2"`, chords `"Em@0 Gno3no5@2" | "F@0 Am@2" | "F@0 G@2" | "Gno3no5@0 F@2"`, `track:h1` C#4–Eb5, `track:h2` Bb3–G4(comfortable = hard). pipeline motion은 h1 3 / h2 7(경계 도약 5 포함), validator는 h1 3 / h2 2다. 좁은 음역과 단음 chord로 치우친 무작위 탐색 176회 중 5회(서로 다른 곡 3개)에서 발생했다. WAG §9.7은 phrase 경계를 ordinary leap continuity의 release/reentry 경계로 보므로 validator 쪽 계산이 계약에 가깝다.

---

# 9. 후속 수정 (2026-11-30): phrase 경계를 넘는 motion 합산 §5.7(b)

§8에서 재현만 한 §5.7(b)를 수정했다. 여전히 base `29a5b94` 위의 uncommitted working tree이며 commit·push는 하지 않았다.

**재현.** §8의 입력 그대로(`src/grammar/regression/phrase-boundary-ordering.test.ts`의 첫 테스트). 수정 전 실측: 두 one-track marginal 모두 `partial`, pair 없음, `localRestDurationBp` 3750 / 3750, hardOnly·preferredMiss bp 0 / 0, `preferredLeapExcessSemitoneSum` 0 / 0. `track:h2` 선은 `59 r 60 60 | 65 67 r r`(`|` = phrase 경계)이고 pipeline은 경계를 넘는 60→65(5)를 더해 `totalMotionSemitones` h1 3 / h2 7, validator는 h1 3 / h2 2. pipeline 순서는 `track:h1, track:h2, lead-only`, validator가 기대한 순서는 `track:h2, track:h1, lead-only`였고 결과는 `CANDIDATE_PROJECTION_INVALID / CANDIDATE_ORDER_MISMATCH`. §8에 적힌 숫자와 같다.

**원인과 규칙.** `pipeline.ts` `marginalMetrics`의 연속성 루프는 rest에서만 끊겼고 validator `independentStandaloneKey`는 같은 phrase 안의 연속 note만 셌다. 계약은 validator 쪽이다. §9.6은 rest 뒤 continuity를 reset하고, §9.7은 canonical phrase 경계를 그와 같은 release/reentry 경계로 정의하며, §13.1은 "continuous motion"과 "rest/reentry or canonical phrase reset"을 구분하고, §14.5는 phrase entry에 preferred knee를 적용하지 않는다(`preferredLeapExcessSemitoneSum`은 그 knee의 합이다). 따라서 §19.2의 6·7(그리고 §25.1의 max leap)은 **같은 phrase 안에서 연속한 sounding decision 사이에서만** 센다. rest와 phrase 경계가 모두 continuity를 끊는다. 계약 문구는 이 규칙을 이미 정하므로 바꾸지 않았다.

**Lock 예외(§9.7 둘째 문장).** 모든 lock kind(`src/domain/locks.ts`)는 `phraseId` 한 개에 묶이고, solver는 tie를 phrase 단위로만 만든다(`withTies(phraseEvents)`). validator의 `CONTINUOUS_HARD_LEAP`와 `edited-snapshot-validation.ts`의 hard leap 검사도 같은 phrase에서만 본다. §14.5가 적은 대로 v1.1에는 boundary sustain lock kind가 없으므로, 수정 후 pipeline과 validator는 어떤 lock이 있어도 경계 이동을 세지 않는다는 점에서 같다. 그런 lock kind를 추가하면 이 세 곳과 `marginalMetrics`를 함께 바꿔야 한다.

**수정.**

- `src/grammar/pipeline.ts` `marginalMetrics`: 연속성 루프가 rest뿐 아니라 `decision.phraseId`가 바뀔 때도 reset한다. 같은 루프의 `totalMotionSemitones`, `preferredLeapExcessSemitoneSum`, `maxLeapSemitones`, `longestRepeatedDirectedRelationRun`이 함께 바뀐다. 넷 다 비영구 `WagMarginalMetrics`이고, 저장되거나 다른 곳에서 읽히는 것은 없다(`h1Compare`가 6·7만 읽는다). validator는 바꾸지 않았다. §24의 독립성 때문에 공유 helper를 만들지 않았고, 두 구현은 새 테스트의 oracle과 sweep으로 묶었다.
- `src/grammar/pipeline.ts` `fullSongMetrics`: 주석만 추가했다. 영구 `FullSongMetrics.maxLeapSemitonesByTrack`는 §19.2 key가 아니므로 기존 규칙(rest에서만 reset)을 유지했다. 이 값은 `src/integrity/candidate-evidence.ts`(`maxLeapByTrack`)와 `src/integrity/edited-snapshot-validation.ts`가 같은 규칙으로 다시 계산하고 project load에서 exact 비교하므로 세 곳이 지금도 일치한다. 결과적으로 corpus의 one-track candidate 195개 중 21개에서 이 영구 값이 marginal `maxLeapSemitones`보다 크다(예: standard stepwise-C/alto1 12 대 7, standard hardMax 9). 이 영구 metric도 phrase 안으로 맞출지는 product owner 판단 사항이다(세 곳 동시 변경, 저장된 1.1.0 dev project의 metric 재계산 불일치 가능).
- 새 테스트 `src/grammar/regression/phrase-boundary-ordering.test.ts`(2 tests): (1) 위 재현 입력. validator valid, marginal 6·7이 phrase 안만 세는 oracle과 같음, 순서 `track:h2, track:h1, lead-only`, default = `track:h2`, `maxLeapSemitonesByTrack`은 그대로 5. (2) seed `20261130`, 40회 sweep. 좁은 음역(comfortable = hard), Lead 음 E4–A4, phrase 2–4개, Lead 자신의 pitch class 단음 chord(두 track이 같은 decision에서 rest하도록) 등으로 실패 모양에 치우친 입력이다. `CANDIDATE_ORDER_MISMATCH`가 0회여야 하고, 경계 이동을 세면 H1 순서가 뒤집히는 case가 1개 이상 있어야 한다(sweep이 무의미해지지 않도록).

**필드별 대조 (assembler `h1Compare`·`ordering` 대 validator `independentStandaloneKey`·`independentCandidateOrder`).** 6·7 외에는 불일치가 없다. status class(같음), LASI(validator 상수 0, pipeline은 통과한 marginal만 가짐), `localRestDurationBp`·`hardOnlyRangeDurationBp`·`preferredMissDurationBp`·`leadProximityDurationBp`(분모는 양쪽 다 Lead pitch + chord `ok`인 decision/event 전부, role 없는 phrase 포함. event와 decision은 1:1이다. 분자 규칙 같음, `preferredTessitura ?? comfortableRange` 같음, 반올림은 둘 다 `durationRate(...).valueBp ?? 0`), track ordinal(같음. 서로 다른 one-track candidate는 track이 달라 여기서 항상 갈리므로 role·digest tie-break에는 도달하지 않는다), candidate 정렬(status → preference → cardinality → track ordinal tuple → role tuple → digest, preferred = pair ?? 최선 marginal ?? expectation none일 때 lead-only)이 양쪽에서 같다. pair candidate는 하나뿐이고 항상 preference 0이다. `WagPairMetrics`(joint move·parallel)는 이미 같은 phrase와 인접을 요구하고 순서 입력이 아니다. 읽어서만 확인하고 재현하지 않은 별개 차이: `pairScreen`은 한 overlap decision이 자기 위치의 primary pulse 이상이면 통과시키고 validator `PAIR_PERCEPTIBILITY`는 overlap 합을 첫 phrase의 pulse와 비교한다. 6/8로 시작해 4/4·2/4 구간에서만 overlap이 1 이상 3/2 미만인 곡에서만 갈린다. 순서 문제가 아니라서 여기서는 고치지 않았고, §10에서 수정했다.

**결과.** 수정 전/후 실측:

| 대상 | 수정 전 | 수정 후 |
|---|---|---|
| 재현 테스트 | fail (`CANDIDATE_ORDER_MISMATCH`) | pass |
| sweep 40회 (seed 20261130, 3.5 s) | `CANDIDATE_ORDER_MISMATCH` 2회 (sweep-0, sweep-24; oracle이 경계 민감으로 판정한 2개와 같음) | 0회, 경계 민감 case 2개 유지 |
| 같은 생성기 계열 scratch sweep 200회 × 3 설정 (seed 20261130) | 16 / 10 / 4회 | 0 / 0 / 0회, 모든 case valid |
| comfortable < hard, standard와 full scratch sweep 200회 × 2 | (수정 후만 실행) | 모든 case valid |
| corpus 135 case (5곡 × voicing 9개 × standard·full·simple) | 모두 valid | 모두 valid. candidate 순서, default, H1/H2(`marginals`) 순서, candidate content·영구 metrics, validation이 수정 전과 같음 |

`wag-v1-1-regression.test.ts`의 golden 값은 바뀌지 않았다. golden은 `harness.ts`/`metrics.ts`가 solver 선에서 계산하고, 그 계측은 이미 같은 phrase 안만 센다. corpus에서 바뀐 것은 비영구 marginal metric뿐이다: `totalMotionSemitones` 119개, `preferredLeapExcessSemitoneSum` 15개, `maxLeapSemitones` 21개 값이 줄었고 `longestRepeatedDirectedRelationRun`은 0개다. scratch sweep·corpus 비교용 임시 테스트 파일은 실행 후 지웠다.

**버전.** 올리지 않았다. 1.1.0은 아직 commit·배포되지 않았고(§8과 같은 판단), 이번 수정은 영구 candidate content·metrics·digest를 바꾸지 않는다. project integrity는 candidate 순서나 H1 label을 다시 계산하지 않으므로 수정 전 엔진으로 저장한 dev project도 그대로 load된다. 바뀌는 것은 경계 민감 입력에서 candidate 순서·default·H1 label뿐이다. 이 수정 시점에 계약 md, `README_APPLY.md`, freeze manifest, config JSON은 바이트 동일했다(`sha256sum`으로 확인). 그 뒤 §10이 계약을 개정했으므로 §3.2의 현재 값은 §10의 결과다.

| 명령 | 결과 |
|---|---|
| `npx vitest run src/grammar/regression/phrase-boundary-ordering.test.ts` (수정 전) | exit 1 — 2 tests failed (위 표) |
| `npx vitest run src/grammar/regression/phrase-boundary-ordering.test.ts` (수정 후) | exit 0 — 2 tests passed |
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | exit 0 — Test Files 135 passed \| 9 skipped (144), Tests 1378 passed \| 11 skipped (1389), 176.53 s. §8 이후 증가분은 이 수정의 1 file / 2 tests다. `wag-v1-1-regression.test.ts` golden 포함 전부 통과 |

`npm run build`와 `npm run test:postgres`는 실행하지 않았다.

---

# 10. 후속 수정 (2026-11-30): pair overlap을 local primary pulse로 측정 (§18.3 9)

§9의 필드별 대조에서 적은 별개 차이를 고쳤다. 여전히 base `29a5b94` 위의 uncommitted working tree이며 commit·push는 하지 않았다.

**도달 가능성.** source model, repeat expansion(`expandRepeats`는 measure의 `time`·`duration`을 occurrence에 그대로 복사), atomization, `prepareWagLifecycle` 어디에도 meter 변경을 막는 검사가 없다. 두 pulse 함수(`lifecycle.ts` `primaryPulseAt`, `validator.ts` `primaryPulse`)는 모두 그 measure 자기 meter를 읽는다(4/4·2/4 → 1, 6/8 → 3/2). 따라서 6/8 ↔ 4/4·2/4 곡은 정상 경로로 assembler에 도달한다. 이를 만들려고 `src/grammar/regression/build-input.ts`와 `songs.ts`에 measure별 선택 meter(`meters?: ("4/4" | "2/4" | "6/8")[]`)를 추가했다. 지정하지 않으면 지금과 같은 `COMMON_TIME`, duration 4를 만든다(아래 corpus 비교가 바이트 동일).

**재현.** C major, phrase 하나 `[0,2]`, measure 0 = 6/8 Lead rest `r:3`(chord C), measure 1 = 4/4 `E4 F4:1/4 r:11/4`(chords `C@0 F@1`), voicing sop+tenor, preset `standard`. 수정 전 실측: 두 marginal 모두 `complete`. assembler는 E4 decision(1 = 4/4 pulse)으로 pair를 만들었고(overlap 5/4) validator는 5/4 < 첫 phrase의 6/8 pulse 3/2로 `GRAMMAR_BLOCKED / PAIR_PERCEPTIBILITY`를 냈다(assembly invalid).

**규칙.** §18.3 9를 "Upper·Lead·Lower가 모두 sounding인 decision d마다 `dur(d) / primaryPulseAt(d.start)`를 exact Fraction으로 더한 합이 1 이상"으로 명시했다. §24.3에 같은 규칙이라는 참조를 달았고 §30 변경 이력에 1행을 추가했다. §25.2의 "pair overlap duration"은 duration metric이라 바꾸지 않았다(`WagPairMetrics.overlapDuration`도 duration 그대로, 비영구).

- 단일 pulse 곡(4/4·2/4 섞임 포함)에서는 두 기존 구현과 같다. pulse가 p로 일정하면 assembler 조건 `(∃d: dur(d) ≥ p) ∨ Σdur ≥ p`는 앞 항이 뒤 항을 함의하므로 `Σdur ≥ p`이고, validator도 `Σdur ≥ p`, 새 규칙도 `Σdur/p ≥ 1`이다.
- assembler의 "한 decision이 자기 pulse 이상" 경우는 그 항 하나가 이미 1 이상이므로 새 규칙에 포함된다.
- overlap 집합이 같다. assembler는 두 track 모두 `selectedPitch`와 `leadPitch`가 있는 decision을 센다. validator는 한 track의 note event 중 다른 track에 같은 range의 note event가 있고 그 range의 atom pitch가 있는 것을 센다. event는 decision마다 같은 range로 하나이고, note ⟺ `selectedPitch`이며, range를 담는 atom이 decision의 atom(= `leadPitch`)이므로 같은 집합·같은 duration이다. validator가 upper가 아니라 key 순서의 첫 track을 도는 것은 합과 개수에 영향이 없다.
- 10(three-distinct decision ≥ 2)은 같은 집합에서 같은 `Set` 크기 판정이다(assembler는 strict order 위반 시 그 전에 reject하고, validator는 그 경우 `PAIR_STRICT_ORDER`를 따로 낸다).

**수정.** `src/grammar/pipeline.ts` `pairScreen`: `overlapMeetsPulse`와 첫 phrase pulse 비교를 지우고 `overlapPrimaryPulses` 합이 1 미만이면 reject. `src/grammar/validator.ts` pair 검사: overlap duration 합을 local pulse 합으로 바꾸고 1 미만이면 `PAIR_PERCEPTIBILITY`. 두 쪽은 각자의 pulse 함수를 쓰는 독립 구현이다(§24). version은 올리지 않았다(1.1.0 미배포, §8·§9와 같은 판단). 영구 candidate content·metrics·digest의 semantic은 바뀌지 않고, project integrity는 pair gate를 다시 판정하지 않으므로 저장된 dev project도 그대로 load된다.

**테스트.** `src/grammar/regression/pair-overlap-pulse.test.ts` 4개. 거부 쪽 validator 판정은 assembler가 만들지 않은 pair를 같은 두 marginal payload로 직접 만들어 `validateWagCandidate`로 확인한다.

| 테스트 | 수정 전 | 수정 후 |
|---|---|---|
| 재현(6/8 → 4/4, overlap 5/4 pulse) | fail: `GRAMMAR_BLOCKED:PAIR_PERCEPTIBILITY` | pass: pair 형성, validator valid, default = pair |
| 정확히 1 pulse(6/8 점8분 1/2 + 4/4 8분 1/2) | fail: pair 미형성 | pass: pair 형성, validator valid |
| 1 미만(1/2 + 7/16 = 15/16) | pass | pass: 양쪽 거부(`OPTIONAL_PAIR_LASI_REJECTED`, validator `PAIR_PERCEPTIBILITY`), marginal로 result `complete`·valid |
| 역순(4/4 → 6/8, overlap 1 quarter = 2/3 pulse) | fail: 양쪽이 pair 수용 | pass: 양쪽 거부, result `complete`·valid |

**행동 변화(meter가 바뀌는 곡만).** 임시 sweep(seed 4242, 300회, 3 measure, measure마다 4/4·2/4·6/8 무작위, rest 많음, standard/full)을 수정 전/후 실행해 case별로 비교했다. 차이는 다음 7개뿐이다.

- 수정 전 invalid였던 1개(6/8 시작, 4/4 overlap 5/4)는 이제 valid pair다.
- pair를 잃은 것 5개: 4/4·2/4로 시작해 6/8에서만 overlap 1 quarter(= 2/3 pulse).
- pair를 얻은 것 1개: 6/8 시작, 2/4에서 8분 두 개 = 정확히 1 pulse.

수정 후 assembly까지 간 275회는 모두 valid다. 나머지 25회는 모든 measure가 rest인 곡이라 harness가 Lead range를 만들지 못해 throw했다(엔진이 아니다). corpus 135 case(5곡 × voicing 9개 × standard·full·simple)는 §9 이후 dump와 바이트 동일했다(pair 36개, 모두 valid). `wag-v1-1-regression.test.ts` golden도 바뀌지 않았다. 임시 파일은 지웠다.

**§18.2·§18.3 gate별 대조 (assembler 대 validator).**

- §18.2 marginal perceptibility: solver `perceptible`(`pipeline.ts` ~590에서 사용)와 validator ~361 모두 "sounding decision/note event ≥ 2 또는 하나가 자기 위치 pulse 이상"이다. 같다. ~636의 marginal 없음 분기는 reason code만 남기고 candidate를 만들지 않으므로 validator 대응이 없다. §18.2의 user lock 예외(`USER_LOCKED_SHORT_EVENT`)는 양쪽 다 구현이 없다(서로는 같음).
- 1·2(marginal 통과): assembler는 두 marginal이 `complete`일 때만 pair를 만들고, validator는 pair 구성 marginal의 status를 다시 보지 않는다(각 candidate 검증과 dropout만 본다). assembler가 더 엄격하며 validation 실패 위험은 없다.
- 3(full trio): validator가 pair candidate에 모든 track 검사를 다시 하고, assembler는 같은 payload를 쓴다. 같다.
- 4·7(같은 payload, dropout): `immutableTrackProjectionEqual` 대 dropout projection 비교. 같다.
- 5(Upper > Lead > Lower): **다르고, 고치지 않았다.** assembler는 marginal의 첫 phrase role 이름(`WagMarginalAdmission.placementRole`)으로 모든 overlap decision을 검사한다. validator는 phrase별 role(`GENERATED_VOICE_CROSSING`)과 세 pitch 구별(`PAIR_STRICT_ORDER`)로 검사한다. role이 phrase마다 바뀌면 assembler만 거부한다. 실측: preset `full`, ode-G, voicing sop+sop(코퍼스 25 case 밖)에서 두 phrase의 role이 바뀌고 두 marginal이 `complete`인데, 30개 overlap decision 중 15개가 첫 phrase 이름 기준으로는 위반, phrase별 role 기준으로는 0개였다. 같은 두 marginal로 만든 pair를 validator는 진단 없이 통과시켰다. 즉 assembler가 계약상 유효한 pair를 버린다(validation 실패는 아니다). 고치려면 `pairScreen`이 decision별 `placementRole`로 upper/lower를 정하고 spread·parallel 계산도 그에 맞춰야 한다. pair 형성과 default가 바뀌는 pair gate 변경이라 판단에 맡긴다.
- 6(performer double booking): 같은 조건. 같다.
- 8(peer-dependent NCT): 구조상 같다(NCT는 자기 track chord-tone 이웃에만 의존, validator `PEER_ANCHOR_IN_MARGINAL`).
- 9: 이 절에서 수정. 10: 같다.

**계약 digest.** contract → `README_APPLY.md` → freeze manifest → `authority.test.ts` 순서로 다시 계산했고 §3.2 표가 그 결과다: contract `259042dd…ba3c`(123549 B), README_APPLY `b06afa05…6422`(2171 B), freeze `e3fccdfe…4ea2`(6694 B). config JSON은 바이트 동일(`ab5172d5…`)하다. 세 문서 모두 LF, CR 0바이트다.

| 명령 | 결과 |
|---|---|
| `npx vitest run src/grammar/regression/pair-overlap-pulse.test.ts` (수정 전 논리로 임시 복원) | exit 1 — 3 failed \| 1 passed (위 표) |
| `npx vitest run src/grammar/regression/pair-overlap-pulse.test.ts src/grammar/regression/phrase-boundary-ordering.test.ts` (수정 후) | exit 0 — 6 passed |
| `npx vitest run src/grammar/authority.test.ts` | exit 0 — 5 passed |
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | exit 0 — Test Files 136 passed \| 9 skipped (145), Tests 1382 passed \| 11 skipped (1393), 165.97 s. §9 이후 증가분은 이 수정의 1 file / 4 tests다. `authority.test.ts` 새 pin과 `wag-v1-1-regression.test.ts` golden 포함 전부 통과 |

`npm run build`와 `npm run test:postgres`는 실행하지 않았다.
