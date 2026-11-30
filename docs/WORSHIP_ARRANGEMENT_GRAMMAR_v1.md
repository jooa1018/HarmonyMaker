# HarmonyMaker — Worship Arrangement Grammar v1
## B1.5-Style Lead-Coupled Source-First Production Contract
### Frozen Implementation Contract — v1.1 amendment

> 문서 경로: `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md`  
> 문서 상태: **FROZEN FOR IMPLEMENTATION**  
> Grammar ID: `worship-arrangement-grammar-v1`  
> Semantic Version: `1.1.0`  
> AlgorithmVersionRegistry `grammarVersion`: `grammar-v1.1.0`  
> Canonical Grammar Config: `src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json`  
> Canonical Grammar Config Semantic Digest: `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f`  
> Preset Profile Version: `preset-profile-v2-b15-v0`  
> Preset Profile Semantic Digest: `ae0fce2af71b10e7f387521b22fe737cb840f02881b95121761b2953154cd681`  
> Diagnostic Baseline Semantic Digest: `96e396a1fdb97a9cc9eba2b21a20c709cd5a96285126bfba1a406cba2f42ef70`  
> Diagnostic Extension Semantic Digest: `aee570a5fc6110107979c40708ebb0b48f645e23853a0e75084854c2cd6ce794`  
> Full Diagnostic Registry Digest: `0bdb9f5067cba55dad165d3679460a04f21e98b450a4624fa21eca1ffa3dcc77`  
> 작성 기준일: 2026-08-13  
> 개정일: 2026-11-30 (v1.0.1 → v1.1.0, 설계 docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md)  
> 적용 모드: `worship-band-v1 / band-supported`

---

# 0. 최종 동결 선언

이 문서는 HarmonyMaker의 v0 production 보컬 하모니 문법을 구현 가능한 수준으로 완결한다.

```text
WORSHIP_ARRANGEMENT_GRAMMAR_V1_CONTRACT_COMPLETE = YES
WORSHIP_ARRANGEMENT_GRAMMAR_V1_FROZEN_FOR_IMPLEMENTATION = YES
V0_MUSICAL_STRATEGY = B1_5_STYLE_LEAD_COUPLED_CHORD_AWARE
ADDITIONAL_PREIMPLEMENTATION_LISTENING_REQUIRED = NO
B3_REQUIRED_FOR_V0 = NO
CONTROLLED_GENERATED_NCT_REQUIRED_FOR_V0 = NO
PHRASE_FINAL_REFINEMENT_REQUIRED_FOR_V0 = NO
KNOWN_LOCAL_QUALITY_LIMITATIONS_ACCEPTED_FOR_V0 = YES
SOL_ULTRA_ONE_SHOT_IMPLEMENTATION_CONTRACT_READY = YES
```

v1.1 amendment 선언(위 선언은 그대로 유지한다):

```text
V1_1_PHRASE_PLANNING = REQUIRED
V1_1_CONTROLLED_GENERATED_NCT = LEAD_PARALLEL_ALL_PRESETS + COLOUR_PARALLEL_FULL_ONLY
V1_1_PHRASE_FINAL_REFINEMENT = SOFT_COST
V1_1_SECOND_VOICE = UPPER_PRIMARY_LOWER_CONDITIONED_SINGLE_LINE
```

이 선언은 다음을 뜻한다.

1. 연구 단계에서 선택된 B1.5형 방향을 production 도메인 계약으로 번역한다.
2. PR #7 연구 코드를 그대로 병합하거나 두 번째 domain authority로 만들지 않는다.
3. Step 4에서 멈추는 계약이 아니다. 이 계약을 기준으로 남은 Intent, Activity, Anchor, Solver, Assembler, Validator, UI, playback/export 및 제품 통합을 끝까지 구현할 수 있다.
4. 구현 중 더 좋아 보인다는 이유만으로 v1.1이 명시한 범위 밖에서 B3, 생성 NCT, stable color, expressive rerank 또는 새 grammar를 발명하지 않는다.
5. 진짜 P0 모순이 아닌 이상 이 문서를 구현 단계에서 재설계하지 않는다.

## 0.1 기준선

정본 제품/domain 기준선:

```text
repository = jooa1018/HarmonyMaker
product spec = docs/HARMONYMAKER_SPEC_v3.1.5.md
accepted Step 0–3 branch = codex/bootstrap-step0-1
accepted Step 0–3 head = 04bf71835daa712b077f245b4337a68e96f3d4ee
```

연구 증거:

```text
rc.7 review evidence head = f67a456a38a3071b0f7955a6764376cd6d6f9a37
post-rc.7 B1.5 research head = 79dec6efbb555d2dad074b0a29ada600c4051c1b
```

연구 문서 우선순위:

```text
HarmonyMaker_Post_RC7_Design_Amendment_v1_1.md
> HarmonyMaker_Post_RC7_Design_Amendment_v1.md
> HarmonyMaker_Post_RC7_Grammar_Redesign_Report.md
```

단, 위 연구 문서는 이 문서가 채택한 조항의 근거이며 제품/domain 정본을 자동으로 대체하지 않는다.

v1.1 amendment 기준선:

```text
v1.1 base commit = 29a5b94 (branch codex/harmonymaker-source-boundary-v1)
v1.1 design document = docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md
```

v1.1 amendment(WAG semantic version `1.0.1` → `1.1.0`)는 위 설계 문서가 제안한 변경을 이 문서에 반영한 것이다. 설계 단계 측정 증거 요약은 다음과 같다. 측정 대상은 Appendix B의 5곡 × 5 voicing, preset `standard`이고 metric 정의는 설계 문서 §10.3이다. baseline은 v1.0.1 엔진의 실제 출력이고 v1.1 값은 설계 알고리즘을 그대로 옮긴 scratch prototype의 측정이다. 청취 검증이 아니라 대리 지표(proxy)다.

| # | 지표 | baseline (v1.0.1) | v1.1 측정값 |
|---|---|---:|---:|
| A1 | 2nd/7th share of sounding time | 6.3% (69.5/1110) | 1.1% (12.5/1110) |
| A2 | 3rd/6th share | 72.5% (805/1110) | 78.9% (876/1110) |
| A3 | leap ≥5 while lead steps | 70 | 23 |
| A4 | all leaps ≥5 | 119 | 53 |
| A5 | harmony follows lead direction | 18.8% (167/890) | 52.0% (463/890) |
| A6 | pair: <3 pitch classes share | 81.0% (256/316) | 18.0% (57/316) |
| A7 | pair: parallel P8/P5 between harmonies | 72.0% (85/118) | 6.0% (8/133) |
| A9 | generated NCT 중 invariant 위반 | — | 0 / 148 |

수용 기준은 §29.2다.

## 0.2 권위 우선순위

충돌 시 다음 순서를 적용한다.

1. `HARMONYMAKER_SPEC_v3.1.5.md`의 source, exact time, performer, lifecycle, lock, digest, failure honesty 및 canonical-domain hard invariant
2. 이 문서의 WAG-specific 음악 결정, Activity/Anchor 실현, phrase DP planner(§14), LASI/LASC 및 pair-selection 조항
3. 이 문서와 함께 동결된 canonical JSON config
4. 명시적으로 채택된 post-rc.7 handoff 결정
5. v1.1 → v1 → original redesign report의 연구 설명
6. PR #7 코드와 rc.7 코드는 테스트/증거 참고자료일 뿐 authority가 아님

제품 spec과 이 문서 사이에 실제 모순이 발견되면 구현자가 임의로 한쪽을 재해석하지 않는다. 충돌 영역만 `BLOCKED_CONTRACT_CONTRADICTION`으로 격리하고, 독립적으로 안전한 구현은 계속한다.

---

# 1. 제품 목적과 규범어

HarmonyMaker는 다음 입력을 받는다.

- authoritative Source Lead melody;
- 사용자가 확인한 Source chord;
- song section 및 phrase;
- 실제 보컬리스트의 `hardRange`, `comfortableRange`, `preferredTessitura`;
- preset, track plan, performer assignment 및 lock.

그리고 최대 다음 성부를 결정적으로 생성한다.

```text
Lead
Upper
Lower
```

목표 사운드는 현대적인 band-supported worship/pop/ballad vocal harmony다.

이 문서의 `MUST`, `MUST NOT`, `SHOULD`, `SHOULD NOT`, `MAY`는 normative requirement다. 설명 문장과 예시는 normative 조항을 완화하지 않는다.

절대 원칙:

- Production runtime의 음표 결정에 generative AI를 사용하지 않는다.
- 같은 canonical input, algorithm version 및 config digest는 같은 semantic output을 만든다.
- 모든 음악 시간은 exact `Fraction`이다.
- Source chord를 재해석하거나 암묵적으로 고치지 않는다.
- 가짜 후보, 가짜 성공 또는 full stack에 의한 marginal 수리를 금지한다.

---

# 2. 핵심 용어

## 2.1 성부 용어

- **Lead:** 정본 Source Lead. 생성 track이 아니다.
- **Upper:** 해당 phrase에서 Lead보다 위에 배치된 하나의 generated harmony track.
- **Lower:** 해당 phrase에서 Lead보다 아래에 배치된 하나의 generated harmony track.
- **H1:** 실제 assignment에서 첫 번째 또는 유일하게 선택된 non-Lead voice. Upper로 고정되지 않는다.
- **H2:** 두 번째로 선택된 non-Lead voice. H1의 종속 chord filler가 아니라 peer standalone-capable line이다.
- **Independent harmony:** 실제 sounding pitch가 Lead와 다르고 Source chord 안에서 별도의 의미 있는 화성 관계를 갖는 generated note.
- **Lead-derived:** unison/octave doubling. v0 자동 생성 문법의 기본 independent harmony로 계산하지 않는다.
- **Marginal projection:** `Lead + Upper` 또는 `Lead + Lower`.
- **Full projection:** `Lead + Upper + Lower`.

`H1`과 `H2`는 설명용 operational label이다. Canonical identity는 `trackPlanId`, performer assignment 및 `placementRole`이다. H1/H2 문자열을 semantic ID나 digest의 독립 authority로 저장하지 않는다.

## 2.2 LASI와 LASC

**Lead-Anchored Subset Integrity (LASI)**는 machine-enforceable layer다.

- source/digest 일치;
- exact timing;
- assignment;
- hard range;
- Activity/Anchor 일치;
- Source chord legality;
- lock 준수;
- projection/dropout equivalence;
- 독립적인 구조 완결성;
- applicable crossing/collision rule;
- failure honesty.

**Lead-Anchored Subset Completeness (LASC)**는 제품/청취 layer다.

```text
Lead
Lead + Upper
Lead + Lower
Lead + Upper + Lower
```

각 projection이 band-supported 문맥에서 독립적으로 사용할 수 있어야 한다. Full trio는 나쁜 Upper 또는 Lower marginal을 수리할 수 없다.

Production runtime은 청취 승인 여부를 음표 선택 authority로 저장하지 않는다. Runtime은 다음을 분리한다.

```text
subsetHardValid
subsetStructurallyComplete
subsetPerceptibilityEligible
```

`subsetListeningAccepted`는 연구/field artifact에서만 존재할 수 있다.

## 2.3 Lead-coupled articulation

v0 기본 articulation은 다음이다.

```text
LEAD_SYLLABLE_COUPLED
+ CANONICAL_TRIGGERED_INTRA_SYLLABLE_PITCH_TRANSITION
```

의미:

- harmony syllable onset은 active 상태에서 Lead syllable onset과 일치한다.
- 새 lyric 또는 새 syllable을 발명하지 않는다.
- ordinary attack/rearticulation은 Lead articulation에서 파생한다.
- pitch trajectory는 Lead pitch와 별도로 선택할 수 있다.
- 자유로운 counter-rhythm 또는 discretionary melisma를 만들지 않는다.
- held Lead syllable 안에서도 canonical chord boundary에서는 harmony pitch를 바꿀 수 있다.

---

# 3. v0 범위와 명시적 비범위

## 3.1 v0에 포함

- phrase 단위 결정적 DP planning (§14);
- Lead chord-tone과 Lead Source-NCT의 구분;
- Source-chord-aware 3rd/6th preference;
- lead-parallel generated NCT (§11.5);
- full 전용 colour-parallel NCT;
- phrase-final soft refinement와 phrase 진입 soft continuity;
- upper-primary / lower-conditioned 두 번째 성부 (§18);
- direct Upper generation;
- direct Lower generation;
- performer hard/comfortable/preferred range authority;
- preferred/hard leap 분리;
- held-syllable chord-boundary adaptation;
- local hard-impossibility rest fallback;
- standalone-first, pair-second;
- LASI projection checks;
- complete/partial/blocked truth;
- deterministic IDs, digests, provenance, playback/export integration.

## 3.2 v0에서 동결하여 제외

다음은 코드에 hook이 존재하더라도 자동 생성 경로에서 비활성이다.

| 기능 | v0 상태 |
|---|---|
| B3-N whole-phrase planning | phrase DP planning: v1.1 included (K-best bank 제외) |
| B3-E expressive rerank | deferred |
| generated passing/neighbor/anticipation/suspension NCT | lead/colour-parallel passing·neighbour: v1.1 included; anticipation/suspension/escape: deferred |
| controlled vocal NCT vocabulary | v1.1 limited (§11.5) |
| stable non-resolving color extension family | deferred |
| phrase-final/cadence special refinement | v1.1 soft cost only |
| automatic gesture branches | deferred |
| generalized H2 joint search/refinement | v1.1 conditioned lower only; joint search deferred |
| learned runtime selection | prohibited |
| unconstrained trio optimization | prohibited |

Source chord에 명시된 suspension, omission, alteration, addition 및 extension은 deferred 기능이 아니다. 이는 Source authority이며 반드시 존중한다.

## 3.3 추가 연구 금지선

구현자는 다음 이유로 범위를 확대하지 않는다.

- 이론적으로 더 아름다울 수 있음;
- 기존 redesign 문서에 미래 hook이 있음;
- local output 하나가 완벽하지 않음;
- 모든 preset이 항상 서로 다른 음을 내지 않음;
- B3가 장기적으로 유망해 보임.

실제 완성된 제품 사용에서 구체적인 실패가 축적된 후에만 deferred backlog를 재검토한다.

---

# 4. Canonical input과 precondition

Grammar는 다음 resolved artifact만 읽는다.

```text
SongSourceDocument
PerformanceSequence
EffectiveChordTimeline
SourceLeadAtomization
SectionOccurrence / PhraseRegion
EffectiveArrangementConfig
PerformerProfile[]
VocalTrackPlan[]
PerformerTrackAssignment[]
stage-specific Locks
```

## 4.1 Source chord

- 오직 하나의 resolved `EffectiveChordTimeline`을 사용한다.
- Grammar, Anchor, Solver, Validator, accompaniment, render, export가 같은 timeline digest를 사용한다.
- `status="ok"`인 `PerformanceChordSpan`만 independent harmony candidate를 허용한다.
- `status="no-chord"`는 generated independent harmony rest를 강제한다.
- carry는 timeline resolver에서 이미 해결되어 있어야 한다.
- unconfirmed, failed, stale 또는 gap-blocked source는 upstream에서 blocking이다.

## 4.2 Source Lead atom

- `SourceLeadAtomization`은 Source, PerformanceSequence 및 EffectiveChordTimeline에서만 파생한다.
- Grammar/Solver local split은 persistent source atom이 아니다.
- 모든 decision은 정확히 하나의 canonical `TimelineAtom`과 chord span에 추적 가능해야 한다.
- SourceLeadAtomization digest mismatch는 blocking이다.

## 4.3 Performer

- `hardRange` 밖 pitch는 후보가 아니다.
- `comfortableRange` 밖이지만 hardRange 안인 pitch는 legal하나 강한 preference miss다.
- `preferredTessitura` 밖이지만 comfortableRange 안인 pitch는 legal하나 preference miss다.
- display name은 selection과 digest에 영향을 주지 않는다.
- Upper/Lower는 각각 실제 배정된 performer range에서 직접 생성한다.

## 4.4 Rights와 mode

- generation allowed use가 없는 source는 생성하지 않는다.
- Core runtime은 `worship-band-v1 / band-supported`만 허용한다.
- standalone-vocal profile은 이 grammar version의 runtime 입력이 아니다.

---

# 5. Version, config authority와 migration 계약

## 5.1 AlgorithmVersionRegistry exact values

Human-facing semantic version은 `1.1.0`이다. Persisted plan/result와 `AlgorithmVersionRegistry`가 저장하는 exact grammar value는 `grammar-v1.1.0`이다. 두 문자열을 혼용하지 않는다.

| Registry field | Frozen value |
|---|---|
| `domainSchemaVersion` | `9` |
| `digestCodecVersion` | `canonical-json-v1` |
| `chordParserVersion` | `chord-parser-v1` |
| `chordTimelineResolverVersion` | `chord-timeline-v1` |
| `performanceExpanderVersion` | `repeat-v1` |
| `sourceLeadAtomizerVersion` | `source-lead-atomizer-v1` |
| `presetProfileVersion` | `preset-profile-v2-b15-v0` |
| `candidateProjectionVersion` | `candidate-projection-v1` |
| `plannerVersion` | `planner-v3-wag1-1-r1` |
| `grammarVersion` | `grammar-v1.1.0` |
| `activityPlannerVersion` | `activity-planner-v3-reachability-r1` |
| `anchorPlannerVersion` | `anchor-planner-v3-phrase-dp-r1` |
| `solverVersion` | `solver-v3-phrase-dp-r1` |
| `assemblerVersion` | `assembler-v3-conditioned-pair-r1` |
| `validatorVersion` | `validator-v3-lasi-nct-r1` |
| `metricsVersion` | `metrics-v3-lasi-nct-r1` |
| `diagnosticRegistryVersion` | `diagnostic-registry-v3-wag1-v0` |
| `accompanimentVersion` | `accompaniment-v1` |
| `editMaterializerVersion` | `edit-materializer-v1` |
| `practiceShareCodecVersion` | `practice-share-v1` |
| `omrNormalizerVersion` | `omr-normalizer-v1` |
| `evidenceMappingVersion` | `evidence-mapping-v1` |

변경하지 않는 source/chord/atomization/candidate/accompaniment/edit/share/OMR version은 accepted Step 0–3 semantics를 보존한다는 뜻이다. 음악 선택을 바꾸는 WAG-owned downstream version은 명시적으로 갱신한다.

## 5.2 AlgorithmConfigDigestRegistry binding

WAG v1이 소유하는 아래 stage config field는 하나의 frozen canonical payload를 해시한다.

```text
WAG v1 config semantic digest
= 74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f
```

| Registry field | Exact value |
|---|---|
| `plannerConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| `grammarConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| `activityPlannerConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| `anchorPlannerConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| `solverConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| `assemblerConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| `validatorConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| `metricConfigDigest` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |

이 shared binding은 각 stage가 서로 다른 숨은 WAG config를 갖지 못하게 하고, payload 변경 시 Intent부터 validator/metrics까지 보수적으로 stale 처리한다. Stage ownership 자체를 합치는 것은 아니다.

다음 두 registry field는 WAG config digest를 복제하지 않는다.

- `diagnosticRegistryDigest`: full registry의 `semanticDigest({ registryVersion, entries })`로 별도 계산한다.
- `accompanimentConfigDigest`: accepted accompaniment config authority를 보존한다.

Version/config mismatch는 기존 `ALGORITHM_CONFIG_MISMATCH`로 block한다.

## 5.3 Diagnostic registry baseline + extension

Normative baseline:

```text
path = src/grammar/wag-v1-diagnostic-baseline.canonical.json
baseline definition count = 94
baseline semantic digest = 96e396a1fdb97a9cc9eba2b21a20c709cd5a96285126bfba1a406cba2f42ef70
baseline pretty-file sha256 = 0fa15cf0652e41b1509df0f8d140bfa165726a6799a83b19eed59b58dbbbab4c
```

Normative WAG extension:

```text
path = src/grammar/wag-v1-diagnostic-extension.canonical.json
extension definition count = 5
extension semantic digest = aee570a5fc6110107979c40708ebb0b48f645e23853a0e75084854c2cd6ce794
extension pretty-file sha256 = 4be25a0ae3cc28812b85da585e1ef6f0aa2f0ce5fc560e34177aa49eee06379b
target registryVersion = diagnostic-registry-v3-wag1-v0
```

Final registry authority:

```text
final definition count = 99
merge = exact 94-code baseline + exact 5-code extension
duplicate code = blocking package/config error
entries order = code lexical order using the canonical projector
full diagnosticRegistryDigest = 0bdb9f5067cba55dad165d3679460a04f21e98b450a4624fa21eca1ffa3dcc77
```

`src/grammar/wag-v1-diagnostic-baseline.canonical.json`은 accepted Step 0–3의 94개 `DiagnosticCode` 각각에 대해 `defaultSeverity`, `blocksGeneration`, `blocksComplete`, `scope`를 정확히 한 번 정의하는 새 정본이다. v3.1.5와 accepted code에는 code set과 projector만 있었고 per-code definition table은 없었으므로, 이 baseline은 존재하던 값을 “복원”했다고 주장하지 않는다. 이 문서 v1.0.1이 그 누락을 봉합하는 production definition authority다. 구현자는 더 이상 존재하지 않는 “existing definitions”를 추정하지 않는다.

`createDiagnosticRegistry()`에 넘기는 final `Record<DiagnosticCode, DiagnosticDefinition>`은 두 frozen artifact의 exact merge여야 한다. Severity만 보고 block boolean을 파생하거나 runtime context에 따라 boolean을 바꾸지 않는다. Candidate-local rejected diagnostic은 retained sibling의 result-level diagnostic으로 자동 승격하지 않으며, OMR/share/edit 같은 operation-local diagnostic은 canonical generation result에 자동 복사하지 않는다.

`blocksGeneration=false`인 diagnostic 하나만으로 `ArrangementGenerationResult.status="blocked"`를 만들 수 없다. Stage가 실제로 유효한 결과를 만들 수 없다면 같은 result scope에 `GRAMMAR_BLOCKED` 또는 그 실패를 정확히 나타내는 다른 `blocksGeneration=true` code를 함께 emit해야 한다. 반대로 candidate-local hard rejection은 retained legal sibling이 존재하는 한 result-level blocking diagnostic으로 승격하지 않는다.

Application startup과 CI는 final 99 entries로 full digest를 재계산하여 위 exact digest와 비교한다. 불일치는 `ALGORITHM_CONFIG_MISMATCH`로 block한다.

v1.1은 registry를 변경하지 않는다(99 codes, digest 불변).

## 5.4 Schema와 기존 artifact

- `SongSourceDocument.schemaVersion = 9`를 유지한다.
- `HarmonyProject.schemaVersion = 9`를 유지한다.
- 새 persistent lifecycle stage를 추가하지 않는다.
- 기존 rc.7 또는 research Plan/Candidate를 새 semantics로 migration하지 않는다.
- 기존 downstream artifact는 Intent부터 stale 처리하고 canonical source/chord/atomization에서 재생성한다.
- Source revision, OMR evidence, correction history, performer 및 assignment는 유효하면 그대로 보존한다.
- Research-only route와 artifact는 production dependency graph에서 제거하거나 명확히 격리한다.

v1.1(`grammar-v1.1.0`)의 migration 규칙(설계 문서 §8.3 요약):

- reset 대상은 variant의 `intentPlan.grammarVersion`이 **알려진 superseded 값**(`grammar-v1.0.1`)일 때만이다. project import/load 시 integrity 검증 전에 그런 variant를 `empty`로 reset한다. 그 밖의 불일치(위조·손상 포함)는 reset하지 않고 기존처럼 integrity 실패로 남는다(조용한 수리 금지).
- 보존: `source`, `chordTimelineState`, `sourceLeadAtomizationState`, `presetProfiles`, `performers`, `trackPlans`, `assignments`, `settings`, `locksByPreset`, `selectedPresetId`.
- 폐기: reset된 variant의 plan, candidate, OutputEdit, EditedSnapshot, `activeArrangement`, `lastBlockedAttempt`, 기존 diagnostics.
- reset된 variant는 diagnostic 하나를 가진다. code `ALGORITHM_CONFIG_MISMATCH`, severity `warning`, `details = { stage: "migration", reason: "WAG_AUTHORITY_SUPERSEDED", previousGrammarVersion, previousLifecycle, discardedCandidateCount, discardedOutputEditCount, discardedEditedSnapshotCount }`.
- 보존된 lock이 v1.1에서 실현 불가능하면 재생성은 owning stage에서 정직하게 block된다. lock을 자동 삭제하지 않는다.
- reset은 멱등이다. v1.0.1 artifact를 v1.1 의미로 변환하지 않는다.

## 5.5 v3.1.5에 대한 WAG-specific resolution

이 문서는 authoritative product/domain invariant를 바꾸지 않고 다음 미결정 WAG slot을 채운다.

1. `TWO_PART_PARALLEL`은 fixed-parallel interval이 아니라 B1.5형 Lead-coupled marginal grammar의 compatibility ID다.
2. `UNISON`은 generated unison이 아니라 `trackRoles=[]`인 Lead-only sentinel로 사용한다.
3. Activity attack cap은 Lead-coupled 한 track 10000 bp, 두 track 20000 bp를 허용하도록 profile v2에서 갱신한다.
4. generated NCT는 §11.5 범위만, Pad·suspension·expressive branch는 0개다.
5. top-3 diversity는 pitch K-best 또는 B3가 아니라 immutable voice-set siblings인 `Lead+H1`, `Lead+H2`, `Lead+Upper+Lower`로 충족한다. 존재하지 않는 sibling을 만들기 위해 marginal을 변형하지 않는다.
6. Intent→Activity→Anchor→Solver ownership은 유지하며, Activity가 exact rest/note participation을 결정하기 위해 chord-tone 후보의 non-persistent forward reachability(§9.2)를 실행할 수 있다.
7. v3.1.5 §14.5의 generic `CORE_PHRASE_SOLVER_LIMITS`는 WAG v1 자동 경로에서 비활성이다. `maxPitchCandidatesPerAnchorPerTrack`, `beamWidth`, `kBestPerTexture`, `maxSubphraseAnchors`는 별도 hidden solver config가 아니며 후보를 truncate하지 않는다. WAG v1.1은 exact candidate 격자 전체에 대한 phrase DP이며 truncation·beam·budget이 없다.

# 6. PresetProfileRegistry v2

새 profile은 sparse rc.7 attack ceiling이 accepted B1.5 full-phrase articulation을 막지 않도록 attack cap을 수정한다.

| preset | max active voices | attack cap | preferred leap | hard leap | generated suspension | source color tone | octave | rhythm | max role changes/section | sustain pulses |
|---|---:|---:|---:|---:|---|---|---|---:|---:|---:|
| simple | 2 | 10000 | 4 | 7 | no | 비용으로 deprioritized(§14.2) | no | 0 | 0 | 2 |
| standard | 3 | 20000 | 5 | 9 | no | eligible | no | 0 | 1 | 4 |
| full | 3 | 20000 | 7 | 12 | no | eligible | user-cap-dependent | 0 | 2 | 8 |

v1.1에서 `preferredMaxLeapSemitones`는 leap 비용의 knee(초과 semitone당 +2, §14.3)이고, `allowColorTones=false`는 color-role chord tone에 대한 비용(§14.2)이다. `hardMaxLeapSemitones`는 계속 hard prune이다(§14.3). preset profile 값과 digest는 변경하지 않는다.

정확한 profile registry projection은 다음이다.

```text
projectionSchema = hm-preset-profile-registry-v1
presetProfileVersion = preset-profile-v2-b15-v0
profiles order = [simple, standard, full]
presetProfileDigest = ae0fce2af71b10e7f387521b22fe737cb840f02881b95121761b2953154cd681
```

`profiles`는 위 canonical order의 array로 해시한다. Record insertion order, display label 또는 UI sort를 해시 authority로 사용하지 않는다. Exact semantic payload는 companion canonical JSON과 동일해야 한다.

`allowColorTones=false`는 Source chord의 explicit color tone을 삭제하거나 hard-illegal로 만들지 않는다. Simple에서는 color-role chord tone에 비용(§14.2)을 더해 non-color를 선호한다. 그러나 chord-aware 3rd/6th 관계와 Source sus/omit/alter authority를 거슬러 generic root/fifth를 강제하지 않는다.

## 6.1 Attack ratio 의미

```text
harmonyAttackRatio
= total Lead-coupled lyric-bearing attack/reentry count across generated tracks
  / Source Lead lyric-bearing attack count
```

- 한 track이 모든 Lead attack을 따라가면 `10000 bp`다.
- 두 track이 모두 따라가면 `20000 bp`다.
- held syllable 내부 canonical chord-boundary pitch transition은 새 lyric attack이 아니므로 numerator에 포함하지 않는다.
- 별도의 pitch-transition metric으로 측정할 수 있다.

## 6.2 사용되지 않는 profile field

`maxSustainPrimaryPulses`와 full의 octave allowance는 schema compatibility를 위해 유지된다. 자동 Pad, generated unison 또는 octave branch를 활성화하지 않는다. Exact user lock이 기존 domain hard rule 안에서 요구할 때만 사용한다.

# 7. Grammar adapter와 legacy texture compatibility

새 lifecycle stage를 만들지 않는다.

```text
Intent
→ Activity
→ Anchor
→ local Solver
→ standalone candidates
→ pair screen
→ Section/Song assembly
→ independent Validator
```

## 7.1 `TexturePatternId` compatibility

기존 TypeScript union을 유지하기 위해 v0는 두 identifier만 자동으로 선택한다.

| stored ID | v0 normative meaning |
|---|---|
| `UNISON` | Lead-only sentinel. Generated unison event를 뜻하지 않음. `trackRoles=[]`, Activity는 generated rest. |
| `TWO_PART_PARALLEL` | B1.5형 Lead-coupled, Source-chord-aware independent harmony. 이름의 `PARALLEL`은 fixed interval을 뜻하지 않으며, `TWO_PART`는 각 `Lead + one voice` marginal을 가리키는 compatibility ID다. 두 track이 같은 phrase에 있으면 upper는 standalone, lower는 upper에 조건화된다(§18.1). |

다음 ID는 자동 선택 금지다.

```text
UNISON_TO_SPLIT
ACCENT_BLOCK
SUSTAINED_PAD
SUSPENSION_RELEASE
```

해당 ID를 exact lock이 요구하되 v0 semantics로 충족할 수 없으면 조용히 대체하지 않고 existing `STAGE_LOCK_SCOPE_INVALID` 또는 `GRAMMAR_BLOCKED`로 block하고 stable reason detail을 기록한다.

## 7.2 Section Intent

`planSection()`은 section type으로 harmony를 임의로 sparse하게 만들지 않는다.

- effective harmony track 0개: Lead-only target.
- effective harmony track 1개 이상: supported Lead-sounding duration 전체에서 H1 participation을 기대한다.
- effective harmony track 2개: H2는 pair-valid할 때 선택 가능한 optional peer다.
- section label 또는 emotional guess는 harmony on/off authority가 아니다.

`SectionIntensityTarget`은 v0에서 quota 기반 note selector가 아니라 diagnostic target이다.

```text
0 harmony tracks:
  participation = 0
  divergence = 0
  exactlyTwo = 0
  exactlyThree = 0
  maxActiveVoiceCount = 1

1 harmony track:
  participation = 10000
  divergence = 10000
  exactlyTwo = 10000
  exactlyThree = 0
  maxActiveVoiceCount = 2

2 harmony tracks:
  participation = 10000
  divergence = 10000
  exactlyTwo = 0
  exactlyThree = 10000
  maxActiveVoiceCount = 3
```

Local rest fallback, N.C. 및 hard constraint 때문에 실제 metric이 target보다 낮을 수 있다. Underfill은 진단하되 가짜 note로 채우지 않는다.

`maxHarmonyAttackRatioBp = effectiveConfig.maxHarmonyAttackRatioBp`다.

`registerSpreadRange`의 단위는 sounding semitone spread다. Harmony track 0개이면 `[0, 0]`이다. 1개 이상이면 baseline-eligible decision마다 current Source chord tone을 actual performer hardRange 안에서 strict placement로 실현한 모든 local combination의 spread를 계산하고, continuity/leap/lock을 적용하기 전의 전체 feasible set에서 `[minimum, maximum]`을 얻는다. Evaluable combination이 0개면 `[0, 0]`이다. 이 값은 diagnostic target이며 note selection authority가 아니다. 임의의 성별/파트명 고정 음역을 사용하지 않는다.

## 7.3 Phrase Intent

Independent harmony가 기대되는 phrase:

```text
textureId = TWO_PART_PARALLEL
lyricPolicy = same-lyrics
splitDirective = undefined
trackRoles = selected actual track-role mapping
cadencePolicy = authoritative spec의 deterministic derivation
```

Lead-only가 정당한 phrase:

```text
textureId = UNISON
trackRoles = []
```

`UNISON` 상태에서 generated track에 unison note를 만들지 않는다.

---

# 8. Track와 placement-role 선택

## 8.1 원칙

- H1은 Upper로 고정하지 않는다.
- 한 performer만 있으면 Upper와 Lower role hypothesis를 모두 실제 range로 평가한다.
- 두 performer가 있으면 가능한 one-to-one mapping을 평가한다.
- duplicate Upper 또는 duplicate Lower는 v0에서 자동 허용하지 않는다.
- 역할은 phrase boundary에서만 바뀔 수 있다.
- section의 role-change count는 preset hard cap을 넘지 않는다.

## 8.2 `previewMarginalRoleFeasibility`

Intent stage는 exact note나 `ChordToneSpec`을 저장하지 않으면서 역할 선택을 위해 standalone phrase planner preview(§14, IntentLock만)를 실행한다. 이 preview는 `IntentLock[]`까지만 읽으며, 뒤 단계 lock을 미리 import하지 않는다.

각 candidate mapping에 대해 phrase performance order로 다음 tuple을 계산한다.

```text
1. blockingDecisionCount
2. localRestDurationBp
3. hardOnlyRangeDurationBp
4. preferredMissDurationBp
5. standalonePlanCostSum
6. roleChangeCount
7. canonicalTrackRoleTuple
```

낮은 tuple이 우선한다.

- `standalonePlanCostSum`은 그 phrase에서 모든 (track, role) 쌍의 standalone run cost(§14.6) 합이다. preview는 pair conditioning(§14.4)을 쓰지 않고, entry y는 이전 phrase 승자 mapping의 같은 track preview 경로 마지막 음이다(§14.5).
- `blockingDecisionCount > 0`인 mapping은 eligible하지 않다.
- Duration projection은 exact Fraction에서 deterministic basis points로 변환한다.
- display name, input array order, object insertion order는 tuple에 들어가지 않는다.
- 한 track만 선택하는 경우(effective `maxHarmonyTracks = 1`: Simple, 또는 user cap이 1인 Standard/Full)에는 enabled assigned track × feasible role을 비교한다.
- 한 track만 선택하고 enabled assigned track이 둘 이상이면 곡 전체에서 같은 track 하나만 role을 가진다(single-track 고정). 고정 track은 phrase performance order로 가장 앞선 phrase의 placement-role `IntentLock`이 지정한 track(같은 phrase에 여럿이면 canonical track ordinal이 가장 낮은 track)이고, 그런 lock이 없으면 `trackRoles`가 비어 있지 않은 첫 phrase의 승자 mapping track이다. 고정된 뒤의 모든 phrase는 그 track × feasible role만 비교한다. phrase마다 track이 바뀌면 어떤 one-harmony candidate도 모든 H1-required phrase에서 role을 갖지 못해 §23.2의 complete가 될 수 없기 때문이다. 고정 track이 아닌 track을 요구하는 placement-role lock은 그 phrase의 eligible mapping을 0개로 만들고 `TRACK_ROLE_CONFLICT`로 block한다.
- Standard/Full에서 두 track을 선택하면 `{Upper, Lower}` bijection만 비교한다.
- 이전 phrase role은 persisted previous PhraseIntent에서만 읽는다.
- Preview가 계산한 pitch/tone/rest path는 persistent Intent 의미가 아니며 저장하지 않는다.

Persistent semantic authority는 최종 `PhraseArrangementIntent.trackRoles`다.

## 8.3 Preview parity와 downstream lock 경계

동일한 effective input과 동일 lock scope에서 preview recomputation key가 달라지면 구현 불일치다.

```text
same effective inputs
AND same IntentLock projection
AND recomputed preview key differs
→ WAG_V1_ROLE_PREVIEW_PARITY_MISMATCH
```

ActivityLock, AnchorLock 또는 SolverLock이 뒤 단계에서 합법적으로 eligibility를 바꾸는 것은 role-preview parity mismatch가 아니다. 각 stage는 자기 lock을 읽고 자기 stage input digest를 바꾼다. 불가능한 downstream lock은 해당 lock/stage diagnostic으로 정직하게 block한다.

# 9. Activity semantics

## 9.1 Baseline eligible grid

선택된 generated track은 phrase 안의 모든 baseline-eligible canonical Lead atom에서 independent harmony participation을 시도한다.

Baseline-eligible 조건:

1. Lead atom pitch가 존재한다.
2. 해당 exact range를 덮는 `EffectiveChordTimeline` span이 `ok`다.
3. phrase range 안이다.
4. Intent에서 해당 track-role이 active다.
5. track과 performer assignment가 유효하다.

Source Lead rest, explicit N.C., phrase 밖은 baseline rest다. Section type에 따라 임의로 첫 마디를 비우거나, verse라서 tail만 부르거나, 짧다는 이유로 sparse aesthetic branch를 만들지 않는다.

## 9.2 Activity-owned feasibility pass

Activity Planner는 `ActivityLock[]`을 적용한 뒤, 각 baseline-eligible decision의 rest 대 independent-note를 chord-tone 후보의 **forward reachability**로 결정한다. run 시작 이후 hard-leap 합법 경로로 도달 가능한 chord-tone pitch가 0개인 decision만 rest다.

track t, phrase p마다 decision을 phrase performance order로 순차 평가한다.

```text
R_prev = ∅ ; prevSounding = false
for decision d in phrase p (performance order):          -- lock 검사 순서는 v1.0.1 planWagActivity와 동일
  lock = activityLockFor(locks, p, t, d.range)            (상충 lock → STAGE_LOCK_SCOPE_INVALID, v1.0.1 그대로)
  if lock and lock.state ∉ {"rest","independent-note"}   → STAGE_LOCK_SCOPE_INVALID(UNSUPPORTED_WAG_V1_ACTIVITY), block
  if t has no role in p and lock?.state == "independent-note" → STAGE_LOCK_SCOPE_INVALID(INACTIVE_TRACK_SOUNDING), block
  if t has role in p and chordEligible(d) and lock?.state != "rest":
    C = chordToneCandidates(d, t)                         (§11.2·§13, NCT 제외)
    R = prevSounding ? { c ∈ C : ∃ r ∈ R_prev, |midi(c) − midi(r)| ≤ hardMaxLeap } : C
    if R == ∅:
      if lock?.state == "independent-note"               → STAGE_LOCK_SCOPE_INVALID(stage=activity, reason=LOCK_INDUCED_NO_LEGAL_CANDIDATE, lockId), block
      else                                                → rest + LocalRestDecisionEvidence, prevSounding=false
    else                                                  → independent-note, R_prev=R, prevSounding=true
  else                                                    → rest (evidence 없음), prevSounding=false
```

마지막 `else`는 v1.0.1과 같이 Lead rest, N.C., role 없음, rest lock을 모두 포함한다. v1.0.1에서 N.C. decision 위의 `independent-note` lock은 진단 없이 rest가 되며(lock은 consumed 처리), v1.1도 이 동작을 바꾸지 않는다(관찰된 기존 동작; 설계 문서 §12.1 R13).

- `LocalRestDecisionEvidence`: `reason="LOCAL_REST_HARD_IMPOSSIBILITY"`, `continuityState` = d 직전 상태(`continuous`이면 hard-leap 도달 불가, 아니면 정적 불가능), `hardLegalCandidateCount=0`(의미: **도달 가능한** hard-legal 후보 수), `sourceToneSpellingExclusionCount` = 철자 불가 tone 수. 타입 변경 없음.
- attack/release/reentry event 생성, span coalesce, metrics는 v1.0.1 코드 그대로.
- phrase 경계에서 `R_prev`를 버린다(phrase 경계 hard leap 없음; soft entry 비용만, §14.5).
- 정리: run의 모든 decision에서 `R`이 비어 있지 않으므로 run 마지막 decision의 `R` 원소에서 역추적한 chord-tone-only 경로가 반드시 존재한다. 따라서 Anchor/Solver DP는 lock이 없으면 항상 feasible이다(§9.5 parity의 근거).
- 관찰: triad(인접 chord tone 간격 ≤ 5 semitone)와 hardMax ≥ 7이면 upper는 각 decision의 최고 후보, lower는 최저 후보끼리 항상 도달 가능하므로 reachability rest는 사실상 정적 불가능(range·placement)에서만 생긴다. 실제 dead end는 `Cno3no5` 같은 희소 chord에서만 재현된다(§27의 `hm-original-activity-hard-leap-dead-end-v0` 입력).

## 9.3 `VoiceActivitySpan`

- 동일 Activity state의 adjacent exact decision range를 maximal span으로 coalesce한다.
- `independent-note` span은 최소 하나의 hard-legal pitch가 존재하는 decision만 포함한다.
- rest range는 명시적 `rest` span이다.
- chord boundary는 Activity on/off boundary일 필요가 없지만 local decision boundary다.
- Activity는 pitch나 chord tone을 저장하지 않는다.
- ActivityLock exact boundary는 persistent source atom을 만들지 않는 stage-local split이다.

## 9.4 Attack event

- Lead syllable onset과 같은 위치: `attack`.
- generated rest 뒤의 Lead syllable onset: `reentry`.
- phrase end 또는 explicit Lead rest 진입: `release`.
- held syllable 내부 chord boundary: 새 lyric attack event를 만들지 않는다.
- 같은 syllable의 pitch transition은 Anchor/Solver/generated-event layer에서 표현한다.

## 9.5 Activity–Anchor parity

Anchor Planner는 Activity가 확정한 `independent-note` decision의 최대 연속열(run)마다 같은 effective input과 lock projection으로 feasibility parity를 검사한다.

```text
for each run R (Activity independent-note 최대 연속열):
  if any decision in R is not chord-eligible or the track has no role in R's phrase
      → WAG_V1_ACTIVITY_ANCHOR_FEASIBILITY_PARITY_MISMATCH (v1.0.1과 동일 조건)
  feasibleUnlocked = DP over R without AnchorLocks has finite cost     (§9.2 정리상 항상 true)
  feasibleLocked   = DP over R with AnchorLocks has finite cost
  if !feasibleUnlocked → WAG_V1_ACTIVITY_ANCHOR_FEASIBILITY_PARITY_MISMATCH (구현 결함)
  if  feasibleUnlocked && !feasibleLocked
      → STAGE_LOCK_SCOPE_INVALID { stage: "anchor", reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE",
                                   lockId: R 안의 첫 AnchorLock(position, 다음 lock id 사전순), trackPlanId, phraseId(location) }
```

AnchorLock 때문에 plan이 바뀌는 것(같은 run 다른 decision, 다음 phrase entry, 같은 phrase conditioned track)은 정상이다. parity 오류가 아니다.

## 9.6 Local rest와 continuity

- Rest는 ordinary pitch candidate와 경쟁하지 않는다.
- 하나라도 hard-legal pitch가 있으면 aesthetic 이유로 Rest를 선택할 수 없다.
- Rest 뒤에는 ordinary melodic continuity가 reset되고 다음 sounding note는 reentry다.
- exact range와 reason을 diagnostic/provenance에 기록한다.
- local fallback 자체는 candidate를 자동 `partial`로 만들지 않는다.
- 그러나 required H1 coverage 또는 perceptibility를 잃으면 candidate는 partial/rejected/blocked semantics를 따른다.

## 9.7 Phrase boundary

v0는 canonical `PhraseRegion` boundary를 ordinary leap continuity의 release/reentry boundary로 본다. Exact user lock이 boundary sustain을 요구하는 경우만 continuity를 유지한다.

- 새 pitch는 여전히 hardRange 안이어야 한다.
- phrase 진입 soft continuity 비용(§14.5)은 hard leap가 아니다.
- reentry register/distance는 soft diagnostic이다.
- lock으로 continuous sustain이면 `hardMaxLeapSemitones`를 그대로 적용한다.

# 10. Canonical local decision grid

Persistent 새 source atom을 만들지 않는다. Solver-local decision은 다음 canonical join에서 파생한다.

```ts
interface LocalHarmonyDecisionContext {
  readonly phraseId: string;
  readonly trackPlanId: string;
  readonly placementRole: "upper" | "lower";
  readonly sourceLeadAtomizationDigest: SemanticDigest;
  readonly leadAtomId: string;
  readonly exactRange: MusicalRange;
  readonly chordSpanId: string;
  readonly leadPitch: SpelledPitch;
  readonly trigger:
    | "LEAD_ATTACK"
    | "CANONICAL_CHORD_BOUNDARY"
    | "CANONICAL_PHRASE_BOUNDARY"
    | "CANONICAL_SECTION_BOUNDARY"
    | "STAGE_LOCK_BOUNDARY";
  readonly lyricOnset: boolean;
  readonly previousSoundingPitch?: SpelledPitch;
  readonly continuityState: "continuous" | "reentry" | "initial";
}
```

Decision boundary는 다음의 union이다.

- SourceLeadAtomization atom start;
- EffectiveChordTimeline boundary;
- phrase/section boundary;
- exact lock boundary.

generated NCT는 기존 decision 위에서만 생기며 새 boundary를 만들지 않는다. Solver decision grid는 Anchor decision grid와 같다(activity span 경계와 AnchorLock position을 포함한다). 동시에 여러 boundary가 겹치면 trigger priority는 `LEAD_ATTACK → CANONICAL_CHORD_BOUNDARY → CANONICAL_PHRASE_BOUNDARY → CANONICAL_SECTION_BOUNDARY → STAGE_LOCK_BOUNDARY`다. Trigger는 trace/classification이며 다른 canonical boundary kind를 지우는 음악 authority가 아니다.

Ordering:

```text
performanceMeasureIndex
→ exact offset Fraction
→ track canonicalOrdinal
→ placementRole ordinal (upper, lower)
→ leadAtom canonical ordinal
→ chordSpan canonical ordinal
```

---

# 11. Source chord candidate vocabulary

## 11.1 Candidate kind

```ts
type HarmonyCandidateKind =
  | "CHORD_TONE"
  | "LEAD_PARALLEL_NCT"
  | "COLOUR_PARALLEL_NCT"
  | "REST";
```

`REST`는 hard fallback이며 ordinary ranking sibling이 아니다.

## 11.2 Candidate source

Independent note candidate는 §11.5의 generated NCT를 제외하고 반드시 현재 `ParsedChord.tones`의 하나를 exact spelling으로 실현한다.

```text
ParsedChord tone
→ spelled pitch class
→ all octave realizations inside performer hardRange
→ strict Upper/Lower placement filter
→ hard leap/lock filter
→ phrase DP (§14)
```

Scale degree 또는 key-only diatonic note를 Source chord 밖에서 삽입하지 않는다. 유일한 예외는 §11.5의 generated NCT다.

## 11.3 Tone spelling

Normative constants:

```text
NATURAL_SEMITONE = C:0, D:2, E:4, F:5, G:7, A:9, B:11
MAJOR_SCALE_OFFSET = [0, 2, 4, 5, 7, 9, 11]
```

`ChordToneSpec tone`과 `ParsedChord.root`를 pitch class로 실현하는 exact formula:

```text
degreeClassIndex = (tone.degree - 1) mod 7
targetStep = root.step에서 degreeClassIndex만큼 diatonic letter advance
rootPc = mod12(NATURAL_SEMITONE[root.step] + root.alter)
targetPc = mod12(rootPc + MAJOR_SCALE_OFFSET[degreeClassIndex] + tone.alteration)
targetAlter = [-2, -1, 0, 1, 2] 중
              mod12(NATURAL_SEMITONE[targetStep] + value) = targetPc인 유일한 value
```

- `targetAlter`가 존재하면 `{ step: targetStep, alter: targetAlter }`가 유일한 `SpelledPitchClass`다.
- root spelling과 diatonic target letter를 보존하며 MIDI-equivalent enharmonic으로 임의 교체하지 않는다.
- `Alter` 범위 `-2..2` 안에 해가 없으면 그 tone은 `SOURCE_CHORD_TONE_SPELLING_UNREPRESENTABLE` reason으로 candidate enumeration에서 제외한다. 다른 exact Source chord tone은 계속 평가한다. 모든 tone이 제외되거나 다른 hard filter까지 합쳐 legal candidate가 0개이면 ordinary local rest/block 정책을 적용한다. 잘못된 enharmonic note를 만들지 않는다.
- octave enumeration은 hardRange와 valid MIDI/sounding range 안에서만 한다.
- 동일 semantic pitch candidate는 한 번만 남긴다.

## 11.4 Source sus/omit/alter/extension authority

- `no3` chord에서 third를 생성하지 않는다.
- sus chord에서 omitted third를 복원하지 않는다.
- explicit suspension tone은 source chord tone이다.
- explicit alteration을 natural tone으로 되돌리지 않는다.
- explicit add9/extension/color tone은 source chord tone이다.
- slash bass는 accompaniment bass authority다. Slash bass pitch class가 `ParsedChord.tones`에도 존재하지 않는 한 vocal candidate를 추가하지 않는다.

`allowColorTones=false`일 때 source color tone을 삭제하지 않는다. color-role chord tone에 §14.2의 비용(`4 · w_d`)을 더한다. Source chord에서 유일하게 합법적인 candidate이거나 다른 비용 항(§14.2, §14.3)이 우선하면 선택될 수 있다.

## 11.5 Generated NCT (v1.1)

generated NCT는 기존 decision 위에서만 생성되며 새 boundary를 만들지 않는다(§10). 허용되는 NCT는 이 절의 두 종류뿐이다. `LEAD_PARALLEL_NCT`(모든 preset)와 `COLOUR_PARALLEL_NCT`(`full` 전용)이다. anticipation, suspension, escape tone은 생성하지 않는다.

### 11.5.1 LEAD_PARALLEL_NCT

decision d(lead pitch `L`, `ℓ = midi(L)`, chord `K`, performer `P`)에서 다음을 **모두** 만족할 때만 생성한다.

1. lead pitch class가 `K`의 realized chord tone pitch class 어느 것과도 같지 않다(lead = Source-NCT, §12.3의 `LeadSourceNct` 판정과 같다).
2. decision 길이 ≤ 1 primary pulse (`compareFractions(rangeDuration(d), primaryPulseAt(d.start)) <= 0`).
3. d가 자기 run의 첫 decision도 마지막 decision도 아니다(run은 Activity가 확정한다, §14).
4. 이 track·position에 `anchor-chord-tone` AnchorLock이 없다.
5. preset의 `generatedNct.presetEnablement.<preset>.leadParallel === true` (세 preset 모두 true).

생성 pitch: generic g ∈ {3, 6} 각각에 대해

```text
σ        = +1 (upper) | −1 (lower)
t        = dia(L) + σ·(g − 1)             where dia(p) = p.octave·7 + stepOrdinal(p.step), C=0..B=6
step     = STEPS[t mod 7] ; octave = floor(t / 7)
alter    = keyAlter(key(d), step)         (§11.5.3)
x        = { step, alter, octave }
require  |midi(x) − ℓ| ∈ {3,4} (g=3) 또는 {8,9} (g=6)     -- 장·단 3/6도만, 증·감 제외, simple interval만
require  midi(x) in P.hardRange
require  pc(x) ∉ { pc(realized chord tones of K) }        -- chord tone이면 CHORD_TONE 후보로 이미 존재
require  x.step ∉ { step of realized chord tones of K }   -- letter clash(cross-relation) 금지
```

strict placement는 σ로 자동 충족된다. 결과 후보 수 ≤ 2.

### 11.5.2 COLOUR_PARALLEL_NCT (`full`만)

§11.5.1과 같되 조건 1을 "lead pitch class가 chord tone이다"로, 조건 5를 `generatedNct.presetEnablement.<preset>.colourParallel === true`(`full`만)로 바꾸고, 추가로 **onset이 strong이 아니어야** 한다(§14.1의 `S_d = 0`). 같은 decision에서 §11.5.1과 §11.5.2는 상호배타다(lead가 chord tone인지로 갈림).

### 11.5.3 Key-diatonic 철자

```text
key(d)   = source.sourceMeasures[occurrence(d).sourceMeasureId].key ?? source.defaultKey
scale    = major: [0,2,4,5,7,9,11] ; minor: [0,2,3,5,7,8,10] (natural minor)
for k in 0..6:
  stepK  = STEPS[(stepOrdinal(key.tonic.step) + k) mod 7]
  pcK    = mod12(NATURAL[key.tonic.step] + key.tonic.alter + scale[k])
  alterK = 유일한 a ∈ {−2..2} with mod12(NATURAL[stepK] + a) = pcK   (없으면 그 key에서 NCT 생성 안 함)
keyAlter(key, step) = alterK of the k with stepK = step
```

lead가 chromatic(key 밖)이어도 letter 진행 + key 철자로 구하고, semitone 조건(3/4, 8/9)에 맞지 않으면 버린다.

### 11.5.4 NCT 연결

NCT의 바로 앞·뒤 decision 후보는 `CHORD_TONE`이고, 각각과 **diatonic step**(`|Δmidi| ∈ {1,2}` 그리고 `|Δdia| = 1`)이어야 한다(§13 #6). 따라서 generated NCT는 같은 run 안에서 chord-tone 이웃 사이에서만 존재하고 NCT–NCT 인접은 없다.

---

# 12. 3rd/6th semantics

## 12.1 Vertical relation과 chord role 분리

`3rd/6th`는 Lead와 harmony의 generic diatonic vertical relation이다. `ChordToneSpec.role`과 같은 개념이 아니다.

```text
leadDiatonicIndex = lead.octave * 7 + stepOrdinal(lead.step)
harmonyDiatonicIndex = harmony.octave * 7 + stepOrdinal(harmony.step)
genericInterval = abs(harmonyDiatonicIndex - leadDiatonicIndex) + 1
simpleGenericClass = ((genericInterval - 1) mod 7) + 1
```

`simpleGenericClass ∈ {3, 6}`이면 3rd/6th relation이다. Compound 10th/13th 등도 같은 class로 포함한다.

## 12.2 Chord-aware condition

v1.1에서 chord-aware 3rd/6th는 family가 아니라 vertical 비용(§14.2) 결과다.

`CHORD_AWARE_THIRD_SIXTH`가 되려면 동시에 다음을 만족해야 한다.

1. harmony candidate가 exact current Source chord tone이다.
2. strict placement를 만족한다.
3. generic relation class가 3 또는 6이다.
4. 모든 hard filter를 통과한다.

단순 key diatonic third이지만 Source chord tone이 아니면 이 family가 아니다.

## 12.3 Lead chord-tone 여부

Lead sounding pitch class가 current `ParsedChord.tones` 중 하나와 같으면 `LeadChordTone`, 아니면 `LeadSourceNct`다.

Source Lead NCT는 입력 오류가 아니다. Generated harmony가 Source chord tone으로 계속되도록 local hierarchy를 바꾼다.

---

# 13. Hard filter

Pitch candidate는 ranking 전에 다음 순서로 hard-prune한다.

1. chord span `status="ok"` (아니면 decision 자체가 비eligible)
2. CHORD_TONE이면 exact Source chord tone; NCT면 §11.5 조건 전체
3. strict placement
4. performer hardRange
5. 같은 run 안 연속 decision 사이 `|Δmidi| ≤ hardMaxLeapSemitones`
6. NCT 연결: NCT의 바로 앞·뒤 decision 후보는 CHORD_TONE이고, 각각과 **diatonic step**(`|Δmidi| ∈ {1,2}` 그리고 `|Δdia| = 1`)
7. stage lock
8. canonical spelling 유효
9. semantic 중복 제거

Hard filter를 soft penalty로 바꾸지 않는다.

phrase 경계·rest 뒤(reentry)에는 5와 6을 적용하지 않는다(6은 run 내부에서만 의미가 있고 §11.5.1 조건 3이 run 첫/끝 NCT를 이미 금지한다).

## 13.1 Hard leap

```text
continuous motion:
  abs(candidateMidi - previousMidi) > hardMaxLeap
  → prune

rest/reentry or canonical phrase reset:
  hard leap prune를 적용하지 않음
  → hardRange는 계속 적용
  → reentry difficulty는 soft diagnostic
```

Tie 또는 same-pitch continuation의 leap는 0이다.

---

# 14. Exact phrase planner

v1.1 planner는 한 track의 한 phrase 안 연속 run마다, 모든 decision의 후보 격자 위에서 정수 비용 합이 최소인 경로를 backward DP로 정확히 구한다. 동률은 후보 ordinal의 사전식 순서로 끊는다(total order). Floating point, negative reward, random tie-break, 학습 요소를 금지한다. 후보 truncation, beam, search budget은 없다.

모든 비용 상수는 frozen WAG config의 `phrasePlanner`, `generatedNct`, `pairConditioning`에서 읽는다. 이 절의 표는 그 config 값이다. 모든 비용은 음이 아닌 정수이고, 합은 `Number.isSafeInteger`여야 한다(위반 시 throw = 구현 결함).

용어:

- **eligible decision**(track t): Lead atom pitch 존재, chord span `status="ok"`, Intent에서 t가 그 phrase의 role을 가짐.
- **sounding decision**: Activity가 `independent-note`인 decision.
- **run**: 같은 track, 같은 phrase에서 `previous.range.end == current.range.start`로 이어진 sounding decision의 최대 연속열. run은 phrase를 넘지 않는다.
- run의 첫 decision은 `initial`(phrase 첫 sounding) 또는 `reentry`; 나머지는 `continuous`.
- 한 phrase의 decision grid는 그 phrase의 모든 track에 공통이다. 따라서 두 track의 decision index가 1:1로 대응한다.

## 14.1 Decision weight

```text
D_d = 3  if dur(d) ≥ 2·pulse(d)
      2  if dur(d) ≥ pulse(d)
      1  otherwise                                   (exact Fraction 비교)
S_d = 1  if offset(d.start) ∈ strongOnsets(meter)   else 0
        strongOnsets: 4/4 → {0, 2}, 2/4 → {0}, 6/8 → {0, 3/2}   (quarter 단위 exact Fraction)
w_d = D_d + S_d                                      (1..4)
```

`pulse(d) = primaryPulseAt(prepared, d.range.start)` (4/4·2/4 → 1, 6/8 → 3/2; 그 외 meter는 기존대로 `UNSUPPORTED_BEAT_GROUPING`).

## 14.2 Node cost `N_d(x)`

`v = |midi(x) − ℓ|`, `g(x) = (|dia(x) − dia(L)| mod 7) + 1` (generic interval class).

| 항 | 조건 | 비용 |
|---|---|---|
| vertical | 항상 | `VERTICAL[v mod 12] · w_d`, `VERTICAL = [7, 13, 9, 0, 0, 5, 5, 5, 0, 0, 9, 13]` (index = P1/8ve, m2, M2, m3, M3, P4, TT, P5, m6, M6, m7, M7) |
| distance | `v > 12` | `3 · w_d` |
| distance | `10 ≤ v ≤ 12` | `2 · w_d` |
| range | `x ∉ P.comfortableRange` | `3 · w_d` |
| range | `x ∈ comfortable`, `P.preferredTessitura` 존재, `x ∉ preferred` | `1 · w_d` |
| source colour policy | CHORD_TONE, `tone.role = "color"`, `allowColorTones = false` (simple) | `4 · w_d` |
| NCT | LEAD_PARALLEL_NCT | `1` |
| NCT | COLOUR_PARALLEL_NCT | `2 + w_d` |
| phrase-final | d가 그 phrase에서 그 track의 마지막 sounding decision이고, `!(kind=CHORD_TONE ∧ g(x) ∈ {3,6})` | `4` |
| pair (§14.4) | conditioned track만 | §14.4 |

## 14.3 Transition cost `T_d(x → x')`

같은 run의 d → d+1. `m = |midi(x') − midi(x)|`, `δ = ℓ_{d+1} − ℓ_d`.

| 항 | 조건 | 비용 |
|---|---|---|
| hard leap | `m > hardMaxLeapSemitones` | infeasible (prune) |
| NCT 연결 | §13 #6 위반 | infeasible |
| base leap | 항상 | `LEAP[m]`, `LEAP = [0, 0, 0, 3, 4, 8, 11, 14, 18, 22, 27, 32, 38]` (index 0..12) |
| preferred knee | 항상 | `2 · max(0, m − preferredMaxLeapSemitones)` |
| step-lead leap | `1 ≤ \|δ\| ≤ 2` | `m ≥ 5 → 5`, `3 ≤ m ≤ 4 → 2`, else 0 |
| oblique | `m = 0 ∧ δ ≠ 0` | `1` |
| parallel perfect with lead | `m ≠ 0 ∧ δ ≠ 0 ∧ (\|x−ℓ_d\| mod 12) = (\|x'−ℓ_{d+1}\| mod 12) ∈ {0, 7}` | `6` |
| phrase-final approach | d+1이 phrase-final decision(§14.2 정의) | `m ≥ 5 → 6`, `3 ≤ m ≤ 4 → 2`, else 0 |
| pair (§14.4) | conditioned track만 | §14.4 |

`hardMaxLeapSemitones ≤ 12`(full 12)이므로 `LEAP`은 0..12로 충분하다. 13 이상은 run 안에서 발생하지 않는다.

## 14.4 Pair conditioning 항

conditioned(lower-role) track의 run을 계획할 때, 같은 index decision에서 upper-role track이 sounding이고 그 경로 pitch가 `y_d`이면 다음을 더한다. upper가 rest인 decision에는 pair 항이 없다.

| 항 | 위치 | 조건 | 비용 |
|---|---|---|---|
| same pitch class | node | `pc(x) = pc(y_d)` | `5 · w_d` |
| spacing | node | `\|midi(x) − midi(y_d)\| > 19` | `3 · w_d` |
| harmonic second | node | `\|midi(x) − midi(y_d)\| mod 12 ∈ {1, 11}` | `6 · w_d` |
| parallel unison/octave | transition | `m ≠ 0 ∧ y_{d+1} ≠ y_d ∧ (\|x−y_d\| mod 12) = (\|x'−y_{d+1}\| mod 12) = 0` | `14` |
| parallel fifth | transition | 같은 조건, 두 값 모두 `7` | `6` |

hard 제약은 추가하지 않는다. 두 track은 strict placement로 lead 양쪽에 있으므로 unison collision이 불가능하다(`LocalSelectionConstraints.collisionPitches`는 v1.1에서 삭제).

## 14.5 Phrase entry와 phrase-final

### Entry cost `E(x)` (soft continuity)

phrase p의 **첫 run**이 phrase 첫 decision에서 시작하고, 직전 decision(= 이전 phrase의 마지막 decision, `end == start`)이 같은 track에서 sounding이었으면, 그 pitch `y`에 대해

```text
e = |midi(x) − midi(y)|
E(x) = e ≤ 12 ? LEAP[e] : LEAP[12] + 4·(e − 12)
```

그 외(lead rest·N.C.·track rest가 사이에 있거나 이전 phrase에서 이 track이 role이 없음)는 `E = 0`. hard leap prune, preferred knee, step-lead surcharge는 entry에 적용하지 않는다. y는 stage별로 다르다. Intent preview는 이전 phrase의 승자 mapping preview 경로, Anchor는 Anchor 경로, Solver는 materialized 경로다.

### Phrase-final과 phrase 경계

- phrase-final: §14.2의 node 항(+4)과 §14.3의 approach 항(+2/+6). "3rd/6th chord tone, leap(≥5) 없이 도달"을 선호한다. hard가 아니다.
- phrase 진입: 위 soft entry. phrase 경계의 hard leap는 v1.0.1과 같이 적용하지 않는다(§9.7의 "boundary sustain lock"은 현재 코드에 해당 lock kind가 없으므로 v1.1에서도 해당 없음).
- 영향: Anchor/Solver에서 phrase p의 lock은 entry를 통해 p+1의 계획을 바꿀 수 있다. 이는 정상 divergence이며 parity 오류가 아니다(§9.5).

## 14.6 DP recurrence와 tie-break

### Run 단위 backward DP

run의 decision을 `s..e`, 각 decision 후보 리스트를 ord 순으로 `C_s..C_e`라 한다.

```text
J_e(x)  = N_e(x)
J_d(x)  = N_d(x) + min_{x' ∈ C_{d+1}, T_d(x→x') < ∞, J_{d+1}(x') < ∞} [ T_d(x→x') + J_{d+1}(x') ]
          동률이면 ord(x')가 가장 작은 x' 를 next_d(x)로 기록
          가능한 x'가 없으면 J_d(x) = ∞
start   = argmin_{x ∈ C_s, J_s(x) < ∞} [ E(x) + J_s(x) ] ; 동률이면 ord 최소
path    = start, next_s(start), next_{s+1}(...), ...
runCost = E(start) + J_s(start)
```

### Phrase와 song 순서

```text
for phrase p in canonical phrase order:
  tracks with role in p, ordered: upper-role track first, then lower-role track   (single-role phrase: 그 track만)
  for track t in that order:
    for run r of t in p (performance order):
      condition = (t is lower-role and the upper-role track has a role in p) ? upperPath(p) : none
      plan r with entry y (if first run and adjacency holds) and condition
```

Intent preview에는 condition이 없다(standalone). Activity에는 비용이 없다.

### Total order 증명 스케치

경로의 순서를 `(총비용, ord 수열의 사전식 순서)`로 정의한다. 비용은 Markov(인접 decision 쌍과 노드, 고정된 primary 선)이므로 backward DP의 최적부분구조가 성립하고, 같은 비용의 suffix 중 첫 원소 ord가 작은 쪽이 사전식으로 작다. 따라서 "동률이면 다음 ord 최소"를 매 단계 적용하면 전역적으로 (비용, 사전식) 최소 경로가 유일하게 선택된다. 후보 ord는 (kind, tone, pitch) 위의 total order이므로 결과는 입력 배열 순서·객체 삽입 순서와 무관하다.

### Solver octave DP와 parity의 동일성

Solver는 Anchor tone으로 각 decision 후보를 제한한 격자(§15.2)에서 같은 recurrence를 쓴다. 제한 격자의 후보는 원래 격자의 ord를 **그대로 유지**한다(재번호 금지). 그러면 Anchor의 최적 경로 P*는 제한 격자에 포함되고, 제한 격자의 최솟값은 P*의 비용과 같으며, (비용, 사전식) 최소도 P*이다. 따라서 PitchLock이 없으면 Solver 경로 = Anchor 경로가 정리로 보장되고, 다르면 구현 결함이다.

## 14.7 후보 ordinal (tie-break용 total order)

decision 안 후보를 다음 key로 오름차순 정렬하고 0-based index를 `ord`로 쓴다.

```text
1. kindOrdinal         CHORD_TONE=0, LEAD_PARALLEL_NCT=1, COLOUR_PARALLEL_NCT=2
2. leadDistance        |midi(x) − ℓ|
3. chordToneOrdinal    chordToneCanonicalOrdinal (NCT는 0)
4. midi
5. stepOrdinal (C=0..B=6)
6. alter
7. octave
```

(kind, tone, pitch)가 다르면 key가 다르므로 total order다. 같은 pitch를 두 source tone이 만드는 경우(예: degree 2와 9)는 두 후보가 남고 tone ordinal로 순서가 정해진다. Solver의 tone 제한(§15.2)도 tone 단위다. `chordToneCanonicalOrdinal`은 `ParsedChord.tones`를 `degree → alteration → role ordinal(root, third, fifth, seventh, color, suspension) → origin ordinal(root, quality, extension, addition, alteration, suspension)`로 정렬·중복 제거한 0-based index다. Parser의 원래 array order나 chord display symbol 문자열은 tie-break authority가 아니다.

# 15. Anchor와 Solver ownership

## 15.1 Anchor Planner

Anchor Planner가 phrase DP(§14)가 만든 semantic tone/NCT choice를 소유한다. `Activity = independent-note`인 exact decision에서만 directive를 만든다.

1. current AnchorLock을 적용한다.
2. full spelled-pitch candidate를 exact Source chord tones와 eligible generated NCT(§11.5)에서 enumerates한다.
3. 그 격자에서 phrase DP(§14.6)로 최소 비용 경로를 계산한다.
4. 경로의 chord-tone 노드의 `ChordToneSpec`을 `HarmonyAnchorDirective.kind="chord-tone".selectedTone`에 저장한다.
5. NCT 노드는 `planned-nct` directive + `NonChordTonePlan`으로 저장한다(값 규칙은 아래 표).
6. exact 경로 pitch와 `candidateKind`/`nodeCost`/`incomingTransitionCost`는 optional non-semantic `LocalHarmonyDecisionTrace`에 기록할 수 있다.
7. `PhraseAnchorPlan.nctPlans`는 그 phrase의 NCT plan들이다(정렬은 digest projection이 담당한다).

NCT 노드의 directive는 `{ kind: "planned-nct", id, trackPlanId, position, contextChordSpanId, nctPlanId }`다. `NonChordTonePlan`의 passing/neighbor 멤버는 `vocabulary: "lead-parallel" | "colour-parallel"`, `pitchClass: SpelledPitchClass`(Anchor가 소유하는 semantic tone), `leadIntervalClass: 3 | 6`(Lead에 대한 simple generic interval)을 필수로 가진다. anticipation과 suspension 멤버는 변경하지 않으며 v1.1은 생성하지 않는다. NCT plan 값 규칙:

| 필드 | 값 |
|---|---|
| `id` | `nctPlanId(preset, phraseOrdinal, trackOrdinal, position, kind)` (기존 id 함수) |
| `position` | NCT decision start |
| `contextChordSpanId` | NCT decision의 chord span |
| `targetChordSpanId` | resolution decision의 chord span |
| `preparationDirectiveId` / `resolutionDirectiveId` | 바로 앞 / 바로 뒤 decision의 chord-tone directive |
| `resolutionDeadline` | resolution decision start |
| `kind` | `sign(x − x_prev) == sign(x_next − x)` 이면 `passing`, 아니면 `neighbor` |
| `direction` | `x > x_prev ? "up" : "down"` |
| `vocabulary` | `lead-parallel` (§11.5.1) / `colour-parallel` (§11.5.2) |
| `pitchClass` | NCT pitch의 `{ step, alter }` |
| `leadIntervalClass` | g |

Anchor는 octave를 저장하지 않는다. NCT는 `pitchClass`와 `leadIntervalClass`로 semantic tone이 완전히 정해진다(simple interval, placement 방향이 octave를 유일하게 결정한다).

`anchor-chord-tone` lock은 exact current chord span의 legal `ChordToneSpec`만 선택할 수 있다. Deferred `anchor-planned-nct` 또는 automatic lead-derived behavior를 요구하면 v0 contract로 조용히 치환하지 않고 existing `STAGE_LOCK_SCOPE_INVALID` 또는 `GRAMMAR_BLOCKED`로 block하고 stable reason detail을 기록한다.

## 15.2 Solver

Solver(`solveWagLocally`)는 다음 순서로 동작한다.

1. decision grid = Anchor decision grid. activity span 경계와 AnchorLock position을 모두 포함한다(§10).
2. **재유도 parity**: §15.1의 Anchor 계획을 같은 입력(Activity, AnchorLock, PitchLock 없이)으로 다시 계산한다. 모든 sounding decision에서 재유도 노드와 persisted directive가 정확히 같아야 한다.
   - chord-tone directive ↔ CHORD_TONE 노드, `toneEqual(selectedTone, node.tone)`, `chordSpanId` 일치
   - planned-nct directive ↔ NCT 노드, plan의 `vocabulary`, `pitchClass`, `leadIntervalClass`, `kind`, `direction`, prep/resolution directive 위치 일치
   - 다르면 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH` (`details.reason = "ANCHOR_REDERIVATION_MISMATCH"`)
   - sounding decision에 directive가 없거나 rest decision에 directive가 있으면 같은 code (`reason = "ANCHOR_DIRECTIVE_MISSING"` / `"ANCHOR_ON_REST"`)
3. **octave 격자**: decision마다 후보를 directive로 제한한다(chord-tone: 같은 tone의 모든 octave 후보; planned-nct: 유일한 NCT pitch). ord는 원래 값 유지.
4. PitchLock(같은 phrase·track·decision start): locked pitch가 제한 후보 중 하나여야 한다. 아니면 `STAGE_LOCK_SCOPE_INVALID { stage: "solver", lockId, reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" }` (v1.0.1과 같은 reason). 맞으면 그 decision 후보를 그 pitch 하나로 제한.
5. DP(§14.6) — conditioned track은 같은 phrase upper-role track의 **Solver materialized 경로**를 y로, entry는 같은 track 이전 phrase의 materialized 마지막 음.
6. 제한 격자가 PitchLock 없이 infeasible → `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH(reason="ANCHOR_TONE_NOT_REALIZABLE")`. PitchLock이 있을 때만 infeasible → `STAGE_LOCK_SCOPE_INVALID(LOCK_INDUCED_NO_LEGAL_CANDIDATE, lockId=run 안 첫 PitchLock)`.
7. variant에 PitchLock이 하나도 없으면, 모든 track의 Solver 경로 pitch 수열 == 재유도 Anchor 경로 pitch 수열이어야 한다(§14.6 정리). 다르면 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH(reason="OCTAVE_PATH_DIVERGENCE")`.
8. event 생성: v1.0.1과 같되 NCT note는 `source: "planned-nct"`, `originDirectiveId` = planned-nct directive id. 모든 note(NCT 포함)에 `RealizedHarmonyAnchor` 정확히 1개. `withTies`는 그대로(NCT는 인접 음과 pitch가 다르므로 tie 불가).
9. `realizedPitchByAnchorLockId`, `findPitchAnchorConflicts`, unconsumed PitchLock 처리는 그대로.
10. `WagLocalSolverOutput.generatedNctPlanCount`는 실제 NCT plan 수다.

PitchLock은 tone을 바꿀 수 없다. 같은 run의 다른 decision octave, 다음 phrase entry, 같은 phrase conditioned track의 octave는 바뀔 수 있다(tone은 Anchor가 고정). v1.0.1에서도 PitchLock 이후 decision의 octave는 `previous` 변화로 바뀔 수 있었다.

`GEN_ANCHOR_LIMIT_EXCEEDED`와 `GEN_SEARCH_BUDGET_EXHAUSTED`는 계속 emit 금지다(후보 truncation, beam, search budget은 없다).

## 15.3 SolverLock

Exact `PitchLock`은 다음을 모두 만족할 때만 octave/materialization authority가 된다.

- locked pitch class가 Anchor `selectedTone`을 실현한다.
- exact Source chord tone이다.
- strict Upper/Lower placement를 지킨다.
- performer hardRange 안이다.
- continuous hard leap를 지킨다.
- same phrase/track/position scope다.

PitchLock은 Anchor tone을 re-tone할 수 없다. 같은 run의 octave와 다음 phrase entry, 같은 phrase conditioned track의 octave는 DP 결과로 바뀔 수 있다. 불일치하면 기존 `STAGE_LOCK_SCOPE_INVALID`로 block한다. `findPitchAnchorConflicts()` 같은 compatibility helper에 전달하는 `realizedPitchByAnchorLockId`는 valid PitchLock을 적용한 **최종 post-PitchLock pitch**로 채운다. 적용 전 planner 경로 pitch를 넣어 valid octave override를 conflict로 오판하지 않는다.

## 15.4 Replay 목적

Anchor에는 semantic tone authority를, Solver에는 actual octave pitch materialization을 남기면서 둘이 서로 다른 selection을 구현하는 것을 방지한다. Trace는 디버깅 artifact이며 candidate content digest에 들어가지 않는다.

# 16. Held syllable과 canonical chord-boundary transition

`SourceLeadAtomization`이 held Lead note를 chord boundary에서 나눈 경우 active harmony는 새 decision을 수행한다.

## 16.1 허용

- previous harmony pitch가 새 chord에도 legal하면 common-tone continuation candidate가 된다.
- legal하지 않으면 새 Source chord tone으로 바꿀 수 있다.
- hard leap, range 및 placement를 그대로 적용한다.
- 새 lyric/syllable을 만들지 않는다.
- split된 held decision 위에서도 §11.5 조건을 만족하면 NCT가 가능하다.

## 16.2 Event/lyric materialization

첫 syllable onset event:

```text
lyricTokenIds = canonical Lead lyric token IDs
```

같은 syllable 내부 chord-boundary continuation event:

```text
lyricTokenIds = []
meaning = continue previous vowel, no new lyric onset
```

- 같은 pitch이면 exact boundary/provenance를 보존한 tie/continuation으로 표현한다.
- 다른 pitch이면 서로 다른 note event다. 서로 다른 pitch를 tie로 연결하지 않는다.
- playback/render adapter는 lyric empty continuation을 새 음절로 발음하지 않는다.
- discretionary boundary가 없는 same-syllable melisma는 금지한다.

Canonical trigger는 pitch change를 허용할 뿐 강제하지 않는다.

---

# 17. Direct Upper와 Lower generation

## 17.1 Upper

- 실제 Upper role performer hardRange에서 octave를 직접 열거한다.
- 모든 selected pitch는 Lead보다 높다.
- Lower 후보를 만든 뒤 octave transpose하지 않는다.

## 17.2 Lower

- 실제 Lower role performer hardRange에서 octave를 직접 열거한다.
- 모든 selected pitch는 Lead보다 낮다.
- Upper 후보를 만든 뒤 아래로 transpose하지 않는다.
- Lower를 root/fifth filler로 취급하지 않는다.

## 17.3 One-singer assignment

실제 assigned harmony singer 한 명만 있으면 Upper와 Lower role hypothesis 중 best standalone result를 선택한다. 선택된 role이 H1이다.

## 17.4 Two-singer assignment

두 generated track이 선택되면 exact role mapping은 하나의 Upper와 하나의 Lower다. 조건화 순서는 phrase마다 `upper` role track이 primary, `lower` role track이 conditioned다(§18.1).

- 측정(standard, pair 2구성 × 5곡): upper-primary — doubled(<3 pitch class) 18.0%, harmony 간 평행 P8/P5 6.0%, conditioned 선 3/6 57.2%. 품질키 primary(rest·hardOnly·planCost 최소; 이 코퍼스에서는 대부분 lower가 이김) — doubled 22.9%(목표 초과), 평행 P8/P5 4.2%, conditioned 선 3/6 50.0%.
- 음악적 판단(청취 미검증): upper harmony는 melody 위 바깥 성부로 가장 잘 들리며, lower가 triad를 아래에서 완성하는 배치가 worship trio의 일반적 voicing이다.
- 영속 필드가 필요 없다. role은 Intent plan에 이미 있고 Anchor·Solver·validator가 같은 규칙으로 재현한다.
- role이 phrase마다 바뀌면(standard cap 1, full cap 2) 조건화 방향도 phrase마다 바뀐다. 각 track의 entry continuity는 자기 이전 phrase 선을 쓴다.

---

# 18. Standalone-first, pair-second

## 18.1 Marginal generation

두 track이 같은 phrase에 있으면 upper-role track은 다른 track을 보지 않고, lower-role track은 upper-role track의 확정 선을 비용 입력으로만 보고 생성한다(§14.4). 각 track은 variant당 하나의 선만 가진다.

```text
Lead + Upper → Upper marginal candidate
Lead + Lower → Lower marginal candidate
```

각 marginal은 다음을 독립 통과해야 한다.

- complete/approved partial structure;
- LASI hard validation;
- hard range/leap;
- Source chord respect;
- Activity/Anchor consistency;
- lyric/articulation legality;
- perceptibility;
- no peer-dependent provenance.

## 18.2 Perceptibility gate

자동 선택되는 line은 다음 중 하나를 만족해야 한다.

```text
A. sounding decision atom >= 2
OR
B. one sounding event duration >= 1 primary pulse
```

Exact user lock은 더 짧은 line을 요구할 수 있으나 provenance에 `USER_LOCKED_SHORT_EVENT`를 기록한다. 자동 one-note orphan은 complete H1/H2로 선택하지 않는다.

## 18.3 Pair formation

Marginal 통과 전에는 pair를 만들지 않는다.

Pair hard gate:

1. Upper marginal LASI pass;
2. Lower marginal LASI pass;
3. full trio hard validation pass;
4. same exact Upper/Lower event payload를 사용;
5. overlap 구간에서 `Upper > Lead > Lower`;
6. performer double booking 없음;
7. dropout equivalence pass;
8. peer-dependent NCT provenance 없음 (NCT는 자기 track chord-tone 이웃에만 의존);
9. pair overlap >= 1 primary pulse: Upper·Lead·Lower가 모두 sounding인 decision d마다 `dur(d) / primaryPulseAt(d.start)`를 exact Fraction으로 더한 합이 1 이상 (meter가 바뀌어도 각 decision 자기 위치의 pulse, §14.1; 첫 phrase의 pulse를 쓰지 않는다);
10. three-distinct-pitch decision >= 2.

Pair가 실패해도 marginal을 수정하거나 재생성하지 않는다.

## 18.4 Non-compensation

금지:

```text
bad Upper + good Lower + good full stack → accepted pair
bad Lower + good Upper + good full stack → accepted pair
missing chord member supplied by H2 → weak H2 accepted
```

Full stack의 chord richness는 pair diagnostic/soft value일 뿐 marginal admission ticket이 아니다.

lower-conditioned 선도 §24.2를 단독 통과해야 한다. 조건화는 marginal admission ticket이 아니다.

## 18.5 Optional H2

자동 H2는 optional이다.

- pair pass → Standard/Full default candidate가 pair를 우선할 수 있다.
- pair fail → best complete H1 candidate로 정직하게 degrade한다.
- H2 부재는 H1 candidate를 `partial`로 만들지 않는다.
- exact lock이 두 harmony voice를 요구하면 pair failure는 blocking 또는 명시적 partial이다.

---

# 19. Voice-set candidate와 preset default

각 preset은 가능한 경우 다음 sibling을 보존한다.

```text
Lead-only
Lead + selected H1
Lead + alternate complete marginal, if available
Lead + Upper + Lower, if pair-valid
```

한 pair 안의 Upper/Lower event는 각 marginal sibling과 byte-identical semantic projection이어야 한다.

## 19.1 Default selection order

### Simple

```text
1. best complete one-harmony candidate
2. Lead-only, only when no harmony was expected
```

Simple은 자동 pair를 만들지 않는다.

### Standard

```text
1. complete pair
2. best complete one-harmony candidate
3. Lead-only, only when no harmony was expected
```

### Full

```text
1. complete pair
2. best complete one-harmony candidate
3. Lead-only, only when no harmony was expected
```

Standard와 Full이 같은 music을 생성할 수 있다. Preset 차이를 만들기 위해 불필요한 note를 삽입하지 않는다. Range/leap/color/role-change config 차이가 실제 후보 차이를 만들 때만 결과가 달라진다.

## 19.2 H1 선택 key

여러 complete marginal이 있으면 다음 lexicographic key를 사용한다.

```text
1. candidateStatus class: complete before partial
2. LASI pass
3. localRestDurationBp
4. hardOnlyRangeDurationBp
5. preferredMissDurationBp
6. preferredLeapExcessSemitoneSum
7. totalMotionSemitones
8. leadProximityDurationBp
9. canonical track ordinal
10. placementRole ordinal: upper, lower
11. candidate content digest
```

H1 label은 이 결과에서 파생한다. H1 label은 §18.1 조건화 순서와 독립이다.

---

# 20. Section/Song assembly

## 20.1 No re-solve

Assembler는 phrase candidate의 pitch, Activity, Anchor 또는 role을 수정하지 않는다.

- performance order로 candidate를 연결한다.
- phrase boundary는 기본 reentry다.
- exact continuous lock만 boundary hard leap를 만든다.
- role-change count와 max cap을 검증한다.
- NCT unresolved state는 항상 empty다.
- repeated source phrase에 새 변주를 발명하지 않는다.

## 20.2 Boundary state

기존 `PhraseBoundaryState`를 사용한다.

- first/last pitch by track;
- ending activity;
- placement role;
- unresolved NCT IDs = `[]` (NCT는 같은 run 안에서 해결된다);
- recent texture ID는 compatibility trace이며 음악 선택 authority가 아니다.

추가 hidden cache를 금지한다.

## 20.3 Candidate diversity

v0 candidate diversity는 whole-phrase pitch K-best가 아니라 voice-set sibling으로 충족한다.

```text
Lead-only / Upper-only / Lower-only / pair
```

같은 semantic voice-set의 근소한 pitch 변형 top-K를 강제로 만들지 않는다. B3/K-best bank diversity는 deferred다.

## 20.4 Deterministic order

```text
preset ordinal
→ candidateStatus ordinal
→ default-selection preference ordinal
→ voice-set cardinality
→ track canonical ordinal tuple
→ placement role tuple
→ contentDigest
```

## 20.4.1 `canonicalPathKey` exact format

`ArrangementCandidate.canonicalPathKey`는 non-empty ASCII string이며 candidate content digest나 v0 candidate ordering authority가 아니다.

Lead-only exact key:

```text
wag1-phrase-v1|tx=0
```

Generated-harmony candidate exact format:

```text
wag1-phrase-v1|tx=<textureOrdinal>|d=<decisionOrdinal>,tr=<trackOrdinal>,a=<activityTransitionOrdinal>,dir=<directiveOrdinal>,m=<midi>,s=<stepOrdinal>,x=<alter>,o=<octave>|...
```

- `textureOrdinal`은 zero-based canonical texture order다: `UNISON=0`, `UNISON_TO_SPLIT=1`, `TWO_PART_PARALLEL=2`, `ACCENT_BLOCK=3`, `SUSTAINED_PAD=4`, `SUSPENSION_RELEASE=5`. v0 automatic generated harmony는 `tx=2`다.
- segment는 canonical local decision order의 zero-based `decisionOrdinal`로 정렬한다.
- `trackOrdinal`은 `GeneratedHarmonyTrackPlan.canonicalOrdinal`인 `1 | 2`다.
- `directiveOrdinal`은 `ArrangementAnchorPlan`의 canonical decision/track order에서 해당 directive의 zero-based ordinal이다.
- `stepOrdinal`: `C=0, D=1, E=2, F=3, G=4, A=5, B=6`.
- `activityTransitionOrdinal`: `rest=0, attack=1, continuous=2, reentry=3, release=4`.
- rest/release처럼 pitch/directive가 없는 segment는 `dir=-1,m=-1,s=-1,x=0,o=-1`을 사용한다.
- decimal safe integer와 literal ASCII field label만 사용한다. whitespace, locale formatting, raw entity ID, display label은 금지한다.
- key/value separator는 `=`, field separator는 `,`, segment separator는 `|`다.

---

# 21. Generated event provenance

Independent generated note:

```text
source = "anchor"
originDirectiveId = selected chord-tone Anchor directive ID
```

`source="planned-nct"`는 §11.5 invariant를 만족할 때만 나타난다.

각 event는 다음으로 추적 가능해야 한다.

```text
candidate content digest
→ generated event deterministic ID
→ trackPlanId
→ exact range
→ originDirectiveId
→ chordSpanId / selectedTone
→ sourceLeadAtomizationDigest + leadAtomId via decision trace/join
```

## 21.1 LocalHarmonyDecisionTrace

Optional non-semantic trace:

```ts
interface LocalHarmonyDecisionTrace {
  readonly id: string;
  readonly trackPlanId: string;
  readonly placementRole: "upper" | "lower";
  readonly leadAtomId: string;
  readonly chordSpanId: string;
  readonly trigger:
    | "LEAD_ATTACK"
    | "CANONICAL_CHORD_BOUNDARY"
    | "CANONICAL_PHRASE_BOUNDARY"
    | "CANONICAL_SECTION_BOUNDARY"
    | "STAGE_LOCK_BOUNDARY";
  readonly leadIsSourceChordTone: boolean;
  readonly candidateKind: HarmonyCandidateKind;
  readonly selectedTone: ChordToneSpec | null;
  readonly selectedPitch: SpelledPitch | null;
  readonly nodeCost: number;
  readonly incomingTransitionCost: number;
  readonly rejectionReasonCodes: readonly string[];
}
```

Trace text, candidate siblings 및 rejection listing은 musical content digest에 들어가지 않는다.

## 21.2 Event split/merge

- canonical chord/phrase/occurrence boundary를 넘는 event를 만들지 않는다.
- same-pitch adjacent event는 renderer adapter에서 시각적으로 묶을 수 있으나 canonical timing/provenance를 잃지 않는다.
- different-pitch event를 tie로 위장하지 않는다.

---

# 22. IDs, digests, config authority

## 22.1 Frozen artifacts

WAG config:

```text
path = src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json
semantic digest = 74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f
pretty-file sha256 = ab5172d5d1e202fbd373bc68e75df2e4382b27fafcceb10aaa471528a4120b31
```

Preset profile registry:

```text
version = preset-profile-v2-b15-v0
semantic digest = ae0fce2af71b10e7f387521b22fe737cb840f02881b95121761b2953154cd681
projection order = [simple, standard, full]
```

Diagnostic registry artifacts:

```text
baseline path = src/grammar/wag-v1-diagnostic-baseline.canonical.json
baseline semantic digest = 96e396a1fdb97a9cc9eba2b21a20c709cd5a96285126bfba1a406cba2f42ef70
baseline pretty-file sha256 = 0fa15cf0652e41b1509df0f8d140bfa165726a6799a83b19eed59b58dbbbab4c
extension path = src/grammar/wag-v1-diagnostic-extension.canonical.json
extension semantic digest = aee570a5fc6110107979c40708ebb0b48f645e23853a0e75084854c2cd6ce794
extension pretty-file sha256 = 4be25a0ae3cc28812b85da585e1ef6f0aa2f0ce5fc560e34177aa49eee06379b
full registryVersion = diagnostic-registry-v3-wag1-v0
full definition count = 99
full diagnosticRegistryDigest = 0bdb9f5067cba55dad165d3679460a04f21e98b450a4624fa21eca1ffa3dcc77
```

Application startup에서 project `semanticDigest()`와 동일한 canonical codec으로 semantic projection을 재계산한다. Pretty JSON file hash, WAG config semantic digest, baseline/extension digest와 full diagnostic registry digest를 혼용하지 않는다.

## 22.2 Included semantic inputs

최소 다음이 applicable stage digest에 포함된다.

- grammar ID와 `grammar-v1.1.0` registry version;
- exact WAG config digest;
- preset profile version/digest;
- full diagnostic registry version/digest;
- effective config digest;
- SourceLeadAtomization digest;
- EffectiveChordTimeline digest;
- performer canonical ranges;
- track/assignment canonical ordinals;
- selected trackRoles;
- Activity spans/attacks;
- Anchor selected tones 및 NonChordTonePlan;
- stage locks;
- solver/assembler/validator/metrics versions/config digests.

## 22.3 Excluded

- display name;
- UI label;
- diagnostic `messageKo`;
- trace display order;
- listening preference text;
- wall-clock time;
- thread completion order;
- object insertion order;
- random UUID;
- metrics/diagnostics from candidate musical content digest when authoritative spec excludes them.

## 22.4 Shared WAG config binding

다음 WAG-owned fields는 모두 `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f`다.

```text
plannerConfigDigest
grammarConfigDigest
activityPlannerConfigDigest
anchorPlannerConfigDigest
solverConfigDigest
assemblerConfigDigest
validatorConfigDigest
metricConfigDigest
```

이는 하나의 exact frozen payload를 여러 stage가 읽는다는 뜻이며 stage lifecycle ownership을 합치지 않는다.

## 22.5 Separate digest authorities

- `diagnosticRegistryDigest`: `diagnostic-registry-v3-wag1-v0` full entries의 exact hash.
- `accompanimentConfigDigest`: accepted accompaniment config의 exact hash.
- `presetProfileDigest`: `[simple, standard, full]` profile projection의 exact hash.

위 값을 WAG config digest로 대체하지 않는다.

## 22.6 Mismatch

Wrong registry version, config/profile/diagnostic digest 또는 frozen file hash는 구현 시작/재생성 전에 block한다. Runtime은 existing registry mismatch code를 사용한다.

# 23. Failure semantics

## 23.1 Phrase harmony expectation

각 phrase에서 다음 exact 순서로 expectation을 계산한다.

```text
effective maxHarmonyTracks = 0
OR no enabled assigned generated track
OR eligible sounding decision count = 0
→ harmonyExpectation = none

eligible sounding decisions are entirely below the perceptibility floor
AND no existing stage lock requires harmony
→ harmonyExpectation = none

otherwise
→ harmonyExpectation = H1-required
```

Perceptibility floor는 자동 line에 대해 `>= 2 sounding decisions` 또는 `>= 1 primary pulse single sustain`이다. Exact valid user lock은 shorter line을 요구할 수 있다.

H2는 optional이다. 단, existing stage locks가 두 generated track의 sounding behavior를 collectively 요구하면 pair/H2가 required다. 새 `PairLock` schema를 발명하지 않는다.

## 23.2 Complete

`complete` 조건:

- 적어도 하나의 hard-valid complete candidate가 존재한다.
- `blocksComplete=true` diagnostic이 없다.
- H1-required phrase에는 independently valid/perceptible H1이 존재한다.
- local rest fallback은 허용 정책 안에서만 존재한다.
- selected pair는 모든 LASI projection을 통과한다.
- optional H2 absence는 complete를 훼손하지 않는다.
- N.C. 또는 expectation none에서 Lead-only가 되는 것은 partial이 아니다.

## 23.3 Partial

`partial`은 구조적으로 필요한 H1 coverage 일부가 빠졌지만 안전하고 명확히 표시 가능한 독립 구간 candidate가 존재할 때만 사용한다.

- returned event는 모두 hard-valid다.
- missing exact ranges와 reason을 제공한다.
- `WAG_V1_PARTIAL_REQUIRED_COVERAGE`가 `blocksComplete=true`, `blocksGeneration=false`로 존재한다.
- optional H2 부재, 낮은 beauty proxy, warning, candidate diversity 부족은 partial 사유가 아니다.
- partial candidate를 complete처럼 default 표시하지 않는다.

## 23.4 Blocked

`blocked` 조건:

- candidate array가 비어 있다.
- 최소 하나의 `blocksGeneration=true` diagnostic이 있다.

예:

- source/chord/atomization stale;
- registry/config/profile mismatch;
- invalid assignment/range;
- required H1이 어느 구간에서도 hard-valid하지 않음;
- existing locks가 요구한 exact note 또는 two-track behavior가 impossible;
- no legal local candidate and current-stage lock forbids rest;
- Anchor/Solver parity mismatch;
- dropout projection mismatch.

H1-required인데 harmony를 만들 수 없을 때 fake Lead-only candidate를 넣어 `complete`를 만들지 않는다.

# 24. Independent validator와 LASI matrix

Validator는 생성기와 독립적으로 같은 canonical source/timeline을 읽는다.

## 24.1 Projection 생성

Pair candidate에서 regeneration 없이 exact projection을 만든다.

```text
P0  = Lead
PU  = Lead + exact Upper events
PL  = Lead + exact Lower events
PUL = Lead + exact Upper + exact Lower events
```

한 track을 mute한 projection에서 surviving track의 다음 값이 pair와 exact equal이어야 한다.

- event ranges;
- pitches;
- ties;
- lyric associations;
- origin directive IDs;
- anchor decisions;
- content projection;
- boundary state.

Generated event ID, candidate ID 및 candidate content digest는 각 sibling의 own content digest에서 파생되므로 sibling 간 동일할 필요가 없고 dropout equivalence 비교 대상이 아니다. 비교는 위 semantic payload projection에 대해 수행한다. Marginal sibling의 `realizedAnchors`에는 surviving track directive만 존재하고, pair의 `realizedAnchors`는 두 marginal anchor set의 immutable union이어야 한다. Peer-track anchor를 marginal에 섞지 않는다.

## 24.2 Marginal hard checks

각 `Lead + voice`:

- source/chord/atomization digest parity;
- event overlap/tie;
- hardRange;
- strict placement;
- continuous hard leap;
- exact Source chord tone respect (`source="anchor"` note);
- no3/sus/omission/alteration respect;
- Activity state;
- Anchor selected tone;
- lyric onset/continuation;
- generated NCT는 §24.2.1의 13개 조건 전부를 만족한다;
- lock;
- perceptibility;
- structural required coverage;
- no peer-dependent provenance.

### 24.2.1 Generated NCT invariant

각 generated note의 `source`별 검사는 다음과 같다. range, crossing, N.C., lyric, tie, hard leap, realized anchor, atom timing, perceptibility, PitchLock 검사는 모든 note에 그대로 적용한다.

```text
source == "anchor":
    directive = directiveById[originDirectiveId] 가 chord-tone, 같은 track/position, chordSpanId == span(event)  (아니면 WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH, 기존)
    pitch class == realizeTone(span.root, selectedTone)                                                    (아니면 GENERATED_CHORD_ROLE_CONFLICT / SOURCE_TONE_ILLEGAL, 기존)
source == "planned-nct":
    generatedNctInvariant(...) 위반마다 GENERATED_ILLEGAL_NCT { reason, candidateId, trackPlanId } (range = event.range)
그 외 source:
    GENERATED_ILLEGAL_NCT / NON_ANCHOR_AUTOMATIC_SOURCE (기존)
```

`generatedNctInvariant`는 planner를 import하지 않는 독립 구현이다. 입력: event, 같은 track의 시간순 이전·다음 event, anchor plan, effective chord timeline, atomization, source(key, meter), preset id, anchor locks, phrase. 검사와 reason:

| # | 조건 | reason |
|---|---|---|
| 1 | directive가 planned-nct이고 같은 track, `position == event.start`, `contextChordSpanId == span(event).id`; `nctPlans`에 `nctPlanId` 존재, plan.position == event.start | `NCT_DIRECTIVE_MISMATCH` |
| 2 | plan.kind ∈ {passing, neighbor}, `vocabulary` 존재 | `NCT_PLAN_SHAPE` |
| 3 | `colour-parallel`이면 preset == full | `NCT_VOCABULARY_DISABLED` |
| 4 | lead-parallel: lead pc ∉ chord pc / colour-parallel: lead pc ∈ chord pc | `NCT_LEAD_CONDITION` |
| 5 | colour-parallel: onset이 strong이 아님(§14.1) | `NCT_STRONG_ONSET` |
| 6 | `rangeDuration(event) ≤ primaryPulse(event.start)` | `NCT_TOO_LONG` |
| 7 | event pc ∉ chord tone pc | `NCT_IS_SOURCE_CHORD_TONE` |
| 8 | event.pitch.step ∉ chord tone steps | `NCT_LETTER_CLASH` |
| 9 | event.pitch.alter == keyAlter(key, step); generic interval to lead == plan.leadIntervalClass ∈ {3,6}, simple, semitone ∈ {3,4}/{8,9}, placement 방향 일치; `{step,alter} == plan.pitchClass` | `NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH` |
| 10 | 이전 event가 note, `end == event.start`, 같은 phrase, `source="anchor"`, `originDirectiveId == plan.preparationDirectiveId`, diatonic step | `NCT_NOT_STEP_APPROACHED` |
| 11 | 다음 event가 note, `start == event.end`, 같은 phrase, `source="anchor"`, `originDirectiveId == plan.resolutionDirectiveId`, `start == plan.resolutionDeadline`, diatonic step, `targetChordSpanId == span(next).id` | `NCT_NOT_STEP_LEFT` |
| 12 | kind/direction이 세 pitch에서 §15.1 값 규칙과 일치 | `NCT_KIND_DIRECTION_MISMATCH` |
| 13 | 같은 track·position에 `anchor-chord-tone` lock 없음 | `NCT_UNDER_CHORD_TONE_LOCK` |

10·11은 "run 첫/끝 아님", "NCT–NCT 인접 없음", "같은 run"을 함께 보장한다. 이 표가 수용 기준 A9(§29.2)의 invariant 정의다.

추가로 validator는 candidate track의 모든 planned-nct directive가 정확히 하나의 event로 실현되는지 확인한다(아니면 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH / NCT_DIRECTIVE_UNREALIZED`).

## 24.3 Full hard checks

- 두 marginal pass;
- Upper > Lead > Lower;
- no performer double booking;
- full timing/tie consistency;
- pair overlap/perceptibility (§18.3 9·10과 같은 규칙);
- dropout equivalence;
- no full-stack-only repair.

## 24.4 Soft diagnostics

- comfortable/preferred misses;
- preferred leap excess;
- Lead proximity;
- repeated directed 3rd/6th runs;
- same-direction co-motion;
- phrase-final protrusion proxy;
- phrase-final 3rd/6th 비율;
- pair crowding/register spread;
- unnecessary root/fifth duplication;
- source color tone unused;
- local rest fallback;
- target underfill.

Known local quality limitation metric은 측정할 수 있지만 phrase planner에 새 terminal rerank로 넣지 않는다.

---

# 25. Metrics

## 25.1 Required marginal metrics

- independent sounding duration;
- participation coverage;
- local rest fallback duration/count;
- 3rd/6th relation duration;
- hold count/duration (motion 0);
- generated NCT count/duration (종류별: lead-parallel, colour-parallel);
- phrase-final 3rd/6th count (phrase-final count 대비);
- hard/comfortable/preferred range duration;
- max leap;
- preferred leap excess;
- Lead proximity duration;
- longest repeated directed relation run;
- source chord respect;
- perceptibility result;
- first/last pitch and role.

## 25.2 Pair metrics

- three-distinct-pitch duration;
- exactly-two/exactly-three pitch coverage;
- Upper–Lower spread distribution;
- pair overlap duration;
- dropout parity;
- worse marginal metric alongside pair total;
- full trio incremental distinct-pitch duration over each marginal;
- fewer-than-three-pitch-class duration (Lead·Upper·Lower가 모두 sounding인 decision 중 pitch class 집합 크기 < 3인 duration);
- harmony 간 parallel perfect 비율 (같은 phrase 연속 decision에서 두 harmony 모두 pitch가 바뀐 횟수 중, 두 harmony 간격(mod 12)이 전후 같고 0 또는 7인 횟수의 비율).

## 25.3 Existing FullSongMetrics

- `sourceChordRespect`: numerator = `source="anchor"` note 중 chord tone인 수, denominator = `source="anchor"` note 수(generated NCT note 제외)다. 생성 결과는 정의상 항상 n/n이다. `source="anchor"` note가 0개이면 `numerator=0`, `denominator=0`, `valueBp=null`, `unavailableReason=NO_EVALUABLE_ITEMS`가 valid하며 100% assertion을 적용하지 않는다.
- `plannedNctResolution`: denominator = candidate에 포함된 track의 NCT plan 수, numerator = 그중 그 track에 `originDirectiveId == resolutionDirectiveId`이고 `start ≤ resolutionDeadline`인 note가 있는 plan 수다. 생성 결과는 정의상 항상 n/n이다. 0/0이면 `NO_EVALUABLE_ITEMS`이며 nullable value를 정직하게 표현한다.
- density는 actual simultaneous distinct pitch로 계산한다.
- unison/Lead-derived가 없는 independent output을 harmonic divergence로 정확히 계산한다.

Metrics는 candidate content digest의 음악 authority가 아니다.

---

# 26. Diagnostic registry와 candidate reason codes

## 26.1 기존 DiagnosticCode 재사용

다음은 새 code를 만들지 않는다.

| Condition | Existing DiagnosticCode |
|---|---|
| version/config mismatch | `ALGORITHM_CONFIG_MISMATCH` |
| preset profile mismatch | `PRESET_PROFILE_VERSION_MISMATCH` |
| impossible/deferred exact lock | `STAGE_LOCK_SCOPE_INVALID` 또는 `ANCHOR_LOCK_INVALID` |
| no feasible role mapping / role conflict | `TRACK_ROLE_CONFLICT` 또는 `NO_ELIGIBLE_TEXTURE` |
| local sounding decision에 pitch가 없음 | `GEN_NO_PITCH_CANDIDATE` |
| invalid generated range/crossing/chord role | 기존 `GENERATED_*` code |
| generic grammar contract failure | `GRAMMAR_BLOCKED` |

기존 source/range/lock/timeline code를 WAG prefix로 중복 생성하지 않는다.

## 26.2 최소 diagnostic extension

Registry version: `diagnostic-registry-v3-wag1-v0`  
Extension semantic digest: `aee570a5fc6110107979c40708ebb0b48f645e23853a0e75084854c2cd6ce794`

| Code | defaultSeverity | blocksGeneration | blocksComplete | scope |
|---|---|---:|---:|---|
| `WAG_V1_ACTIVITY_ANCHOR_FEASIBILITY_PARITY_MISMATCH` | `blocking` | true | true | `anchor` |
| `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH` | `blocking` | true | true | `solver` |
| `WAG_V1_DROPOUT_PROJECTION_MISMATCH` | `blocking` | true | true | `validation` |
| `WAG_V1_PARTIAL_REQUIRED_COVERAGE` | `error` | false | true | `validation` |
| `WAG_V1_ROLE_PREVIEW_PARITY_MISMATCH` | `blocking` | true | true | `planner` |

- 세 parity/mismatch code는 구현 corruption이며 sibling candidate로 숨기지 않는다.
- `WAG_V1_DROPOUT_PROJECTION_MISMATCH`는 pair가 immutable marginal payload를 바꾼 경우다.
- `WAG_V1_PARTIAL_REQUIRED_COVERAGE`만 `blocksGeneration=false`, `blocksComplete=true`다. 따라서 hard-valid partial candidate를 반환할 수 있지만 complete로 승격할 수 없다.

Registry의 boolean은 runtime context에 따라 바꾸지 않는다. Full registry digest는 이 extension만 해시한 값이 아니라 preserved existing definitions와 exact merge한 뒤 계산한다.

v1.1 추가 code 없음; NCT 위반은 `GENERATED_ILLEGAL_NCT` + §24.2.1의 reason이다. v1.1에서 추가되는 안정 reason 문자열은 §24.2.1 표의 13개, `NCT_DIRECTIVE_UNREALIZED`, Solver의 `ANCHOR_REDERIVATION_MISMATCH`, `ANCHOR_DIRECTIVE_MISSING`, `OCTAVE_PATH_DIVERGENCE`, migration의 `WAG_AUTHORITY_SUPERSEDED`(§5.4)다. 기존 reason(`ANCHOR_TONE_NOT_REALIZABLE`, `LOCK_INDUCED_NO_LEGAL_CANDIDATE`, `ANCHOR_ON_REST` 등)은 그대로다.

## 26.3 Candidate reason codes

아래 값은 `DiagnosticCode`가 아니라 candidate/trace rejection reason이다.

```text
LOCAL_REST_HARD_IMPOSSIBILITY
OPTIONAL_MARGINAL_NOT_PERCEPTIBLE
OPTIONAL_MARGINAL_LASI_REJECTED
OPTIONAL_PAIR_LASI_REJECTED
OPTIONAL_PAIR_DEGRADED_TO_SINGLE
SOURCE_CHORD_TONE_SPELLING_UNREPRESENTABLE
```

Optional candidate를 retained set에서 제외하는 것과 전체 generation blocking을 구분한다. reason code는 canonical stable string이지만 free-form UI message는 semantic authority가 아니다.

# 27. Required test fixtures

PR #7 research fixture는 production semantics로 직접 import하지 않고 canonical product fixture로 재작성한다. 최소 다음 case를 보존한다.

| Fixture ID | Required assertion |
|---|---|
| `hm-original-major-stepwise-v0` | Source-chord-aware 3rd/6th, full Lead-coupled activity, deterministic output |
| `hm-original-minor-phrase-v0` | direct Lower, minor Source chord respect |
| `hm-original-slash-chord-v0` | slash bass가 vocal tone set을 임의 확장하지 않음 |
| `hm-original-sus-omission-v0` | sus/omission authority, generic third 복원 금지 |
| `hm-original-add9-v0` | explicit extension candidate 보존 |
| `hm-original-lead-nct-passing-v0` | lead-parallel passing NCT (E4 F4* G4) |
| `hm-original-held-common-tone-v0` | held syllable common-tone hold |
| `hm-original-held-no-common-upper-v0` | chord boundary에서 Upper pitch transition, 새 lyric 없음 |
| `hm-original-held-no-common-lower-v0` | chord boundary에서 Lower pitch transition, 새 lyric 없음 |
| `hm-original-upper-range-v0` | actual Upper hard/comfortable/preferred range |
| `hm-original-lower-range-v0` | actual Lower direct generation |
| `hm-original-hard-range-edge-v0` | hard prune, fallback/rest/failure honesty |
| `hm-original-lead-only-negative-v0` | Lead-only가 fake harmony로 계산되지 않음 |

추가 production fixture:

- one assigned singer whose Lower mapping beats Upper;
- two singers with both possible role bijections;
- no3, altered extension, N.C., carried chord gap;
- exact ActivityLock rest와 Activity feasibility preview;
- Activity note → Anchor same-input feasibility parity;
- exact note lock impossible 또는 Anchor tone과 불일치한 SolverLock;
- pair optional failure;
- pair required failure;
- local rest followed by reentry;
- phrase boundary reset;
- display-name rename digest invariance;
- input array permutation determinism;
- candidate dropout equivalence;
- same semantic input 101-run digest parity;
- browser band-supported playback and mute/solo parity;
- `hm-original-accidental-root-spelling-v0`: E-flat minor 또는 다른 non-C accidental-bearing root에서 exact root-relative chord tone을 실현한다;
- `hm-original-unrepresentable-spelling-v0`: otherwise parseable tone이 `Alter -2..2` 밖을 요구하면 `SOURCE_CHORD_TONE_SPELLING_UNREPRESENTABLE`로 제외하고 ordinary rest/block semantics를 적용한다;
- `hm-original-activity-hard-leap-dead-end-v0`: 입력은 simple(hardMax 7), upper E4–D5, chords `Eno3no5@0`, `Cno3no5@1`, `C@2`, lead `D4`(1박) `B4`(1박) `C4`(2박)다. forward reachability가 도달 가능한 chord-tone pitch를 찾지 못한 decision에서만 honest rest를 선택한다(`E4 – rest – E4`, candidate `partial` + `LOCAL_REST_HARD_IMPOSSIBILITY`);
- `hm-original-lock-induced-no-candidate-v0`: valid downstream AnchorLock/PitchLock divergence가 hard-legal set을 비우면 owning stage가 `STAGE_LOCK_SCOPE_INVALID` + `LOCK_INDUCED_NO_LEGAL_CANDIDATE`로 block한다;
- `hm-diagnostic-registry-merge-v0`: exact 94 baseline + exact 5 extension, 99 unique codes, exact pinned full registry digest 및 `blocksGeneration=false`-only blocked result 금지를 검증한다.

v1.1 추가 Segment B fixture:

| Fixture ID | 입력 | Required assertion |
|---|---|---|
| `hm-v1-1-greedy-dead-end-resolved-v0` | 옛 dead-end 입력(E4–C5, lead C4 B4 C4, chord C, simple) | complete, rest 0, upper `G4 C5 G4` |
| `hm-v1-1-lead-parallel-passing-lower-v0` | 기본 melody C D E G, lower C2–B3, simple | complete, lower `E3 F3* G3 E3`, NCT plan 1개, plannedNctResolution 1/1 |
| `hm-v1-1-colour-candidate-v0` | upper D4–C6, chord C, lead `E4(1) G4(½) A4(½) G4(2)`; standard와 full 각각 | 두 preset 모두 complete, 경로 `C5 E5 F5* E5`(cost 5). full에서만 d1(G4, offset 1, ½박, weak)에 colour 후보 B4(node cost 3)가 격자에 존재하고 선택되지 않음(planner trace 단언). colour가 실제로 선택되는 증거는 설계 문서 §10.3·Appendix B.5의 full golden(colour 33개) |
| `hm-v1-1-phrase-final-v0` | standard, upper D4–C6, chords F@0, G@2, C@3, lead A4 F4 D4 C4 (각 1박) | upper `C5 A4 G4 E4` (final = C chord 3rd, d2에서 G4·B4 동률 → ord로 G4) |
| `hm-v1-1-pair-conditioned-v0` | `hm-segment-b-pair-accepted-v0` 입력 | upper `E4 F4* G4 C5`, lower `G3 G3 G3 E3`, pair projection == marginal projection |
| `hm-v1-1-nct-anchor-lock-v0` | lead-nct-passing 입력 + d1(D4)에 `anchor-chord-tone` G lock | complete, d1이 chord tone G4, NCT 0 |
| `hm-v1-1-nct-pitch-lock-valid-v0` | lead-nct-passing 입력 + d1 PitchLock F4 | complete, d1 = F4 planned-nct |
| `hm-v1-1-nct-pitch-lock-invalid-v0` | 같은 입력 + d1 PitchLock F#4 | blocked, `STAGE_LOCK_SCOPE_INVALID`/`LOCK_INDUCED_NO_LEGAL_CANDIDATE` (stage solver) |
| `hm-v1-1-reachability-activity-lock-v0` | dead-end 입력(위 `hm-original-activity-hard-leap-dead-end-v0`) + d1에 `independent-note` ActivityLock | blocked at activity, `LOCK_INDUCED_NO_LEGAL_CANDIDATE` |

---

# 28. Acceptance invariants

## 28.1 Property invariants

모든 generated independent note에 대해:

```text
current chord status = ok
source=anchor note는 chord tone; source=planned-nct note는 §11.5 invariant
pitch ∈ performer hardRange
Upper → pitch > Lead
Lower → pitch < Lead
continuous leap <= hardMaxLeap
originDirectiveId exists
new lyric token invented = false
```

Pair에 대해:

```text
Upper marginal pass
Lower marginal pass
full pass
muted projection == stored marginal
full cannot alter marginal payload
```

## 28.2 Determinism

동일 canonical input과 version/config에서 최소 101회 반복해 다음이 하나여야 한다.

- Intent digest;
- Activity digest;
- Anchor digest;
- candidate content digest;
- candidate order;
- selected default candidate;
- generated event IDs;
- render semantic document.

다음 변화는 음악 digest를 바꾸지 않는다.

- display name;
- UI label;
- diagnostic text;
- input array의 비권위 순서.

다음 semantic 변화는 applicable earliest stage와 downstream digest를 바꾼다.

- confirmed Source chord tone semantics;
- source Lead pitch/rhythm/lyric production emphasis;
- performer range;
- assignment;
- selected role;
- preset profile/config/version;
- lock;
- grammar 비용표·candidate ordinal order·tie-break rule/config.

## 28.3 Playback/export

- Lead/Upper/Lower mute와 solo가 exact candidate projection을 사용한다.
- mute 후 surviving line을 regeneration하지 않는다.
- accompaniment는 동일 EffectiveChordTimeline을 사용한다.
- N.C. accompaniment/harmony는 silence다.
- held-syllable chord-boundary pitch change가 새 lyric으로 발음되지 않는다.
- actual event cursor와 tie/continuation이 exact range에 맞는다.
- browser, render, playback, export가 서로 다른 pitch decision을 만들지 않는다.

---

# 29. Implementation Definition of Done

Sol Ultra 또는 다른 implementation agent가 완료를 선언하려면 전부 만족해야 한다.

1. 시작 시 repository, branch, exact accepted head 및 dirty state를 검증한다.
2. authoritative spec과 이 exact contract/config/diagnostic-baseline/diagnostic-extension/freeze manifest를 읽는다.
3. contract SHA-256, WAG config file SHA-256, config semantic digest `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f`, preset digest `ae0fce2af71b10e7f387521b22fe737cb840f02881b95121761b2953154cd681`, diagnostic baseline digest `96e396a1fdb97a9cc9eba2b21a20c709cd5a96285126bfba1a406cba2f42ef70`, diagnostic extension digest `aee570a5fc6110107979c40708ebb0b48f645e23853a0e75084854c2cd6ce794`, full registry digest `0bdb9f5067cba55dad165d3679460a04f21e98b450a4624fa21eca1ffa3dcc77`를 재계산한다.
4. accepted Step 0–3를 회귀 없이 보존한다.
5. rc.7/PR #7 research code를 production authority로 import하지 않는다.
6. exact AlgorithmVersionRegistry와 WAG-owned config digest bindings를 갱신한다.
7. frozen 94-code diagnostic baseline과 5-code extension을 exact merge하고 full `diagnosticRegistryDigest`가 pinned value와 일치함을 검증한다.
8. Intent role preview, Activity-owned feasibility/rest materialization, Anchor planner, Solver replay/lock policy, standalone candidate, pair screen, assembler, validator, metrics를 구현한다.
9. v1.1 feature flag가 config와 일치하고 모든 generated NCT가 invariant 충족임을 테스트한다.
10. TypeScript strict, lint, unit/integration/property test, build가 통과한다.
11. deterministic 101-run regression이 통과한다.
12. 모든 required fixture와 display-name/input-order digest invariance가 통과한다.
13. browser에서 Lead/Upper/Lower/full playback, mute/solo, held-syllable transition 및 band accompaniment를 검증한다.
14. complete/partial/blocked와 diagnostic registry booleans가 contract truth table과 일치한다.
15. dead code, unresolved TODO, placeholder, review-only route의 production dependency를 정리한다.
16. clean checkout에서 end-to-end 생성→검증→render→playback/export를 다시 실행한다.
17. 최종 evidence report에 command, commit, artifact digest, verified full diagnostic registry digest, pass/fail 및 진짜 external blocker를 기록한다.

완료 금지 표현:

```text
architecture implemented, therefore complete
most tests pass
human listening remains, therefore blocked
Step 4 ready, therefore stop
prototype works, therefore production complete
```

현재 handoff에서 B1.5 v0 방향에 필요한 listening decision은 이미 끝났다. 구현자는 자동화 가능한 제품 작업을 끝까지 수행한다.

# 29.1 Independent audit closure (v1.0.1)

이 revision은 independent pre-implementation audit의 blocking findings를 다음처럼 봉합한다.

- diagnostic baseline 94 definitions + extension 5 definitions + exact full registry digest;
- root-relative `ChordToneSpec → SpelledPitchClass` formula와 unrepresentable spelling failure;
- Activity sequential non-persistent previous-pitch state;
- downstream Anchor/Solver lock divergence zero-candidate ownership;
- generic `CORE_PHRASE_SOLVER_LIMITS`의 WAG v1 비활성화와 exhaustive local enumeration;
- Simple Lead-only guard, complete `SectionIntensityTarget`, dropout ID exclusion, trigger taxonomy, post-PitchLock conflict input, canonicalPathKey, zero-denominator metric 및 README pinning clarification.

이 correction은 B1.5 musical strategy, candidate rank tuple, deferred scope 또는 standalone-first/pair-second semantics를 변경하지 않는다.

# 29.2 v1.1 amendment closure

이 amendment(1.0.1 → 1.1.0)의 수용 기준은 아래 표다(설계 문서 `docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md` §1.2). metric의 정확한 정의와 단언은 설계 문서 §10.3과 Appendix B가 정본이며, 실행 가능한 형태는 `src/grammar/regression/wag-v1-1-regression.test.ts`다. 구현 증거(명령, commit, digest, 측정값, 미완 항목)는 `docs/implementation/WAG_v1.1_IMPLEMENTATION_EVIDENCE.md`에 기록한다.

| # | 지표 | baseline (v1.0.1) | 목표 | 설계 단계 측정값 |
|---|---|---:|---:|---:|
| A1 | 2nd/7th share of sounding time | 6.3% (69.5/1110) | ≤ 2.0% | 1.1% (12.5/1110) |
| A2 | 3rd/6th share | 72.5% (805/1110) | ≥ 76.0% | 78.9% (876/1110) |
| A3 | leap ≥5 while lead steps | 70 | ≤ 31 (−55%) | 23 (−67%) |
| A4 | all leaps ≥5 | 119 | ≤ 71 (−40%) | 53 (−55%) |
| A5 | harmony follows lead direction | 18.8% (167/890) | ≥ 45.0% | 52.0% (463/890) |
| A6 | pair: <3 pitch classes share | 81.0% (256/316) | ≤ 20.0% | 18.0% (57/316) |
| A7 | pair: parallel P8/P5 between harmonies | 72.0% (85/118) | ≤ 10.0% | 6.0% (8/133) |
| A8 | 다른 축이 baseline보다 나쁘지 않음 | — | 설계 문서 §10.3 (조정 2건 + phrase-final 신규 축) | 충족 (설계 문서 §10.3) |
| A9 | 모든 generated NCT가 §11.5 invariant 충족 | — | 위반 0 | 0 / 148 |
| A10 | 결정성 | — | 101회 동일 | prototype 2회 동일 |

목표 조정 2건(근거와 측정은 설계 문서 §10.3): pooled hollow는 "baseline 이하" 대신 "non-secondary line은 baseline 이하, pooled는 baseline+2.0pt 이하"; off-chord share는 "baseline 이하" 대신 "모든 off-chord가 유효한 NCT이고 ≤ 20%".

# 30. Change control

이 문서 동결 후 다음은 semantic version/config 변경 없이 수정할 수 없다.

- candidate kind 순서(§14.7);
- 비용표, candidate ordinal order, tie-break rule(§14);
- hard filter;
- profile values;
- activity participation policy;
- rest fallback;
- held-syllable transition;
- role mapping key;
- pair gate;
- LASI projection;
- failure semantics;
- default preset candidate preference.

변경 절차:

```text
concrete product failure
→ reproducible fixture
→ proposed minimal amendment
→ version/config digest bump
→ regression and playback evidence
→ explicit acceptance
```

단순 미적 추측으로 이 계약을 재개방하지 않는다.

변경 이력:

```text
1.0.1 → 1.1.0: §31 1·2·3·7 제한 채택 (docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md)
1.1.0 내 보정 (1.1.0 commit 전, version/config digest 불변): §8.2 single-track 고정 명시. effective maxHarmonyTracks = 1에서 phrase마다 다른 track이 선택되어 validation에서 H1_ROLE_MISSING으로 막히던 결함 (src/grammar/regression/single-track-selection.test.ts)
1.1.0 내 보정 (1.1.0 commit 전, version/config digest 불변): §18.3 9 pair overlap을 decision 자기 위치의 primary pulse 단위 합으로 명시. meter가 바뀌는 곡에서 assembler와 validator가 서로 다른 pulse로 비교해 GRAMMAR_BLOCKED / PAIR_PERCEPTIBILITY로 막히던 결함 (src/grammar/regression/pair-overlap-pulse.test.ts)
```

---

# 31. Deferred backlog after v0

완성된 제품 사용에서 구체적인 실패가 관찰될 때만 다음 순서로 검토한다.

1. phrase-final/local stability (v1.1에서 제한 채택, 범위는 §3.2);
2. controlled Source-compatible generated NCT (v1.1에서 제한 채택, 범위는 §3.2);
3. B3-N whole-phrase planning (v1.1에서 제한 채택, 범위는 §3.2);
4. B3-E expressive rerank;
5. stable color;
6. advanced gesture branches;
7. constrained H2 joint refinement (v1.1에서 제한 채택, 범위는 §3.2);
8. learned offline assistance. Production runtime note authority는 계속 deterministic해야 한다.

Deferred item은 v0 completion blocker가 아니다.

---

# Appendix A — Phrase planner and Activity reachability pseudocode

```ts
// src/grammar/phrase-planner.ts  (순수 함수, I/O 없음, Date/Math.random 금지)
type Kind = "CHORD_TONE" | "LEAD_PARALLEL_NCT" | "COLOUR_PARALLEL_NCT";
interface PlannerCandidate { readonly kind: Kind; readonly pitch: SpelledPitch; readonly midi: number;
  readonly tone?: ChordToneSpec; readonly toneOrdinal: number; readonly genericClass: number;   // vs lead
  readonly isColorRole: boolean; readonly nct?: { vocabulary: GeneratedNctVocabulary; leadIntervalClass: 3 | 6 }; readonly ord: number }
interface PlannerDecision { readonly index: number; readonly range: MusicalRange; readonly lead: SpelledPitch; readonly leadMidi: number;
  readonly chord: ParsedChord; readonly chordSpanId: string; readonly weight: number; readonly strong: boolean;
  readonly shortEnough: boolean;   // dur ≤ 1 primary pulse
  readonly key: KeySignature; readonly anchorToneLock?: ChordToneSpec; readonly pitchLock?: SpelledPitch }
interface RunInput { readonly decisions: readonly PlannerDecision[]; readonly role: "upper" | "lower"; readonly performer: PerformerProfile;
  readonly profile: { hardMaxLeap: number; preferredMaxLeap: number; allowColorTones: boolean; presetId: ArrangementPresetId };
  readonly finalIndex?: number;            // run 안 phrase-final decision의 local index (run이 phrase 마지막 sounding을 포함할 때)
  readonly entryFrom?: SpelledPitch;       // §14.5
  readonly primary?: readonly (number | null)[];   // conditioned일 때 decision별 upper midi
  readonly restrict?: readonly ((c: PlannerCandidate) => boolean)[];   // Solver: anchor tone / pitch lock 제한 (ord 유지)
  readonly config: PhrasePlannerConfig }
interface RunPlan { readonly path: readonly PlannerCandidate[]; readonly cost: number; readonly nodeCosts: readonly number[]; readonly transitionCosts: readonly number[] }

export function chordToneCandidates(d: PlannerDecision, role, performer): PlannerCandidate[]          // §11.2, §13
export function nctCandidates(d: PlannerDecision, role, performer, positionInRun: "first" | "inner" | "last", cfg, presetId): PlannerCandidate[] // §11.5
export function orderCandidates(cands: PlannerCandidate[], leadMidi: number): PlannerCandidate[]     // §14.7, ord 부여
export function reachability(decisions, role, performer, hardMaxLeap, activityLocks): ("note" | "rest" | "blocked")[]  // §9.2
export function planRun(input: RunInput): RunPlan | "infeasible" {
  const layers = input.decisions.map((d, i) => {
    const pos = i === 0 ? "first" : i === input.decisions.length - 1 ? "last" : "inner";
    let cands = orderCandidates([...chordToneCandidates(d, ...), ...nctCandidates(d, ..., pos, ...)], d.leadMidi);
    if (d.anchorToneLock) cands = cands.filter((c) => c.kind === "CHORD_TONE" && toneEqual(c.tone!, d.anchorToneLock!));
    if (input.restrict) cands = cands.filter(input.restrict[i]);
    if (d.pitchLock) cands = cands.filter((c) => samePitch(c.pitch, d.pitchLock!));
    return cands;                                       // ord는 필터 전에 부여된 값을 유지
  });
  // backward DP
  const L = layers.length; const J = layers.map((l) => l.map(() => Infinity)); const next = layers.map((l) => l.map(() => -1));
  layers[L - 1].forEach((c, k) => { J[L - 1][k] = nodeCost(L - 1, c); });
  for (let i = L - 2; i >= 0; i -= 1) layers[i].forEach((c, k) => {
    let best = Infinity, arg = -1;
    layers[i + 1].forEach((c2, k2) => {
      if (J[i + 1][k2] === Infinity) return;
      const t = transitionCost(i, c, c2); if (t === Infinity) return;
      const total = t + J[i + 1][k2];
      if (total < best || (total === best && c2.ord < layers[i + 1][arg].ord)) { best = total; arg = k2; }
    });
    if (arg >= 0) { J[i][k] = nodeCost(i, c) + best; next[i][k] = arg; }
  });
  let start = -1, startCost = Infinity;
  layers[0].forEach((c, k) => { if (J[0][k] === Infinity) return; const total = entryCost(c) + J[0][k];
    if (total < startCost || (total === startCost && c.ord < layers[0][start].ord)) { startCost = total; start = k; } });
  if (start < 0) return "infeasible";
  assert(Number.isSafeInteger(startCost));
  // follow next[] from start
}
// nodeCost / transitionCost / entryCost = §14.2 / §14.3 (+§14.4 when input.primary) / §14.5, 모든 상수는 input.config에서.
```

stage 통합 요약:

```ts
// Intent preview: per phrase, per mapping, per track → reachability(no activity locks) → runs → planRun(no primary, entry=previous winner path)
// Activity:       per phrase, per track → reachability(with ActivityLocks) → spans/attacks/evidence
// Anchor:         per phrase: [upperTrack, lowerTrack] (or single) → runs from Activity → planRun(anchor locks; primary=upper path for lower)
//                 → directives (global ordinal: phrase → trackOrdinal → decision) + NonChordTonePlan
// Solver:         re-run Anchor planning (parity) → per phrase [upper, lower] → planRun(restrict = directive tone/NCT pitch, pitchLocks,
//                 primary = upper materialized path) → events/realizedAnchors
```

# Appendix B — Marginal/pair pseudocode

```ts
upper = generateStandalone(trackUpper, role="upper", lead, chords, activity, anchors)                  // standalone
lower = generateConditioned(trackLower, role="lower", lead, chords, activity, anchors, primary=upper)  // conditioned(upper), §14.4

upperValid = validateMarginal(lead, upper)
lowerValid = validateMarginal(lead, lower)

if (upperValid) retain(LeadPlusUpper)
if (lowerValid) retain(LeadPlusLower)

if (upperValid && lowerValid) {
  pair = composeWithoutMutation(upper, lower)
  if (validatePairAndDropout(pair)) retain(pair)
}

selectPresetDefaultFromRetainedVoiceSets()
```

# Appendix C — Worked decisions

## C.1 C major, Lead C4, Upper

Source tones: C, E, G. Legal Upper candidates inside range include E4, G4, C5, …

- E4 = generic 3rd, Source chord tone;
- A-like key diatonic candidate is absent because it is not a C chord tone;
- all else equal E4 wins before contextual G4/C5.

## C.2 C major, Lead D4 Source-NCT (lead-parallel passing)

`hm-original-lead-nct-passing-v0`. preset simple(hardMax 7, preferredMax 4). Upper performer D4–C6(comfortable=preferred=hard). chord C 한 마디. lead C4(1박, offset 0, w=2+1=3), D4(1박, offset 1, w=2), E4(2박, offset 2, w=3+1=4). 한 run(0..2). `c`=node cost, `J`=cost-to-go. 음이름 뒤 `*`는 NCT다.

```text
d0 lead C4 (chord tone)  : E4 c0 | G4 c15 (P5 5·3) | C5 c27 (8ve 7·3 + dist 2·3) | E5 c9 (M3 + dist 3·3) | G5 c24 | C6 c30
d1 lead D4 (Source-NCT)  : E4 c18 (M2 9·2) | G4 c10 (P4) | C5 c22 | E5 c24 | G5 c16 | C6 c24 | F4* c1 | B4* c1
                           F4* = D4 + generic 3rd (key C: F♮, 3 semitones), B4* = D4 + generic 6th (9 semitones)
d2 lead E4 (final)       : G4 c0 (m3, chord-tone 3rd) | C5 c0 (m6) | E5 c40 (8ve 28 + dist 8 + final 4) | G5 c12 | C6 c12

J_2 = node cost
J_1(F4*) = 1 + T(F4→G4: m=2 step, LEAP 0, δ=+2 step-lead(m=2)=0, final-approach 0) + 0 = 1
J_1(B4*) = 1 + T(B4→C5: m=1) + 0 = 1
J_1(G4)  = 10 + min(G4→G4: oblique 1 + 0, G4→C5: 8+2+5+6=21) = 11
J_0(E4)  = 0 + min(E4→F4*: 0 + 1, E4→B4*: 비step ∞, E4→G4: 3+2 + 11 = 16) = 1
J_0(G4)  = 15 + (G4→F4*: m=2 step, 0) + 1 = 16
start = E4 (1) ; path = E4 F4* G4 ; runCost = 1
```

v1.0.1 출력은 `E4 E4 G4`(d1에서 LEGAL_CONTINUATION, lead와 M2 충돌)였다. v1.1은 평행 3도 `E4 F4 G4`이고 d1이 planned NCT다. Anchor 표현(§15.1):

```text
directive d0 : chord-tone, selectedTone = {degree 3, alteration 0, role third, origin quality}
directive d1 : planned-nct, contextChordSpanId = C span, nctPlanId = nct:simple:0:1:0:1/1:passing
directive d2 : chord-tone, selectedTone = {degree 5, ...}
NonChordTonePlan: kind passing, direction up, vocabulary lead-parallel, pitchClass {F, 0}, leadIntervalClass 3,
                  preparationDirectiveId = d0, resolutionDirectiveId = d2, resolutionDeadline = d2.start (beat 2),
                  contextChordSpanId = targetChordSpanId = C span
event d1     : note F4, source "planned-nct", originDirectiveId = d1 directive id
```

## C.3 Held Lead C4, chord C → Dm, Upper

첫 span에서 E4가 선택될 수 있다. Dm boundary에서 E4는 더 이상 Source chord tone이 아니다. 같은 syllable/vowel을 유지하면서 Dm의 legal Upper chord tone으로 새 local decision을 한다. 새 lyric onset은 만들지 않는다.

수치 예(`hm-segment-b-held-chord-boundary-v0`, v1.1): simple. lead C4 온음표(가사 1개), chord C(0–2) → D(2–4). Upper D4–C6. atom이 chord 경계에서 두 decision으로 나뉜다. 둘 다 w = 3+1 = 4(2박, offset 0과 2 모두 strong).

```text
d0 C : E4 c0 | G4 c20 | C5 c36 | E5 c12 | G5 c32 | C6 c40
d1 D (final, lead C4 = D chord의 NCT이지만 run 마지막이므로 NCT 후보 없음):
       D4 c40 (M2 36 + final 4) | F#4 c24 (TT 20 + final 4) | A4 c0 (M6) | D5 c52 | F#5 c36 | A5 c12
T(E4→A4) = LEAP[5] 8 + knee 2·(5−4)=2 + (δ=0이라 step-lead 없음) + final-approach(m=5) 6 = 16
T(E4→F#4) = 0 ; T(E4→A5) = ∞ (m=17 > 7)
J_0(E4) = 0 + min(16 + 0, 0 + 24) = 16 → A4 ;  J_0(G4) = 20 + (G4→A4: m=2, 0) + 0 = 20
path = E4 → A4 (cost 16)
```

tritone으로 step하는 대신 M6로 5 semitone 이동한다. d1 event는 `lyricTokenIds=[]`(같은 음절, 새 lyric 없음), 다른 pitch이므로 tie 없음(§16.2).

## C.4 Csus4/no3

ParsedChord tone set에 third가 없으면 candidate enumerator에도 third가 없다. Lead와 generic 3rd 관계라는 이유로 omitted tone을 복원하지 않는다.

## C.5 Lower-only performer

Lower hardRange에서 직접 후보를 열거하고 `candidateMidi < leadMidi`를 적용한다. Lower가 H1이며 Upper proxy를 만들지 않는다.

## C.6 Pair conditioning (`hm-segment-b-pair-accepted-v0`)

standard. lead C4 D4 E4 G4(각 1박; w = 3,2,3,2), chord C. track h1 Upper D4–C6, track h2 Lower C2–B3(comfortable=preferred=hard). 두 phrase role: h1 upper(primary), h2 lower(conditioned).

primary(upper) standalone: `E4 F4* G4 C5`, cost 29.

lower standalone(조건 없음, 참고용): `E3 F3* G3 E3`, cost 12 — upper와 매 decision 같은 pitch class, E3→F3→G3에서 평행 8도 2회.

lower conditioned(v1.1):

```text
d0 (y=E4): G3 c15 (P4 15) | E3 c15 (m6 0 + samePc 5·3) | C3 c27 | G2 c33 (P4+dist 9 + spacing 9) | E2 c33 | C2 c39
d1 (y=F4*): G3 c10 (P5) | E3 c34 | C3 c24 | G2 c22 | E2 c42 | C2 c30 | F3* c11 (1 + samePc 10) | B3* (후속 chord tone로 step 불가 → J=∞)
d2 (y=G4): G3 c15 (m6 0 + samePc 15) | E3 c27 | C3 c9 (M10 0 + dist 9) | G2 c33 | E2 c39 | C2 c18
d3 (y=C5, final): G3 c22 | E3 c12 (m10 0 + dist 6 + spacing |72−52|=20>19 → 6) | C3 c36 | G2 c30 | E2 c12 | C2 c36

J3 = node ; J2(G3) = 15 + min(→E3: 3 + 2(final m=3) + 12 = 17, →G3: 1 + 22) = 32 ; J2(C3) = 9 + (→E3: 4+2 + 12) = 27
J1(G3) = 10 + min(→G3: oblique 1 + 32 = 33, →C3: 14+4+5 + 27 = 50) = 43
J0(G3) = 15 + (→G3: oblique 1) + 43 = 59 ; J0(E3) = 15 + min(→G3: 3+2 + 43 = 48, →F3*: 0 + 14(E4/E3→F4/F3 평행 8도) + 51 = 65) = 63
path = G3 G3 G3 E3, cost 59
```

standalone 선 `E3 F3* G3 E3`를 같은 조건 비용으로 평가하면 node 53 + 평행 8도 14·2 + 5 = 86 > 59. 결과 수직 조합: (E4,C4,G3) (F4,D4,G3) (G4,E4,G3) (C5,G4,E3) — 4개 중 3개가 서로 다른 3 pitch class, harmony 간 평행 8/5도 0회. standalone 쌍은 4개 중 3개가 doubling, 평행 8도 2회였다. lower marginal(Lead+Lower)과 pair 안의 lower는 같은 `G3 G3 G3 E3`이다(dropout equivalence 유지).

---

# Appendix D — Frozen decision ledger

```text
SOURCE_FIRST = REQUIRED
DETERMINISTIC = REQUIRED
GENERATIVE_AI_NOTE_AUTHORITY = PROHIBITED
EXACT_FRACTION = REQUIRED
REAL_PERFORMER_RANGE = REQUIRED
LEAD_COUPLED_ARTICULATION = REQUIRED
CANONICAL_HELD_SYLLABLE_TRANSITION = REQUIRED
PHRASE_DP_PLANNER = REQUIRED
SOURCE_CHORD_TONE_OR_CONTROLLED_NCT = REQUIRED
DIRECT_UPPER = REQUIRED
DIRECT_LOWER = REQUIRED
H1_FIXED_TO_UPPER = FALSE
H2_DEPENDENT_FILLER = FALSE
LASI = REQUIRED
LASC = PRODUCT_REQUIREMENT
STANDALONE_FIRST_PAIR_SECOND = REQUIRED
LOWER_CONDITIONED_ON_UPPER = REQUIRED
PAIR_REPAIRS_MARGINAL = PROHIBITED
GENERATED_NCT = LEAD_PARALLEL_AND_FULL_COLOUR_ONLY
B3_N = PHRASE_DP_ONLY
B3_E = DEFERRED
PHRASE_FINAL_REFINEMENT = SOFT_COST
ADDITIONAL_LISTENING_BEFORE_IMPLEMENTATION = NOT_REQUIRED
ACTIVITY_OWNS_REST_VS_NOTE = REQUIRED
ANCHOR_OWNS_SELECTED_CHORD_TONE = REQUIRED
SOLVER_OWNS_EXACT_PITCH_MATERIALIZATION = REQUIRED
CONFIG_SEMANTIC_DIGEST = 74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f
PRESET_PROFILE_DIGEST = ae0fce2af71b10e7f387521b22fe737cb840f02881b95121761b2953154cd681
DIAGNOSTIC_BASELINE_DIGEST = 96e396a1fdb97a9cc9eba2b21a20c709cd5a96285126bfba1a406cba2f42ef70
DIAGNOSTIC_EXTENSION_DIGEST = aee570a5fc6110107979c40708ebb0b48f645e23853a0e75084854c2cd6ce794
FULL_DIAGNOSTIC_REGISTRY_DIGEST = 0bdb9f5067cba55dad165d3679460a04f21e98b450a4624fa21eca1ffa3dcc77
IMPLEMENT_THROUGH_PRODUCT_COMPLETION = REQUIRED
```
