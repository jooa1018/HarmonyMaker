# WAG v1.1 Phrase Planning — 상세 설계

> 문서 경로: `docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md`
> 문서 상태: **DESIGN FOR IMPLEMENTATION — product owner acceptance 대기** (§12.2 질문 답변 전에도 구현 착수 가능; 답변이 바꾸는 항목은 표시함)
> 기준 commit: `29a5b94` (branch `codex/harmonymaker-source-boundary-v1`), clean tree
> 대상 계약: `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md` (WAG) semantic version `1.0.1` → `1.1.0`
> Registry grammarVersion: `grammar-v1.0.1` → `grammar-v1.1.0`
> 새 canonical config: `src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json`
> 새 WAG config semantic digest: `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f`
> 새 config pretty-file sha256: `ab5172d5d1e202fbd373bc68e75df2e4382b27fafcceb10aaa471528a4120b31`
> 불변: preset profile `preset-profile-v2-b15-v0` / `ae0fce2af71b10e7f387521b22fe737cb840f02881b95121761b2953154cd681`, diagnostic registry `diagnostic-registry-v3-wag1-v0` / `0bdb9f5067cba55dad165d3679460a04f21e98b450a4624fa21eca1ffa3dcc77` (99 codes)

---

# 0. 읽는 법, 권위, 증거

## 0.1 이 문서가 하는 일

이 문서는 WAG §30 change control 절차(`concrete product failure → reproducible fixture → proposed minimal amendment → version/config digest bump → regression and playback evidence → explicit acceptance`)의 "proposed amendment" 단계 산출물이다. §31 deferred backlog 중 다음을 연다.

| §31 항목 | v1.1 상태 |
|---|---|
| 1. phrase-final/local stability | **채택** (D6) |
| 2. controlled Source-compatible generated NCT | **제한 채택** (D4 lead-parallel, D5 colour-parallel; 나머지 NCT 종류는 계속 deferred) |
| 3. B3-N whole-phrase planning | **채택** (D1; 단, K-best bank·phrase 간 joint search는 아님) |
| 7. constrained H2 joint refinement | **제한 채택** (D7; 아래 §5의 "upper-primary conditioned lower" 형태) |
| 4, 5, 6, 8 | 계속 deferred |

구현자는 이 문서와 코드만 읽고 구현한다. 이 문서가 명시하지 않은 음악적 선택을 새로 만들지 않는다. 이 문서와 코드가 충돌하면 이 문서가 v1.1 의도이며, 충돌 지점은 §12에 기록한다.

## 0.2 권위 순서 (v1.1 구현 기간)

1. `docs/HARMONYMAKER_SPEC_v3.1.5.md`의 hard product/domain invariant (변경 없음)
2. 이 문서 (§9의 spec amendment가 반영되기 전까지 WAG 1.0.1 문구보다 우선)
3. 개정된 `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md` (M4 이후)
4. `src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json`
5. 측정 증거 (§0.3, Appendix C)

## 0.3 측정 증거와 그 한계

모든 수치는 실제 저장소 엔진(v1.0.1)과, 이 문서의 알고리즘을 그대로 옮긴 scratch prototype으로 측정했다.

```text
prototype (비영구, 재현용):
  <설계 세션의 임시 scratchpad>\v11\   (저장소 밖, 세션 종료 후 보존되지 않음)
  planner.ts / grid.ts / metrics.ts / harness.ts / *.v11.test.ts / make-grammar-v1.1.0.mjs
  실행: npx vitest run --config <위 폴더>\vitest.v11.config.mjs   (repo root에서)
baseline 하네스 (기존): ...\scratchpad\probe\ (compare.probe.test.ts)
```

- prototype의 decision grid, chord spelling, role 정보는 실제 엔진(`prepareWagLifecycle`, `localDecisionsForPhrase`, `realizeSourceChordTone`)에서 직접 추출했다. 비용 계산과 DP만 prototype 코드다.
- prototype baseline 재현값이 `compare.probe.test.ts`의 baseline과 **정확히 일치**한다(3rd/6th 805/1110, 2nd/7th 69.5/1110, leap≥5 119/890 중 step-lead 70, pair doubled 256/316, pair ∥ 85/118). metric 구현이 동일하다는 근거다.
- prototype은 이 문서 §2와 동일한 규칙을 구현한다. 알려진 차이는 없다(§10.4). 따라서 구현 결과는 Appendix B.5의 기준값과 **정확히 같아야 한다**. 다르면 구현 또는 이 문서의 결함이며, 수치를 맞추려 비용을 조정하지 않는다.
- 청취 검증은 하지 않았다. 수치는 대리 지표(proxy)다(§12.2 Q4).

---

# 1. 요약, 목표, 비목표, 결정 원장

## 1.1 요약

v1.0.1은 note마다 lexicographic rank tuple로 국소 최선을 고른다. 그 결과 (1) 3rd/6th family가 leap 크기보다 우선해 lead가 step으로 움직일 때도 harmony가 크게 뛰고, (2) lead가 source NCT일 때 "이전 음 유지"가 무조건 이겨 2nd/7th 충돌·hollow interval이 많고, (3) look-ahead와 phrase 끝 처리가 없고, (4) 두 harmony가 독립 생성되어 "Upper의 3rd above = Lower의 6th below" 같은 pitch class를 부르며 평행 8도로 움직인다.

v1.1은 다음으로 바꾼다.

1. **phrase planning**: 한 track의 한 phrase 안 연속 run마다, 모든 decision의 후보 격자 위에서 정수 비용 합이 최소인 경로를 backward DP로 정확히 구한다. 동률은 후보 ordinal의 사전식 순서로 끊는다(total order). float, random, 학습 요소 없음.
2. **비용**: vertical interval 비용(2nd/7th 최악, tritone, hollow), 크기에 따라 증가하는 leap 비용, lead가 step일 때 leap 추가 비용, range, phrase-final 선호, phrase 진입 soft continuity.
3. **controlled generated NCT**: lead가 source NCT인 짧은 decision에서, lead의 key-diatonic 3rd/6th(정확한 철자)를 step-in/step-out 조건으로 허용(D4, 전 preset). Full에서만 lead chord tone 아래 짧고 약한 박의 colour 3rd/6th(D5).
4. **두 harmony**: 각 phrase에서 placement role `upper` track은 standalone 최적선을 그대로 유지하고, `lower` track은 upper의 확정된 선에 조건화된 비용(같은 pitch class, 평행 8/5도, 간격)을 추가해 계획한다. lower track의 선은 **그 track의 유일한 선**이며 marginal과 pair가 같은 선을 쓴다(dropout equivalence 유지). 이는 D7이 제시한 메커니즘(pair 전용 secondary 선)과 다르다. 이유와 증거는 §5.1.
5. **버전**: WAG 1.1.0. WAG config/version digest 갱신. preset profile과 diagnostic registry는 불변. v1.0.1로 생성된 저장 variant는 import/load 시 `empty`로 정직하게 reset된다(§8).

## 1.2 목표 (측정 가능)

Appendix B의 5곡 × 5 voicing, preset `standard`, compare.probe metric 정의 기준. 정확한 정의는 §10.3.

| # | 지표 | baseline (v1.0.1) | 목표 | v1.1 측정값 |
|---|---|---:|---:|---:|
| A1 | 2nd/7th share of sounding time | 6.3% (69.5/1110) | ≤ 2.0% | **1.1%** (12.5/1110) |
| A2 | 3rd/6th share | 72.5% (805/1110) | ≥ 76.0% | **78.9%** (876/1110) |
| A3 | leap ≥5 while lead steps | 70 | ≤ 31 (−55%) | **23** (−67%) |
| A4 | all leaps ≥5 | 119 | ≤ 71 (−40%) | **53** (−55%) |
| A5 | harmony follows lead direction | 18.8% (167/890) | ≥ 45.0% | **52.0%** (463/890) |
| A6 | pair: <3 pitch classes share | 81.0% (256/316) | ≤ 20.0% | **18.0%** (57/316) |
| A7 | pair: parallel P8/P5 between harmonies | 72.0% (85/118) | ≤ 10.0% | **6.0%** (8/133) |
| A8 | 다른 축이 baseline보다 나쁘지 않음 | — | §10.3 (조정 2건 + phrase-final 신규 축) | 충족 (§10.3) |
| A9 | 모든 generated NCT가 D4/D5 invariant 충족 | — | 위반 0 | **0 / 148** |
| A10 | 결정성 | — | 101회 동일 | prototype 2회 동일 |

목표 조정 2건(근거와 측정은 §10.3): pooled hollow는 "baseline 이하" 대신 "non-secondary line은 baseline 이하, pooled는 baseline+2.0pt 이하"; off-chord share는 "baseline 이하" 대신 "모든 off-chord가 유효한 NCT이고 ≤ 20%".

## 1.3 비목표 (D9 그대로)

section 단위 texture 변화(unison verse, pad, section rest), lead와 독립된 harmony rhythm, lyric policy, UI, OMR/import, accompaniment, 생성 엔진과 직접 계약 밖의 모든 것. 추가로 v1.1은 다음을 하지 않는다: K-best/다중 phrase 후보 bank, phrase 간 전역 최적화(phrase는 순서대로 계획; 경계는 soft entry 비용만), suspension/anticipation/escape tone, 세 성부 joint search, `anchor-planned-nct`/`anchor-lead-derived` lock 지원.

## 1.4 결정 원장

### 고정 입력 (D1–D10)

| ID | 결정 | 이 문서에서의 실현 | 한 줄 근거 |
|---|---|---|---|
| D1 | phrase 단위 결정적 DP | §2.7 backward DP, total order tie-break | 국소 greedy의 step-lead leap·hold 편향 제거 |
| D2 | leap 비용은 step 초과 첫 semitone부터 증가, lead step 중 leap 추가 비용; hardMax는 prune | §2.6.3 `leapCostByMotionSemitones`, `stepLeadLeapSurcharge`; preferredMax는 knee(+2/semitone) | 크기 비례 비용이 leap을 줄이면서 3rd/6th를 지킴 |
| D3 | vertical interval이 1급 비용, hold 특권 제거 | §2.6.2 표, hold=motion 0 이동(+1 oblique) | 2nd/7th 6.3%→1.1% |
| D4 | lead-parallel passing/neighbour NCT (전 preset) | §2.4.2, §2.5, NCT plan 표현 §3.6 | lead NCT를 3/6도로 그림자처럼 따름; follows 28%→52% (Appendix C) |
| D5 | colour parallel (full만) | §2.4.3 | full에서 3rd/6th 81.5% |
| D6 | phrase-final 안정, phrase 진입 soft continuity | §2.9 | final 비용 없을 때 3rd/6th 76.8%, 있을 때 78.9% |
| D7 | primary 불변, secondary는 primary 조건부 재계획 | **메커니즘 변경**: §5 (P2) | §5.1의 lock·dropout 증거 |
| D8 | WAG v1.1, stale 재생성, 호환 동작 명세 | §6, §8 | 오늘은 저장 프로젝트 load가 throw함(§8.1) |
| D9 | 비목표 | §1.3 | — |
| D10 | 불변 원칙 | §2.5, §3, §4 | source chord authority, strict placement, hardRange, hard-impossibility rest, 모든 lock kind, truth semantics |

### 추가 결정 (D11–D33)

| ID | 결정 | 한 줄 근거 |
|---|---|---|
| D11 | Activity rest는 chord-tone 후보의 **forward reachability**로 결정: run 시작 이후 hard-leap 합법 경로로 도달 가능한 chord-tone pitch가 0개인 decision만 rest | 비용과 무관하게 정확·단순; v1.0.1 greedy의 거짓 dead-end rest 제거 (§2.3, 예제 5) |
| D12 | 모든 비용표·NCT·pair 상수는 WAG-owned config JSON에 둔다. `PresetDifficultyProfile`/preset registry는 바꾸지 않는다 | preset digest가 불변이어야 저장 프로젝트의 `presetProfiles` exact-match가 깨지지 않음 (§8) |
| D13 | tie-break: backward DP에서 같은 비용이면 다음 decision의 후보 ordinal이 작은 쪽; 시작도 ordinal 최소. 결과적으로 경로 순서 = (총비용, 첫 decision부터의 ordinal 수열 사전식) | O(1) 비교로 total order 보장, DP 최적부분구조와 일치 (§2.7.3) |
| D14 | `preferredMaxLeapSemitones` 유지: 기본 leap 표 위에 초과 semitone당 +2 | preset 차이를 유지하면서 standard max leap 8→7 (§2.6.3) |
| D15 | NCT step = 1–2 semitone **그리고** generic 2nd; 이웃은 같은 run의 바로 앞/뒤 chord-tone decision; NCT–NCT 인접 금지; NCT 철자의 letter가 현재 chord tone letter와 같으면 제외; simple interval만; key = 해당 source measure key, 없으면 song default key; minor = natural minor | `NonChordTonePlan`의 prep/resolution이 chord-tone directive여야 하는 기존 graph 규칙과 일치; cross-relation 방지; 측정상 손실 0 |
| D16 | D7을 "lower track의 유일한 선을 upper에 조건화"(P2)로 구현, dropout equivalence 유지 | P1은 PitchLock·lock target·연습 일관성을 깨뜨림 (§5.1) |
| D17 | 조건화 순서는 phrase별 placement role: `upper`가 primary, `lower`가 conditioned | 측정: upper-primary doubled 18.0% vs 품질키-primary(대부분 lower) 22.9% (§5.2) |
| D18 | H1/H2 operational label과 marginal 순서는 v1.0.1 `h1Compare` key 그대로 | label 의미·product test 보존; 조건화 순서와 독립 |
| D19 | Intent role preview tuple에서 `preferredLeapExcessSemitoneSum, totalMotionSemitones`를 `standalonePlanCostSum`으로 교체 | preview가 실제 planner 비용과 같은 기준을 씀; 측정 차이 미미 (§3.1) |
| D20 | Solver parity: Solver는 Anchor-stage 계획을 같은 입력(+AnchorLock, −PitchLock)으로 재유도해 tone 수열이 directive와 정확히 같아야 함; 그 뒤 PitchLock 하에서 octave DP | v1.0.1 문구 "selected ChordToneSpec exact equal"을 실제로 검사 (§3.5) |
| D21 | Solver decision grid에 anchor lock 위치를 포함(Anchor grid와 동일화) | v1.0.1 solver.ts는 activity 경계만 씀 → atom 중간 anchor lock이 무시될 수 있는 잠재 불일치 (unverified reachability from UI) |
| D22 | 새 DiagnosticCode 없음. NCT 위반은 기존 `GENERATED_ILLEGAL_NCT` + 안정 reason | registry/digest/count 불변 → snapshot·project 호환 범위 축소 |
| D23 | `anchor-planned-nct`, `anchor-lead-derived` lock은 계속 미지원(STAGE_LOCK_SCOPE_INVALID). product lock target 목록에서 `planned-nct` directive를 제외 | D10 목록에 없음; 지금 UI가 그 target을 만들면 항상 block |
| D24 | v1.0.1 variant는 import/load 시 `empty`로 reset + warning diagnostic 1개; source·performer·assignment·locks·settings 보존; share는 무관 | production 미가동, 오늘은 throw; 정직한 무효화 (§8) |
| D25 | `canonicalPathKey` prefix `wag1-local-v1` → `wag1-phrase-v1` | 이름이 거짓이 되지 않게; key는 ordering authority 아님 |
| D26 | 수용 기준 조정: hollow, off-chord, phrase-final 측정 범위 | 구조적 trade-off (§10.3) |
| D27 | config 파일명 `...-v1.1.0.canonical.json`, v1.0.1 파일 삭제(git history), freeze manifest schema v6, CI pin 갱신 | 단일 config authority |
| D28 | 새 version 문자열 (§6.3) | stage별 의미 변경 반영 |
| D29 | `candidateProjectionVersion`, `editMaterializerVersion`, `diagnosticRegistryVersion`, `presetProfileVersion`, `domainSchemaVersion` 불변 | projection schema·materializer·registry·profile·schema 불변 |
| D30 | `FullSongMetrics.plannedNctResolution`, `sourceChordRespect` 정의 갱신(pipeline, candidate-evidence, edited-snapshot 3곳 동일) | NCT가 생기므로 기존 "항상 0/0, 항상 n/n" 가정이 깨짐 |
| D31 | `NonChordTonePlan`의 passing/neighbor 멤버에 `vocabulary`, `pitchClass`, `leadIntervalClass` 필수 필드 추가; `resolutionDeadline = resolution decision start` | Anchor가 NCT의 semantic tone을 소유, Solver는 재선택 불가 |
| D32 | 모든 generated note(NCT 포함)는 정확히 하나의 `RealizedHarmonyAnchor`를 가짐 | validator·snapshot·dropout 규칙 재사용 |
| D33 | Edited snapshot: `originDirectiveId`가 planned-nct이고 pitch class가 plan과 같은 note만 chord-tone 검사 면제; 사용자 pitch 변경 note는 기존대로 chord tone이어야 valid | 사용자 편집 정책 불변, set-tie 같은 비pitch 편집 보호 |

---

# 2. 알고리즘

## 2.1 파이프라인 개요

stage 구조는 그대로다(새 persistent stage 없음).

```text
Intent      : phrase별 role mapping (preview = standalone phrase plan, 비영구)
Activity    : track별 forward reachability → rest / independent-note span (pitch 비영구)
Anchor      : phrase 순서 × (upper track → lower track 조건화) phrase DP → chord-tone directive / planned-nct directive + NonChordTonePlan
Solver      : Anchor 계획 재유도 parity → tone 고정 격자 + PitchLock 위 octave DP → events
Assembly    : marginal(track별 유일한 선) → pair(같은 선) → 순서·default
Validator   : 독립 검사 (NCT invariant 포함), dropout equivalence 그대로
```

## 2.2 Decision grid

새 boundary를 만들지 않는다. v1.0.1 `localDecisionsForPhrase(prepared, phrase, extraBoundaries)`를 그대로 쓴다.

| stage | extraBoundaries |
|---|---|
| Intent preview | 없음 |
| Activity | 그 phrase의 ActivityLock `range.start/end` |
| Anchor | 그 phrase의 모든 activity span `start/end` + 그 phrase의 AnchorLock `position` |
| Solver | **Anchor와 동일** (activity span 경계 + AnchorLock position) — D21. v1.0.1 solver.ts는 activity 경계만 썼다. |

PitchLock 위치는 grid를 만들지 않는다. decision start가 아닌 PitchLock은 v1.0.1과 같이 소비되지 않아 `LOCK_TARGET_NOT_MATERIALIZED`로 block한다. 한 phrase의 grid는 그 phrase의 모든 track에 공통이다(boundary를 모든 track에서 모음). 따라서 두 track의 decision index가 1:1로 대응한다.

용어:

- **eligible decision**(track t): Lead atom pitch 존재, chord span `status="ok"`, Intent에서 t가 그 phrase의 role을 가짐.
- **sounding decision**: Activity가 `independent-note`인 decision.
- **run**: 같은 track, 같은 phrase에서 `previous.range.end == current.range.start`로 이어진 sounding decision의 최대 연속열. run은 phrase를 넘지 않는다.
- run의 첫 decision은 `initial`(phrase 첫 sounding) 또는 `reentry`; 나머지는 `continuous`.

## 2.3 Activity: forward reachability (D11)

track t, phrase p마다 grid 순서로:

```text
R_prev = ∅ ; prevSounding = false
for decision d in phrase p (performance order):          -- lock 검사 순서는 v1.0.1 planWagActivity와 동일
  lock = activityLockFor(locks, p, t, d.range)            (상충 lock → STAGE_LOCK_SCOPE_INVALID, v1.0.1 그대로)
  if lock and lock.state ∉ {"rest","independent-note"}   → STAGE_LOCK_SCOPE_INVALID(UNSUPPORTED_WAG_V1_ACTIVITY), block
  if t has no role in p and lock?.state == "independent-note" → STAGE_LOCK_SCOPE_INVALID(INACTIVE_TRACK_SOUNDING), block
  if t has role in p and chordEligible(d) and lock?.state != "rest":
    C = chordToneCandidates(d, t)                         (§2.4.1, NCT 제외)
    R = prevSounding ? { c ∈ C : ∃ r ∈ R_prev, |midi(c) − midi(r)| ≤ hardMaxLeap } : C
    if R == ∅:
      if lock?.state == "independent-note"               → STAGE_LOCK_SCOPE_INVALID(stage=activity, reason=LOCK_INDUCED_NO_LEGAL_CANDIDATE, lockId), block
      else                                                → rest + LocalRestDecisionEvidence, prevSounding=false
    else                                                  → independent-note, R_prev=R, prevSounding=true
  else                                                    → rest (evidence 없음), prevSounding=false
```

마지막 `else`는 v1.0.1과 같이 Lead rest, N.C., role 없음, rest lock을 모두 포함한다. v1.0.1에서 N.C. decision 위의 `independent-note` lock은 진단 없이 rest가 되며(lock은 consumed 처리), v1.1도 이 동작을 바꾸지 않는다(관찰된 기존 동작; §12.1 R13).

- `LocalRestDecisionEvidence`: `reason="LOCAL_REST_HARD_IMPOSSIBILITY"`, `continuityState` = d 직전 상태(`continuous`이면 hard-leap 도달 불가, 아니면 정적 불가능), `hardLegalCandidateCount=0`(의미: **도달 가능한** hard-legal 후보 수), `sourceToneSpellingExclusionCount` = 철자 불가 tone 수. 타입 변경 없음.
- attack/release/reentry event 생성, span coalesce, metrics는 v1.0.1 코드 그대로.
- phrase 경계에서 R_prev를 버린다(phrase 경계 hard leap 없음; soft entry 비용만, §2.9).
- 정리: run의 모든 decision에서 R이 비어 있지 않으므로 run 마지막 decision의 R 원소에서 역추적한 chord-tone-only 경로가 반드시 존재한다. 따라서 Anchor/Solver DP는 lock이 없으면 항상 feasible이다(§3.4 parity의 근거).
- 관찰: triad(인접 chord tone 간격 ≤ 5 semitone)와 hardMax ≥ 7이면 upper는 각 decision의 최고 후보, lower는 최저 후보끼리 항상 도달 가능하므로 reachability rest는 사실상 정적 불가능(range·placement)에서만 생긴다. 실제 dead end는 `Cno3no5` 같은 희소 chord에서만 재현된다(예제 5).

## 2.4 후보 어휘와 철자

decision d(lead pitch `L`, `ℓ = midi(L)`, chord `K`, performer `P`, role `ρ`)의 후보 리스트 `C_d`는 아래 세 종류의 합이다. 같은 (kind, tone, pitch)는 하나만 남긴다.

### 2.4.1 CHORD_TONE (v1.0.1 열거 그대로)

`K.tones`를 canonical tone order(degree → alteration → role ordinal → origin ordinal)로 정렬·중복 제거 → `realizeSourceChordTone(K.root, tone)`(철자 불가면 `SOURCE_CHORD_TONE_SPELLING_UNREPRESENTABLE` 제외) → octave −2..10 중 MIDI 0..127이고 `P.hardRange` 안 → strict placement(`upper: midi > ℓ`, `lower: midi < ℓ`). 결과는 v1.0.1 `selectLocalHarmonyDecision`의 `candidates` 집합과 동일하다(rank tuple 제외). `chordToneCanonicalOrdinal`은 정렬 후 0-based index.

### 2.4.2 LEAD_PARALLEL_NCT (D4, 모든 preset)

다음을 **모두** 만족하는 decision에서만 생성한다.

1. lead pitch class가 `K`의 realized chord tone pitch class 어느 것과도 같지 않다(lead = Source-NCT, v1.0.1 `leadIsSourceChordTone=false`와 동일 판정).
2. decision 길이 ≤ 1 primary pulse (`compareFractions(rangeDuration(d), primaryPulseAt(d.start)) <= 0`).
3. d가 자기 run의 첫 decision도 마지막 decision도 아니다(run은 Activity가 확정).
4. 이 track·position에 `anchor-chord-tone` AnchorLock이 없다.
5. preset의 `generatedNct.presetEnablement.<preset>.leadParallel === true` (세 preset 모두 true).

생성 pitch: generic g ∈ {3, 6} 각각에 대해

```text
σ        = +1 (upper) | −1 (lower)
t        = dia(L) + σ·(g − 1)             where dia(p) = p.octave·7 + stepOrdinal(p.step), C=0..B=6
step     = STEPS[t mod 7] ; octave = floor(t / 7)
alter    = keyAlter(key(d), step)         (§2.4.4)
x        = { step, alter, octave }
require  |midi(x) − ℓ| ∈ {3,4} (g=3) 또는 {8,9} (g=6)     -- 장·단 3/6도만, 증·감 제외, simple interval만
require  midi(x) in P.hardRange
require  pc(x) ∉ { pc(realized chord tones of K) }        -- chord tone이면 CHORD_TONE 후보로 이미 존재
require  x.step ∉ { step of realized chord tones of K }   -- letter clash(cross-relation) 금지 (D15)
```

strict placement는 σ로 자동 충족된다. 결과 후보 수 ≤ 2.

### 2.4.3 COLOUR_PARALLEL_NCT (D5, full만)

2.4.2와 같되 조건 1을 "lead pitch class가 chord tone이다"로, 조건 5를 `colourParallel === true`(full만)로 바꾸고, 추가로 **onset이 strong이 아니어야** 한다(§2.6.1의 `S_d = 0`). 같은 decision에서 2.4.2와 2.4.3은 상호배타다(lead가 chord tone인지로 갈림).

### 2.4.4 Key-diatonic 철자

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

### 2.4.5 후보 ordinal (tie-break용 total order)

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

(kind, tone, pitch)가 다르면 key가 다르므로 total order다. 같은 pitch를 두 source tone이 만드는 경우(예: degree 2와 9)는 두 후보가 남고 tone ordinal로 순서가 정해진다. Solver의 tone 제한(§3.5)도 tone 단위다.

## 2.5 Hard filter (순서 고정, soft로 바꾸지 않음)

1. chord span `status="ok"` (아니면 decision 자체가 비eligible)
2. CHORD_TONE이면 exact Source chord tone; NCT면 §2.4.2/2.4.3 조건 전체
3. strict placement
4. performer hardRange
5. 같은 run 안 연속 decision 사이 `|Δmidi| ≤ hardMaxLeapSemitones`
6. NCT 연결: NCT의 바로 앞·뒤 decision 후보는 CHORD_TONE이고, 각각과 **diatonic step**(`|Δmidi| ∈ {1,2}` 그리고 `|Δdia| = 1`)
7. stage lock (§4)
8. canonical spelling 유효
9. semantic 중복 제거

phrase 경계·rest 뒤(reentry)에는 5와 6을 적용하지 않는다(6은 run 내부에서만 의미가 있고 §2.4.2 조건 3이 run 첫/끝 NCT를 이미 금지).

## 2.6 정수 비용표

모든 값은 config `phrasePlanner`, `generatedNct`, `pairConditioning`에서 읽는다(Appendix A). 아래 표는 그 값이다. 모든 비용은 음이 아닌 정수이고, 합은 `Number.isSafeInteger`여야 한다(위반 시 throw = 구현 결함).

### 2.6.1 Decision weight

```text
D_d = 3  if dur(d) ≥ 2·pulse(d)
      2  if dur(d) ≥ pulse(d)
      1  otherwise                                   (exact Fraction 비교)
S_d = 1  if offset(d.start) ∈ strongOnsets(meter)   else 0
        strongOnsets: 4/4 → {0, 2}, 2/4 → {0}, 6/8 → {0, 3/2}   (quarter 단위 exact Fraction)
w_d = D_d + S_d                                      (1..4)
```

`pulse(d) = primaryPulseAt(prepared, d.range.start)` (4/4·2/4 → 1, 6/8 → 3/2; 그 외 meter는 기존대로 `UNSUPPORTED_BEAT_GROUPING`).

### 2.6.2 Node cost `N_d(x)`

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
| phrase-final (D6) | d가 그 phrase에서 그 track의 마지막 sounding decision이고, `!(kind=CHORD_TONE ∧ g(x) ∈ {3,6})` | `4` |
| pair (§2.8) | conditioned track만 | §2.8 |

### 2.6.3 Transition cost `T_d(x → x')` (같은 run의 d → d+1)

`m = |midi(x') − midi(x)|`, `δ = ℓ_{d+1} − ℓ_d`.

| 항 | 조건 | 비용 |
|---|---|---|
| hard leap | `m > hardMaxLeapSemitones` | infeasible (prune) |
| NCT 연결 | §2.5 #6 위반 | infeasible |
| base leap | 항상 | `LEAP[m]`, `LEAP = [0, 0, 0, 3, 4, 8, 11, 14, 18, 22, 27, 32, 38]` (index 0..12) |
| preferred knee (D14) | 항상 | `2 · max(0, m − preferredMaxLeapSemitones)` |
| step-lead leap (D2) | `1 ≤ |δ| ≤ 2` | `m ≥ 5 → 5`, `3 ≤ m ≤ 4 → 2`, else 0 |
| oblique (D3) | `m = 0 ∧ δ ≠ 0` | `1` |
| parallel perfect with lead | `m ≠ 0 ∧ δ ≠ 0 ∧ (|x−ℓ_d| mod 12) = (|x'−ℓ_{d+1}| mod 12) ∈ {0, 7}` | `6` |
| phrase-final approach (D6) | d+1이 phrase-final decision(2.6.2 정의) | `m ≥ 5 → 6`, `3 ≤ m ≤ 4 → 2`, else 0 |
| pair (§2.8) | conditioned track만 | §2.8 |

`hardMaxLeapSemitones ≤ 12`(full 12)이므로 `LEAP`은 0..12로 충분하다. 13 이상은 run 안에서 발생하지 않는다.

### 2.6.4 Entry cost `E(x)` (D6, soft continuity)

phrase p의 **첫 run**이 phrase 첫 decision에서 시작하고, 직전 decision(= 이전 phrase의 마지막 decision, `end == start`)이 같은 track에서 sounding이었으면, 그 pitch `y`에 대해

```text
e = |midi(x) − midi(y)|
E(x) = e ≤ 12 ? LEAP[e] : LEAP[12] + 4·(e − 12)
```

그 외(lead rest·N.C.·track rest가 사이에 있거나 이전 phrase에서 이 track이 role이 없음)는 `E = 0`. hard leap prune, preferred knee, step-lead surcharge는 entry에 적용하지 않는다. y는 stage별로 다르다: Intent preview는 이전 phrase의 승자 mapping preview 경로, Anchor는 Anchor 경로, Solver는 materialized 경로.

## 2.7 DP recurrence와 tie-break

### 2.7.1 Run 단위 backward DP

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

### 2.7.2 Phrase와 song 순서

```text
for phrase p in canonical phrase order:
  tracks with role in p, ordered: upper-role track first, then lower-role track   (single-role phrase: 그 track만)
  for track t in that order:
    for run r of t in p (performance order):
      condition = (t is lower-role and the upper-role track has a role in p) ? upperPath(p) : none
      plan r with entry y (if first run and adjacency holds) and condition
```

Intent preview에는 condition이 없다(standalone). Activity에는 비용이 없다.

### 2.7.3 Total order 증명 스케치

경로의 순서를 `(총비용, ord 수열의 사전식 순서)`로 정의한다. 비용은 Markov(인접 decision 쌍과 노드, 고정된 primary 선)이므로 backward DP의 최적부분구조가 성립하고, 같은 비용의 suffix 중 첫 원소 ord가 작은 쪽이 사전식으로 작다. 따라서 "동률이면 다음 ord 최소"를 매 단계 적용하면 전역적으로 (비용, 사전식) 최소 경로가 유일하게 선택된다. 후보 ord는 (kind, tone, pitch) 위의 total order이므로 결과는 입력 배열 순서·객체 삽입 순서와 무관하다.

### 2.7.4 Solver octave DP와 parity의 동일성

Solver는 Anchor tone으로 각 decision 후보를 제한한 격자(§3.5)에서 같은 recurrence를 쓴다. 제한 격자의 후보는 원래 격자의 ord를 **그대로 유지**한다(재번호 금지). 그러면 Anchor의 최적 경로 P*는 제한 격자에 포함되고, 제한 격자의 최솟값은 P*의 비용과 같으며, (비용, 사전식) 최소도 P*이다. 따라서 PitchLock이 없으면 Solver 경로 = Anchor 경로가 정리로 보장되고, 다르면 구현 결함이다.

## 2.8 Pair conditioning 항 (D7 → §5의 P2)

conditioned(lower-role) track의 run을 계획할 때, 같은 index decision에서 upper-role track이 sounding이고 그 경로 pitch가 `y_d`이면 다음을 더한다. upper가 rest인 decision에는 pair 항이 없다.

| 항 | 위치 | 조건 | 비용 |
|---|---|---|---|
| same pitch class | node | `pc(x) = pc(y_d)` | `5 · w_d` |
| spacing | node | `|midi(x) − midi(y_d)| > 19` | `3 · w_d` |
| harmonic second | node | `|midi(x) − midi(y_d)| mod 12 ∈ {1, 11}` | `6 · w_d` |
| parallel unison/octave | transition | `m ≠ 0 ∧ y_{d+1} ≠ y_d ∧ (|x−y_d| mod 12) = (|x'−y_{d+1}| mod 12) = 0` | `14` |
| parallel fifth | transition | 같은 조건, 두 값 모두 `7` | `6` |

hard 제약은 추가하지 않는다. 두 track은 strict placement로 lead 양쪽에 있으므로 unison collision이 불가능하다(`LocalSelectionConstraints.collisionPitches`는 v1.1에서 삭제).

## 2.9 Phrase 경계와 phrase-final 요약 (D6)

- phrase-final: §2.6.2의 node 항(+4)과 §2.6.3의 approach 항(+2/+6). "3rd/6th chord tone, leap(≥5) 없이 도달"을 선호한다. hard가 아니다.
- phrase 진입: §2.6.4 soft entry. phrase 경계의 hard leap는 v1.0.1과 같이 적용하지 않는다(WAG §9.7의 "boundary sustain lock"은 현재 코드에 해당 lock kind가 없으므로 v1.1에서도 해당 없음).
- 영향: Anchor/Solver에서 phrase p의 lock은 entry를 통해 p+1의 계획을 바꿀 수 있다. 이는 정상 divergence이며 parity 오류가 아니다(§4.3).

## 2.10 복잡도와 입력 한도

`src/domain/limits.ts`: `maxLeadAtoms=600`, `maxResolvedChordSpans=320`, `maxLocks=1000`, `maxGeneratedTrackPlans=2`, `maxPhraseRegions=80`.

```text
decisions per track     Q ≤ 600 (atoms) + 320 (chord boundaries) + 2·1000 (lock boundaries) = 2920
tones per chord         T = |canonical ParsedChord.tones| (ChordDegree 값 10종; 실제 ≤ 7)
octaves                 ≤ 11 (MIDI 0..127)
candidates per decision K ≤ 11·T + 2
successors per node     ≤ 3·T + 2   (hardMax ≤ 12 → ±12 semitone 창 안에 pc당 최대 3개 octave)
work per DP pass        ≤ Q · K · (3T + 2)          (T=10: 2920·112·32 ≈ 1.05e7 edge evaluations)
memory per run          O(Σ_d K_d) (J, next 배열)
passes per generation   Intent preview: Σ_phrase mapping 수 × track 수 (1 track: 2×1, 2 tracks: 2×2)
                        Activity: reachability만 (비용 없음, K·(3T+2) 비교)
                        Anchor: track당 1 (lower는 조건부 1)
                        Solver: track당 2 (재유도 1 + octave DP 1)
```

일반 곡(Q≈300, K≈20, 후속≈8)은 pass당 약 5만 edge, 전체 수 ms다. 최악 한도에서도 pass당 약 1e7, 전체 약 1e8 정수 연산으로 CPU 수 초 이내로 추정한다(unverified; 측정한 것은 prototype이 Appendix B 25 case의 planning을 기존 엔진 실행 포함 2초 미만에 끝낸 것뿐). 후보 truncation, beam, search budget은 두지 않는다. `GEN_SEARCH_BUDGET_EXHAUSTED`, `GEN_ANCHOR_LIMIT_EXCEEDED`는 계속 emit 금지.

## 2.11 Worked examples

아래 수치는 모두 §2.6 표로 손계산했고 prototype trace와 일치함을 확인했다. `c`=node cost, `J`=cost-to-go. 음이름 뒤 `*`는 NCT.

### 예제 1 — lead-NCT passing (`hm-original-lead-nct-passing-v0`)

preset simple(hardMax 7, preferredMax 4). Upper performer D4–C6(comfortable=preferred=hard). chord C 한 마디. lead C4(1박, offset 0, w=2+1=3), D4(1박, offset 1, w=2), E4(2박, offset 2, w=3+1=4). 한 run(0..2).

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

v1.0.1 출력은 `E4 E4 G4`(d1에서 LEGAL_CONTINUATION, lead와 M2 충돌)였다. v1.1은 평행 3도 `E4 F4 G4`이고 d1이 planned NCT다. Anchor 표현(§3.6):

```text
directive d0 : chord-tone, selectedTone = {degree 3, alteration 0, role third, origin quality}
directive d1 : planned-nct, contextChordSpanId = C span, nctPlanId = nct:simple:0:1:0:1/1:passing
directive d2 : chord-tone, selectedTone = {degree 5, ...}
NonChordTonePlan: kind passing, direction up, vocabulary lead-parallel, pitchClass {F, 0}, leadIntervalClass 3,
                  preparationDirectiveId = d0, resolutionDirectiveId = d2, resolutionDeadline = d2.start (beat 2),
                  contextChordSpanId = targetChordSpanId = C span
event d1     : note F4, source "planned-nct", originDirectiveId = d1 directive id
```

### 예제 2 — held syllable chord change (`hm-segment-b-held-chord-boundary-v0`)

simple. lead C4 온음표(가사 1개), chord C(0–2) → D(2–4). Upper D4–C6. atom이 chord 경계에서 두 decision으로 나뉜다. 둘 다 w = 3+1 = 4(2박, offset 0과 2 모두 strong).

```text
d0 C : E4 c0 | G4 c20 | C5 c36 | E5 c12 | G5 c32 | C6 c40
d1 D (final, lead C4 = D chord의 NCT이지만 run 마지막이므로 NCT 후보 없음):
       D4 c40 (M2 36 + final 4) | F#4 c24 (TT 20 + final 4) | A4 c0 (M6) | D5 c52 | F#5 c36 | A5 c12
T(E4→A4) = LEAP[5] 8 + knee 2·(5−4)=2 + (δ=0이라 step-lead 없음) + final-approach(m=5) 6 = 16
T(E4→F#4) = 0 ; T(E4→A5) = ∞ (m=17 > 7)
J_0(E4) = 0 + min(16 + 0, 0 + 24) = 16 → A4 ;  J_0(G4) = 20 + (G4→A4: m=2, 0) + 0 = 20
path = E4 → A4 (cost 16)
```

tritone으로 step하는 대신 M6로 5 semitone 이동한다. d1 event는 `lyricTokenIds=[]`(같은 음절, 새 lyric 없음), 다른 pitch이므로 tie 없음 — v1.0.1 §16과 동일.

### 예제 3 — phrase end (Appendix B `leaps-D`, `alto1`, phrase 2 끝)

standard(hardMax 9, preferredMax 5). Lower, alto F3–D5, comfortable A3–C5. 마지막 네 decision:

```text
d22 6:0 1박 w=3 A7 lead A4 : G4 c27 | E4 c15 | C#4 c0 | A3 c27 | G3 c45
d23 6:1 1박 w=2 A7 lead F#4 (Source-NCT): E4 c18 | C#4 c10 | A3 c0 | G3 c36 | D4* c1
       (D4* = F#4의 generic 3rd below, key D; 6th below = A3은 chord tone이라 NCT로 만들지 않음)
d24 6:2 2박 w=4 A7 lead E4 : C#4 c0 | A3 c20 (P5) | G3 c12 (M6 + comfortable 밖 3·4)
d25 7:0 4박 w=4 D  lead D4 (final): A3 c24 (P4 20 + final 4) | F#3 c12 (m6 0 + comfortable 밖 12)
```

D6 적용(v1.1):

```text
J25: A3 24, F#3 12
J24(C#4) = 0 + min(→A3: 4+2(step-lead)+2(final m=4) + 24 = 32, →F#3: 14+4+5+6 + 12 = 41) = 32
J24(G3)  = 12 + (→F#3: 0) + 12 = 24
J23(A3)  = 0 + min(→G3: 0 + 24, →C#4: 6 + 32) = 24
J23(D4*) = 1 + (→C#4: 0) + 32 = 33
J22(C#4) = 0 + min(→A3: 4 + 24 = 28, →D4*: 0 + 33) = 28
path(d22..d25) = C#4 A3 G3 F#3   (F#3 = D chord의 3rd, lead 아래 m6, step 도달)
```

D6 없이(final 항 0): `J22(C#4)` = min(→A3 28, →D4* 27) = 27이 되어 `C#4 D4* C#4 A3`(lead 아래 P4로 끝남)을 고른다. phrase-final 비용이 hollow 종지를 3rd 종지로 바꾸는 사례다(comfortable 밖 F#3의 비용 12를 감수).

### 예제 4 — pair conditioning (`hm-segment-b-pair-accepted-v0`)

standard. lead C4 D4 E4 G4(각 1박; w = 3,2,3,2), chord C. track h1 Upper D4–C6, track h2 Lower C2–B3(comfortable=preferred=hard). 두 phrase role: h1 upper(primary), h2 lower(conditioned).

primary(upper) standalone: `E4 F4* G4 C5`, cost 29.

lower standalone(조건 없음, 참고용): `E3 F3* G3 E3`, cost 12 — upper와 매 decision 같은 pitch class, E3→F3→G3에서 평행 8도 2회.

lower conditioned(실제 v1.1):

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

### 예제 5 — 진짜 reachability dead end (`hm-original-activity-hard-leap-dead-end-v0`의 v1.1 새 입력, §10.1)

simple(hardMax 7). Upper E4–D5. lead D4(1박, chord `Eno3no5` = E만), B4(1박, chord `Cno3no5` = C만), C4(2박, chord C).

```text
d0 C = {E4}          R0 = {E4}
d1 C = {C5}          |C5 − E4| = 8 > 7 → R1 = ∅ → rest (continuityState=continuous, hardLegalCandidateCount=0)
d2 C = {E4, G4, C5}  reentry → R2 = C
결과: E4 – rest – E4, candidate partial (H1-required coverage 누락) + LOCAL_REST_HARD_IMPOSSIBILITY
```

반대로 v1.0.1 fixture `hm-original-activity-hard-leap-dead-end-v0`(range E4–C5, lead C4 B4 C4, chord C)는 v1.0.1 greedy가 E4를 고른 뒤 dead end로 rest했지만, v1.1 reachability는 `G4 → C5 → G4`(C5는 lead B4와 m2, cost 26)로 경로가 존재하므로 rest하지 않는다(D10 "rest only on hard impossibility"). 이 fixture의 기대값은 `complete`로 바뀐다(§10.1).

---

# 3. Stage ownership과 표현

## 3.1 Intent: role preview

`planWagIntent`의 구조(phrase 순서, role hypothesis 생성, role-change cap, texture lock, harmonyExpectation, cadencePolicy, section intensity)는 그대로다. 바뀌는 것은 `evaluateRoleMapping`뿐이다.

```text
for each mapping hypothesis (v1.0.1 roleHypotheses 그대로):
  for each (track, role) in mapping:
    decisions = localDecisionsForPhrase(prepared, phrase)            -- extraBoundaries 없음
    sounding/rest = §2.3 reachability (ActivityLock 미적용: preview는 IntentLock만 읽음)
    plan each run with §2.7 (condition 없음, entry y = 이전 phrase 승자 mapping의 같은 track preview 경로 마지막 음)
  tuple = [ blockingDecisionCount (항상 0),
            localRestDurationBp, hardOnlyRangeDurationBp, preferredMissDurationBp,   -- v1.0.1과 같은 정의/분모
            standalonePlanCostSum,                                                     -- 이 phrase의 run cost 합(모든 track)
            roleChangeCount,
            ...canonicalTrackRoleTuple ]
winner = 최소 tuple 중 role-change cap 만족 첫 번째 (v1.0.1 그대로)
```

- persistent 의미는 `PhraseArrangementIntent.trackRoles`뿐이다. preview 경로는 저장하지 않는다.
- `GrammarCandidateTrace.score`에 `costUnit(standalonePlanCostSum)`을 넣는다(비semantic trace, digest 밖). 지금은 0.
- `grammarRuleIds`: `WAG_V1_0_1_ROLE_PREVIEW` → `WAG_V1_1_ROLE_PREVIEW`, `WAG_V1_0_1_SECTION_INTENSITY` → `WAG_V1_1_SECTION_INTENSITY` (digest projection 밖).
- `sectionSpreadRange`: `selectLocalHarmonyDecision(...).candidates` 대신 §2.4.1 chord-tone 열거(initial continuity, NCT 제외). 값은 v1.0.1과 동일하다.
- preview는 pair 조건을 쓰지 않는다(결정: 단순성, 측정 영향 없음 — 5곡 pair 구성에서 v1.0.1·v1.1 preview 모두 h1=upper).
- 측정: preview를 v1.0.1 role로 고정한 경우와 v1.1 preview의 지표 차이는 3/6 ±0.1pt, leap 53 vs 54 (Appendix C.4).

## 3.2 Activity

§2.3 reachability가 v1.0.1 `selectLocalHarmonyDecision(... restFallback)` 호출을 대체한다. persistent output(span, attack, evidence, metrics)과 digest projection은 불변이다. Activity는 pitch·tone·비용을 저장하지 않는다. NCT는 Activity 의미에 영향이 없다(NCT 후보는 reachability에 포함하지 않음).

## 3.3 Anchor

`planWagAnchor`:

1. grid = §2.2 Anchor grid.
2. §2.7.2 순서로 각 (phrase, track)의 run을 Activity span에서 얻는다(sounding decision의 최대 인접 연속열).
3. run 격자 구성: §2.4 후보 − AnchorLock 제한(§4.2). NCT 후보는 Activity run 경계 기준 first/last 제외. 계획 순서(upper 먼저)와 directive 방출 순서(5번, track ordinal)는 서로 독립이다.
4. DP(§2.7). conditioned track은 같은 phrase의 upper-role track의 **Anchor 경로**를 y로 쓴다. entry y는 같은 track의 이전 phrase Anchor 경로.
5. directive 방출: phrase(canonical) → track(canonicalOrdinal) → decision(performance) 순서로 v1.0.1과 같은 전역 `directiveOrdinal` 카운터를 증가시키며
   - CHORD_TONE 노드 → `{ kind: "chord-tone", id: anchorDirectiveId(preset, phraseOrdinal, trackOrdinal, position, ordinal), trackPlanId, position, chordSpanId, selectedTone }`
   - NCT 노드 → `{ kind: "planned-nct", id: anchorDirectiveId(...), trackPlanId, position, contextChordSpanId, nctPlanId: nctPlanId(preset, phraseOrdinal, trackOrdinal, position, kind) }` + `NonChordTonePlan`(§3.6)
6. `PhraseAnchorPlan.nctPlans` = 그 phrase의 NCT plan들(정렬은 digest projection이 담당).
7. 실패 처리: §3.4, §4.

Anchor는 octave를 저장하지 않는다(v1.0.1과 같음). NCT는 `pitchClass`와 `leadIntervalClass`로 semantic tone이 완전히 정해진다(simple interval, placement 방향이 octave를 유일하게 결정).

## 3.4 Activity–Anchor parity

```text
for each run R (Activity independent-note 최대 연속열):
  if any decision in R is not chord-eligible or the track has no role in R's phrase
      → WAG_V1_ACTIVITY_ANCHOR_FEASIBILITY_PARITY_MISMATCH (v1.0.1과 동일 조건)
  feasibleUnlocked = DP over R without AnchorLocks has finite cost     (§2.3 정리상 항상 true)
  feasibleLocked   = DP over R with AnchorLocks has finite cost
  if !feasibleUnlocked → WAG_V1_ACTIVITY_ANCHOR_FEASIBILITY_PARITY_MISMATCH (구현 결함)
  if  feasibleUnlocked && !feasibleLocked
      → STAGE_LOCK_SCOPE_INVALID { stage: "anchor", reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE",
                                   lockId: R 안의 첫 AnchorLock(position, 다음 lock id 사전순), trackPlanId, phraseId(location) }
```

AnchorLock 때문에 plan이 바뀌는 것(같은 run 다른 decision, 다음 phrase entry, 같은 phrase conditioned track)은 정상이다. parity 오류가 아니다.

## 3.5 Solver와 Anchor–Solver parity (D20)

`solveWagLocally`:

1. grid = Anchor grid (D21).
2. **재유도 parity**: §3.3의 Anchor 계획을 같은 입력(Activity, AnchorLock, PitchLock 없이)으로 다시 계산한다. 모든 sounding decision에서 재유도 노드와 persisted directive가 정확히 같아야 한다:
   - chord-tone directive ↔ CHORD_TONE 노드, `toneEqual(selectedTone, node.tone)`, `chordSpanId` 일치
   - planned-nct directive ↔ NCT 노드, plan의 `vocabulary`, `pitchClass`, `leadIntervalClass`, `kind`, `direction`, prep/resolution directive 위치 일치
   - 다르면 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH` (`details.reason = "ANCHOR_REDERIVATION_MISMATCH"`)
   - sounding decision에 directive가 없거나 rest decision에 directive가 있으면 같은 code (`reason = "ANCHOR_DIRECTIVE_MISSING"` / `"ANCHOR_ON_REST"`)
3. **octave 격자**: decision마다 후보를 directive로 제한한다(chord-tone: 같은 tone의 모든 octave 후보; planned-nct: 유일한 NCT pitch). ord는 원래 값 유지.
4. PitchLock(같은 phrase·track·decision start): locked pitch가 제한 후보 중 하나여야 한다. 아니면 `STAGE_LOCK_SCOPE_INVALID { stage: "solver", lockId, reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" }` (v1.0.1과 같은 reason). 맞으면 그 decision 후보를 그 pitch 하나로 제한.
5. DP(§2.7) — conditioned track은 같은 phrase upper-role track의 **Solver materialized 경로**를 y로, entry는 같은 track 이전 phrase의 materialized 마지막 음.
6. 제한 격자가 PitchLock 없이 infeasible → `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH(reason="ANCHOR_TONE_NOT_REALIZABLE")`. PitchLock이 있을 때만 infeasible → `STAGE_LOCK_SCOPE_INVALID(LOCK_INDUCED_NO_LEGAL_CANDIDATE, lockId=run 안 첫 PitchLock)`.
7. variant에 PitchLock이 하나도 없으면, 모든 track의 Solver 경로 pitch 수열 == 재유도 Anchor 경로 pitch 수열이어야 한다(§2.7.4 정리). 다르면 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH(reason="OCTAVE_PATH_DIVERGENCE")`.
8. event 생성: v1.0.1과 같되 NCT note는 `source: "planned-nct"`, `originDirectiveId` = planned-nct directive id. 모든 note에 `RealizedHarmonyAnchor` 1개(D32). `withTies`는 그대로(NCT는 인접 음과 pitch가 다르므로 tie 불가).
9. `realizedPitchByAnchorLockId`, `findPitchAnchorConflicts`, unconsumed PitchLock 처리는 그대로.
10. `WagLocalSolverOutput.generatedNctPlanCount: 0` 타입을 `generatedNctPlanCount: number`로 바꾼다(실제 NCT plan 수).

PitchLock은 tone을 바꿀 수 없다. 같은 run의 다른 decision octave, 다음 phrase entry, 같은 phrase conditioned track의 octave는 바뀔 수 있다(tone은 Anchor가 고정). v1.0.1에서도 PitchLock 이후 decision의 octave는 `previous` 변화로 바뀔 수 있었다.

## 3.6 타입 변경 (정확한 목록)

`src/domain/plans.ts`:

```ts
export type GeneratedNctVocabulary = "lead-parallel" | "colour-parallel";
export type NonChordTonePlan =
  | (NonChordTonePlanBase & {
      readonly kind: "passing" | "neighbor";
      readonly preparationDirectiveId: string;
      readonly direction: "up" | "down";
      readonly vocabulary: GeneratedNctVocabulary;        // NEW
      readonly pitchClass: SpelledPitchClass;             // NEW: Anchor-owned semantic tone
      readonly leadIntervalClass: 3 | 6;                  // NEW: simple generic interval to Lead
    })
  | (NonChordTonePlanBase & { readonly kind: "anticipation"; readonly preparationDirectiveId: string })        // 불변 (v1.1 미생성)
  | (NonChordTonePlanBase & { readonly kind: "suspension"; readonly preparationDirectiveId: string; readonly resolutionDirection: "down" | "up" }); // 불변
```

v1.1 NCT plan 값 규칙:

| 필드 | 값 |
|---|---|
| `id` | `nctPlanId(preset, phraseOrdinal, trackOrdinal, position, kind)` (`src/domain/ids.ts` 기존 함수) |
| `position` | NCT decision start |
| `contextChordSpanId` | NCT decision의 chord span |
| `targetChordSpanId` | resolution decision의 chord span |
| `preparationDirectiveId` / `resolutionDirectiveId` | 바로 앞 / 바로 뒤 decision의 chord-tone directive |
| `resolutionDeadline` | resolution decision start |
| `kind` | `sign(x − x_prev) == sign(x_next − x)` 이면 `passing`, 아니면 `neighbor` |
| `direction` | `x > x_prev ? "up" : "down"` |
| `vocabulary` | `lead-parallel` (§2.4.2) / `colour-parallel` (§2.4.3) |
| `pitchClass` | NCT pitch의 `{ step, alter }` |
| `leadIntervalClass` | g |

함께 바뀌는 곳:

| 파일 | 변경 |
|---|---|
| `src/domain/project.ts` `isNctPlan` | passing/neighbor의 exact key에 `vocabulary`, `pitchClass`, `leadIntervalClass` 추가, 값 검증(`["lead-parallel","colour-parallel"]`, `isSpelledPitchClass`, `3|6`) |
| `src/domain/digest/plans.ts` `nctProjection`, `canonicalAnchorPhrase` nct projection | passing/neighbor projection에 세 필드 포함 |
| `src/domain/project-integrity.ts` `nctSemanticProjection` | 세 필드 포함 |
| `src/grammar/solver.ts` `SolvedWagDecision` | `candidateFamily`, `rankTuple` 제거 → `candidateKind: "CHORD_TONE" \| "LEAD_PARALLEL_NCT" \| "COLOUR_PARALLEL_NCT"`, `nodeCost: number`, `incomingTransitionCost: number`, `originNctPlanId?: string` 추가 (비영구) |
| `src/grammar/solver.ts` `WagLocalSolverOutput` | `generatedNctPlanCount: number` |
| `src/grammar/local-selection.ts` | `selectLocalHarmonyDecision`, rank tuple, `V0HarmonyCandidateFamily`, `LocalSelectionConstraints` 삭제. `realizeSourceChordTone`과 canonical tone 정렬 helper만 남기고 파일명을 `source-chord-tones.ts`로 변경(`index.ts` export 갱신) |
| 새 `src/grammar/phrase-planner.ts` | 순수 planner (Appendix D) |
| 새 `src/grammar/phrase-planner-config.ts` | config JSON의 `phrasePlanner`/`generatedNct`/`pairConditioning` typed view + 모양 검증 |
| 새 `src/integrity/generated-nct-invariant.ts` | validator가 쓰는 독립 NCT 검사 (planner import 금지). edited snapshot은 이 검사를 재실행하지 않고 plan `pitchClass` 일치만 본다(§7.5) |

`HarmonyAnchorDirective`, `PhraseAnchorPlan`, `ArrangementAnchorPlan`, `GeneratedNoteEventPayload`, `RealizedHarmonyAnchor`, `ArrangementCandidate`, `FullSongMetrics`, `LocalRestDecisionEvidence`, lock 타입은 **불변**이다.

## 3.7 Provenance 체인

```text
candidate content digest → generated event id → trackPlanId → exact range
  → originDirectiveId → chord-tone: chordSpanId/selectedTone
                       → planned-nct: nctPlanId → NonChordTonePlan(context/target span, prep/resolution directive, vocabulary, pitchClass)
  → sourceLeadAtomizationDigest + leadAtomId (decision join)
```

v1.0.1 §21의 "`source="planned-nct"`는 v0 자동 output에 나타나면 안 된다"는 "D4/D5 invariant를 만족하는 경우에만 나타난다"로 바뀐다.

---

# 4. Locks

## 4.1 원칙

모든 기존 lock kind는 계획의 hard constraint이다(D10). 각 stage는 자기 lock만 읽고(Solver의 parity 재유도는 AnchorLock을 읽지만 Anchor 결정을 바꾸지 않는다), lock 위반·불가능은 owning stage에서 정직하게 block한다. 조용한 대체·rest 수리·re-tone은 없다.

## 4.2 Lock kind별

| lock | stage | v1.1 효과 | block 조건 (code / reason) |
|---|---|---|---|
| `texture` | Intent | v1.0.1 그대로: `UNISON` → Lead-only phrase, `TWO_PART_PARALLEL` → 생성; 다른 id 금지 | 다른 texture id: `STAGE_LOCK_SCOPE_INVALID / UNSUPPORTED_WAG_V1_TEXTURE_LOCK`; 상충 lock: `NO_ELIGIBLE_TEXTURE` |
| `placement-role` | Intent | role hypothesis 필터(그대로). 조건화 순서는 결과 role로 정해짐(upper=primary) | 가능한 mapping 없음: `TRACK_ROLE_CONFLICT` |
| `activity` rest | Activity | 해당 decision rest; run 분할(NCT first/last 규칙은 분할된 run 기준) | 없음 (덮는 decision이 없으면 `LOCK_TARGET_NOT_MATERIALIZED`, v1.0.1 그대로) |
| `activity` independent-note | Activity | rest fallback 금지 | role 없는 track: `INACTIVE_TRACK_SOUNDING`; reachable 후보 0: `STAGE_LOCK_SCOPE_INVALID / LOCK_INDUCED_NO_LEGAL_CANDIDATE` (stage activity) |
| `activity` 기타 state | Activity | 미지원 | `STAGE_LOCK_SCOPE_INVALID / UNSUPPORTED_WAG_V1_ACTIVITY` |
| `anchor-chord-tone` | Anchor | 그 decision 후보를 그 tone의 octave들로 제한, NCT 후보 제거(D4 "never over a lock that demands a chord tone") | tone이 chord에 없음: 기존 lock-scope 검사; rest decision 위: `ANCHOR_ON_REST`; 제한 후 run infeasible: `LOCK_INDUCED_NO_LEGAL_CANDIDATE` (§3.4) |
| `anchor-lead-derived`, `anchor-planned-nct` | Anchor | 미지원 (D23) | `STAGE_LOCK_SCOPE_INVALID / UNSUPPORTED_WAG_V1_ANCHOR` |
| `pitch` | Solver | 그 decision을 그 pitch로 제한(Anchor tone 실현 필수) | tone 불일치·range·placement 밖: `LOCK_INDUCED_NO_LEGAL_CANDIDATE`; 제한 후 run infeasible: 같은 reason (§3.5); decision start 아님: `LOCK_TARGET_NOT_MATERIALIZED` |

같은 decision의 AnchorLock 2개 이상 `MULTIPLE_ANCHOR_LOCKS`, PitchLock 2개 이상 `MULTIPLE_PITCH_LOCKS`, `POST_PITCH_LOCK_CONFLICT`, unconsumed lock `LOCK_TARGET_NOT_MATERIALIZED`는 v1.0.1 그대로.

## 4.3 Lock-induced divergence (재정의)

v1.0.1 코드는 "lock이 selector 승자와 다른 tone을 고른 뒤 나중 decision이 실패하면 그 lock을 탓한다"(`divergenceLockId`)였다. v1.1에서 실패는 항상 **run 단위**이므로 divergence 추적 변수는 필요 없다.

- **lock-induced divergence**: stage lock이 있을 때의 계획이 없을 때와 다른 것. 범위는 같은 run, 같은 track의 다음 phrase(entry), 같은 phrase의 conditioned track(upper에 대한 lock일 때). 정상 동작이며 진단을 만들지 않는다.
- **lock-induced no legal candidate**: run 격자가 그 stage의 lock 없이는 feasible인데 lock을 넣으면 infeasible. `STAGE_LOCK_SCOPE_INVALID { stage, lockId, reason: "LOCK_INDUCED_NO_LEGAL_CANDIDATE" }`, `lockId` = 그 run 안의 그 stage lock 중 (position, lock id) 최소. 다른 run·phrase로 전파되지 않는다(entry와 pair 항은 soft).
- lock 없이도 infeasible: Anchor는 `WAG_V1_ACTIVITY_ANCHOR_FEASIBILITY_PARITY_MISMATCH`, Solver는 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH` (구현 결함).

## 4.4 언제 stage가 block하는가 (요약)

```text
Intent    : TRACK_ROLE_CONFLICT, NO_ELIGIBLE_TEXTURE, STAGE_LOCK_SCOPE_INVALID(texture), 준비 단계 digest/registry 불일치
Activity  : STAGE_LOCK_SCOPE_INVALID(activity: UNSUPPORTED / INACTIVE_TRACK_SOUNDING / LOCK_INDUCED / LOCK_TARGET_NOT_MATERIALIZED)
Anchor    : parity mismatch, STAGE_LOCK_SCOPE_INVALID(anchor: UNSUPPORTED / ANCHOR_ON_REST / MULTIPLE / LOCK_INDUCED / NOT_MATERIALIZED)
Solver    : parity mismatch(REDERIVATION / NOT_REALIZABLE / OCTAVE_PATH_DIVERGENCE / DIRECTIVE_MISSING), STAGE_LOCK_SCOPE_INVALID(solver: ...)
Assembly  : GRAMMAR_BLOCKED(REQUIRED_LOCKED_HARMONY_UNAVAILABLE) — v1.0.1 그대로
Validator : §7 진단 하나라도
```

## 4.5 Product lock target (D23)

`src/product/workspace-controls.ts` `canonicalLockTargets`는 anchor target을 `directive.kind === "chord-tone"`인 directive에 대해서만 만든다(현재는 모든 directive). planned-nct note는 solver target(PitchLock, 그 NCT pitch 그대로)으로만 잠글 수 있다. `WorkspaceClient.tsx`의 planned-nct 분기는 도달 불가 코드가 된다(UI 변경 없음, D9). `lockFromCanonicalTarget`의 planned-nct 분기는 남겨도 되지만 호출되지 않는다.

---

# 5. Pair 설계 (D7)

## 5.1 D7 메커니즘에서의 이탈과 근거

D7은 "secondary voice를 primary에 조건화해 **pair 전용으로** 재계획하고, pair track projection = stored marginal 규칙을 secondary에 대해서만 완화"(이하 **P1**)를 제시했다. 코드를 읽은 결과 P1은 제품이 의존하는 보장을 깨므로, 가장 가까운 대안 **P2**를 명세한다.

**P2**: 한 phrase에서 두 track이 모두 role을 가지면 `upper` track(primary)은 standalone 최적선을 그대로 유지하고, `lower` track(conditioned)은 primary의 확정 선에 §2.8 비용을 더해 계획한다. 이 conditioned 선이 그 track의 **유일한 선**이며 Lead+lower marginal과 pair가 같은 선을 쓴다. dropout equivalence(WAG §24.1)는 바이트 동일로 유지되고, 완화되는 것은 WAG §18.1의 "다른 generated track을 보지 않고 생성"(secondary 한정)이다.

P1이 깨뜨리는 것 (증거):

1. **PitchLock 계약 (D10 위반)**. UI의 pitch lock target은 *현재 선택된 candidate*의 note에서 만들어진다(`src/product/workspace-controls.ts` `canonicalLockTargets`, candidate events 순회). Standard/Full의 기본 candidate는 pair이므로 사용자는 pair 안 secondary note를 잠근다. P1에서는 같은 track에 standalone 선(S)과 pair 선(C)이 공존하고 같은 position의 Anchor tone이 다를 수 있다. Solver는 PitchLock이 해당 선의 Anchor tone을 실현하지 못하면 stage 전체를 block하고(`src/grammar/solver.ts` `selectedCandidate`→`STAGE_LOCK_SCOPE_INVALID`), validator는 모든 candidate의 모든 track에서 PitchLock 일치를 요구한다(`src/grammar/validator.ts` `checkTrack` 끝 `PITCH_LOCK_MISMATCH`). 따라서 P1에서 사용자가 보이는 음을 잠그면 (a) variant 전체가 block되거나 (b) S 선에는 lock을 적용하지 않는 규칙을 새로 만들어야 한다(= lock 미준수 candidate를 내보냄). 둘 다 D10과 충돌한다.
2. **lock 대상의 주소 체계**. `AnchorLock`/`PitchLock` 타입(`src/domain/locks.ts`)과 `canonicalLockScopeKey`는 (phrase, track, position)만으로 대상을 정한다. 한 track에 두 선이 있으면 같은 주소가 두 directive를 가리켜 `canonicalLockTargets`가 같은 scope key의 target 두 개를 만들고, `upsertCanonicalStageLock`이 하나를 지운다. P1은 directive에 line 구분자를 추가하고 ordinal을 정하는 5곳(`pipeline.ts candidateOrdinals`, `validator.ts contextFor`, `candidate-evidence.ts canonicalPathKey`, `project-integrity.ts anchorDirectiveOrdinalRegistry`, `edited-snapshot-authority.ts ordinals` — 모두 `(position, trackOrdinal)`만으로 정렬)의 정렬 키를 바꿔야 한다. 바꾸지 않으면 같은 (position, track)의 두 directive ordinal이 배열 순서에 의존해 candidate content digest가 입력 순서에 민감해진다.
3. **연습 일관성**. 현재 계약 §19("한 pair 안의 Upper/Lower event는 각 marginal sibling과 byte-identical")와 validator dropout 검사는 "어떤 voice-set candidate로 연습해도 같은 파트를 배운다"를 보장한다. P1에서는 "Lead + H2"로 연습한 가수가 trio에서 다른 음을 부른다.

P2의 대가 (측정, standard, 최종 비용표): Lead+lower marginal의 duet 품질이 standalone 최적보다 낮다 — conditioned 선 3rd/6th 57.2%, hollow 38.4%, 2nd/7th 3.5% (같은 track을 조건 없이 계획하면 89.8% / 9.9% / 약 0.2%). 반대로 조건화를 끄면 pair doubled 84.5%, harmony 간 평행 8도 155/185로 baseline보다 나빠진다(Appendix C.2). 즉 D7의 pair 목표는 secondary의 duet 품질을 대가로만 달성된다. 이는 trio를 완성하기 위한 구조적 결과다(§10.3). P1이었다면 별도 sibling으로 standalone duet을 제공할 수 있었다. 이 trade-off는 product owner 질문 Q1이다(§12.2). 우회: 두 번째 가수만 있는 날은 첫 번째 track을 `enabled=false`로 두면 남은 track이 standalone으로 계획된다(기존 기능).

## 5.2 조건화 순서 (D17)

phrase마다 `upper` role track이 primary, `lower` role track이 conditioned다. 근거:

- 측정(standard, pair 2구성 × 5곡): upper-primary — doubled 18.0%, ∥ 6.0%, conditioned 선 3/6 57.2%; "standalone 품질 key 최선이 primary"(rest·hardOnly·planCost, 이 코퍼스에서는 대부분 lower가 이김) — doubled 22.9%(목표 초과), ∥ 4.2%, conditioned 선 3/6 50.0%.
- 음악: upper harmony는 melody 위 바깥 성부로 가장 잘 들리며, lower가 triad를 아래에서 완성하는 배치가 worship trio의 일반적 voicing이다(판단, 청취 미검증).
- 영속 필드가 필요 없다: role은 Intent plan에 이미 있다. Anchor·Solver·validator가 같은 규칙으로 재현한다.

role이 phrase마다 바뀌면(standard cap 1, full cap 2) 조건화 방향도 phrase마다 바뀐다. 각 track의 entry continuity는 자기 이전 phrase 선을 쓴다.

## 5.3 불변식

```text
I1  각 generated track은 variant당 정확히 하나의 선(이벤트 열)을 가진다.
I2  pair candidate의 각 track projection == 그 track marginal candidate의 projection (dropout equivalence, v1.0.1 정의 그대로)
I3  conditioned 선도 모든 marginal hard check(§7.1)를 단독으로 통과한다 (non-compensation 유지).
I4  primary 선은 같은 입력에서 Intent·Anchor가 condition 없이 계산하는 standalone 계획과 같다(같은 phrase의 entry는 자기 이전 phrase 선).
I5  conditioning은 비용만 더하고 hard constraint를 더하지 않는다 → conditioned track의 feasible 집합 = standalone feasible 집합 → Activity span 동일.
I6  generated NCT는 자기 track의 chord-tone 이웃에만 의존한다(peer-dependent provenance 없음). conditioning은 provenance가 아니라 계획 입력이다.
```

## 5.4 Candidate 집합, 순서, default

| 항목 | v1.1 |
|---|---|
| candidate | Lead-only, track별 marginal(Intent 선택 track, perceptible), pair(두 complete marginal, upper/lower, pairScreen 통과) — v1.0.1과 같음 |
| marginal 순서·H1/H2 label | v1.0.1 `h1Compare` 그대로(D18): status → localRestBp → hardOnlyBp → preferredMissBp → preferredLeapExcessSemitoneSum → totalMotionSemitones → leadProximityDurationBp → trackOrdinal → role → contentDigest. 조건화 순서와 독립 |
| pairScreen | 그대로(strict order, double booking, overlap ≥ 1 pulse, three-distinct ≥ 2) |
| candidate ordering / default | v1.0.1 `ordering` 그대로 (Standard/Full: pair → best complete marginal → Lead-only(expectation none일 때만); Simple: pair 없음) |
| `candidateHarmonyRoles` | 그대로(`marginals` 순서의 index 0=H1, 1=H2) |

`product-core.test.ts`의 "canonical ordinal 2 is H1" 기대값은 유지된다(h1 performer comfortable E4–E4 → hardOnly 열세 → h2가 H1). 이 경우 h1은 upper(primary)이고 h2는 lower(conditioned)이지만 label은 H1=h2다(label은 조건화 순서와 무관).

## 5.5 Pair metric (비영구, `WagPairMetrics` 확장)

```text
fewerThanThreePitchClassDuration : lead·upper·lower 모두 sounding인 decision 중 pc 집합 크기 < 3 인 duration
jointMoveCount                   : 같은 phrase 연속 decision에서 두 harmony 모두 pitch가 바뀐 횟수
parallelPerfectCount             : 그중 |upper−lower| mod 12 가 전후 같고 ∈ {0, 7} 인 횟수
```

기존 `overlapDuration`, `threeDistinctPitchDuration`, `threeDistinctPitchDecisionCount`, `dropoutParity`, `upperLowerSpreadSemitones` 유지.

## 5.6 Validator pair 검사

v1.0.1 그대로: 두 marginal 통과, strict order(`PAIR_STRICT_ORDER`), double booking, overlap/perceptibility, dropout equivalence(`WAG_V1_DROPOUT_PROJECTION_MISMATCH`), peer anchor 누설(`PEER_ANCHOR_IN_MARGINAL`). 추가 없음. validator는 conditioned 선이 "최적"인지 검사하지 않는다(생성기 재실행 금지, 독립성 유지). 최적성은 Solver parity(§3.5)가 보장한다.

---

# 6. Preset, config, version, digest

## 6.1 Knob 위치와 값

| knob | 위치 | simple | standard | full | 비고 |
|---|---|---:|---:|---:|---|
| `preferredMaxLeapSemitones` | preset profile (불변) | 4 | 5 | 7 | 의미 변경: leap 비용 knee(+2/semitone) (D14) |
| `hardMaxLeapSemitones` | preset profile (불변) | 7 | 9 | 12 | hard prune (불변) |
| `allowColorTones` | preset profile (불변) | false | true | true | false면 color-role chord tone `+4·w` |
| `maxRoleChangesPerSection` | preset profile (불변) | 0 | 1 | 2 | 불변 |
| lead-parallel NCT | WAG config `generatedNct.presetEnablement` | on | on | on | D4 |
| colour-parallel NCT | WAG config `generatedNct.presetEnablement` | off | off | on | D5 |
| pair conditioning | WAG config `pairConditioning` | (pair 없음) | on | on | 두 track이 role을 가질 때 |
| 모든 비용 상수 | WAG config `phrasePlanner`, `generatedNct`, `pairConditioning` | 공통 | 공통 | 공통 | §2.6 |

`PresetDifficultyProfile`, `PROFILE_PAYLOADS`(`src/domain/config.ts`), `presetProfileVersion`, preset digest는 바꾸지 않는다(D12). 이유: `validateHarmonyProjectIntegrity`가 `project.presetProfiles`를 현재 registry와 exact 비교한다(`src/domain/project-integrity.ts` 1238–1241행). profile을 바꾸면 한 번도 생성하지 않은 프로젝트까지 load가 실패한다.

planner는 상수를 TS 상수로 복제하지 않고 `loadFrozenWagAuthority().grammarConfig`에서 읽는다(`phrase-planner-config.ts`가 모양을 검증: 배열 길이 12/13, 모두 non-negative safe integer, preset enablement 키 3개). 따라서 WAG config digest가 실제 사용 값을 묶는다.

## 6.2 WAG config 변경 요약

정확한 내용은 Appendix A의 유도 스크립트(v1.0.1 JSON → v1.1.0 JSON)가 유일한 정의다.

| 키 | 변경 |
|---|---|
| `semanticVersion`, `grammarVersion`, `registryGrammarVersion`, `strategyId`, `versions` | 새 값 |
| `candidateFamilies`, `rankTupleLeadChordTone`, `rankTupleLeadSourceNct`, `leadProximityOrdinals`, `rangeBandOrdinals` | 삭제 |
| `candidateKinds`, `phrasePlanner`, `generatedNct`, `pairConditioning` | 추가 |
| `hardCandidateFilters`, `activityPolicy`, `canonicalPathKeyPolicy`, `featureFlags`, `metricsPolicy`, `pairPolicy`, `roleMappingPreviewKey`, `solverLimitsPolicy`, `stageOwnership` | 갱신 |
| 나머지(`authority`, `presetProfiles`, `presetProfileDigest`, `diagnosticExtension`, `failurePolicy`, `lasiPolicy`, `perceptibility`, `toneSpellingPolicy`, …) | 불변 |

## 6.3 Version 문자열 (D28, D29)

| registry field | v1.0.1 | v1.1 |
|---|---|---|
| `grammarVersion` | `grammar-v1.0.1` | `grammar-v1.1.0` |
| `plannerVersion` | `planner-v2-wag1-v0-r1` | `planner-v3-wag1-1-r1` |
| `activityPlannerVersion` | `activity-planner-v2-lead-coupled-v0-r1` | `activity-planner-v3-reachability-r1` |
| `anchorPlannerVersion` | `anchor-planner-v2-b15-local-v0-r1` | `anchor-planner-v3-phrase-dp-r1` |
| `solverVersion` | `solver-v2-b15-local-v0-r1` | `solver-v3-phrase-dp-r1` |
| `assemblerVersion` | `assembler-v2-lasc-v0-r1` | `assembler-v3-conditioned-pair-r1` |
| `validatorVersion` | `validator-v2-lasi-v0-r1` | `validator-v3-lasi-nct-r1` |
| `metricsVersion` | `metrics-v2-lasi-v0-r1` | `metrics-v3-lasi-nct-r1` |
| `presetProfileVersion`, `candidateProjectionVersion`, `diagnosticRegistryVersion`, `editMaterializerVersion`, `domainSchemaVersion`, 나머지 | — | **불변** |

수정 위치: `src/app/algorithm-version-registry.ts`, `src/grammar/authority.ts` `WAG_VERSION_BINDINGS`/`FROZEN_WAG_AUTHORITY.grammarVersion`, freeze manifest `algorithmVersions`, config JSON `versions`(스크립트가 생성).

## 6.4 Digest

| authority | v1.0.1 | v1.1 |
|---|---|---|
| WAG config semantic digest (8개 WAG-owned config digest field 공통) | `5a71f18d5687c4884f8dad209c162f39b8152c1e3030fc4af4b429c7c41f4482` | `74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f` |
| WAG config pretty-file sha256 | `676780f8…330d` | `ab5172d5d1e202fbd373bc68e75df2e4382b27fafcceb10aaa471528a4120b31` (23092 bytes) |
| preset profile digest | `ae0fce2a…d681` | 불변 |
| diagnostic baseline / extension / full registry | `96e396a1…` / `aee570a5…` / `0bdb9f50…` | 불변 (99 codes) |
| accompaniment config digest | — | 불변 |
| contract md sha256, README_APPLY sha256, freeze json sha256 | `ee09ded7…`, `5c8c704f…`, `3ded5968…` | M4에서 재계산(§6.5) |

검증: v1.0.1 JSON에 같은 절차를 적용하면 `semanticDigest` = `5a71f18d…`, sha256 = `676780f8…`가 재현된다(이 문서 작성 시 확인). 따라서 위 v1.1 값은 Appendix A 스크립트 출력과 정확히 같아야 한다.

## 6.5 Frozen artifact 재생성 절차 (M4에서 이 순서로)

1. `node <Appendix A 스크립트> src/grammar/worship-arrangement-grammar-v1.0.1.canonical.json src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json` (M2에서 이미 생성·커밋됨). `semanticDigest(JSON.parse(file))`와 `binaryDigest(bytes)`가 §6.4 값과 같은지 테스트로 확인.
2. `git rm src/grammar/worship-arrangement-grammar-v1.0.1.canonical.json`; `.gitattributes`의 해당 줄을 `src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json -text`로 교체.
3. `src/grammar/authority.ts`: import 경로, `FROZEN_WAG_AUTHORITY.grammarConfigDigest = 74bb0c…`, `grammarVersion = "grammar-v1.1.0"`, `WAG_VERSION_BINDINGS` 갱신. 나머지 digest 상수 불변.
4. `src/app/algorithm-version-registry.ts` 갱신(§6.3).
5. `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md`를 §9대로 개정 → `binaryDigest`로 sha256 계산.
6. `README_APPLY.md` 갱신(semantic version 1.1.0, grammarVersion, contract sha256(5번), config sha256/semantic digest(§6.4), 나머지 불변 값, 파일 목록의 config 경로) → sha256 계산.
7. `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.freeze.json` 갱신: `manifestSchema: "hm-wag-freeze-manifest-v6"`, `semanticVersion: "1.1.0"`, `registryGrammarVersion`, `algorithmVersions`(= 새 registry 전체), `algorithmConfigDigestBindings`(8개 모두 `74bb0c…`), `files`(README_APPLY sha(6번), md sha(5번), 새 config 경로·sha·semanticDigest, baseline·extension 불변), `contractStatus: "AMENDED_V1_1_FROZEN_FOR_IMPLEMENTATION"`, `createdDate`(개정일), `deferred`에서 `B3-N`, `controlled-generated-NCT`, `phrase-final-refinement`, `generalized-joint-H2-search`를 제거하고 `"general-generated-NCT(suspension,anticipation,escape)"`, `"K-best-phrase-bank"`, `"joint-trio-search"`를 추가, 새 키 `amendment: { from: "1.0.1", to: "1.1.0", design: "docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md" }`. 그 다음 freeze json sha256 계산.
8. `src/grammar/authority.test.ts` `FILE_DIGESTS`의 6개 경로·값을 갱신(config 경로 포함), 테스트 제목의 `v1.0.1` → `v1.1`.
9. `README.md` 8행·23행의 `frozen WAG v1.0.1` → `frozen WAG v1.1.0`; `docs/HARMONYMAKER_V0_IMPLEMENTATION_HANDOFF.md`와 `docs/implementation/SEGMENT_B_HANDOFF.md` 맨 위에 "이 문서의 `KEEP_WAG_V1_0_1`과 v1.0.1 hash는 역사 기록이며 현재 권위는 WAG 1.1.0(설계: 이 문서)"이라는 한 문단만 추가(본문은 역사 증거로 수정하지 않음). 다른 `docs/implementation/*REPORT*.md`는 수정하지 않는다.
10. commit 후, `.github/workflows/runtime-closure.yml`의 `git diff --exit-code 82c01d28… -- docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.freeze.json src/grammar/worship-arrangement-grammar-v1.0.1.canonical.json`를 `git diff --exit-code <M4 commit SHA> -- docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.freeze.json src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json`로 바꾸는 별도 commit(M4b). SHA는 commit 전에는 알 수 없으므로 두 commit이 필요하다.

---

# 7. Validator, diagnostics, metrics

## 7.1 Validator `checkTrack` 변경

현재 `src/grammar/validator.ts` 285행의 `event.source !== "anchor" → GENERATED_ILLEGAL_NCT(NON_ANCHOR_AUTOMATIC_SOURCE)`와 296–306행의 chord-tone 검사를 다음으로 교체한다. 나머지 검사(range, crossing, N.C., lyric, tie, hard leap, realized anchor, atom timing, perceptibility, PitchLock)는 그대로 모든 note에 적용한다.

```text
source == "anchor":
    directive = directiveById[originDirectiveId] 가 chord-tone, 같은 track/position, chordSpanId == span(event)  (아니면 WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH, 기존)
    pitch class == realizeTone(span.root, selectedTone)                                                    (아니면 GENERATED_CHORD_ROLE_CONFLICT / SOURCE_TONE_ILLEGAL, 기존)
source == "planned-nct":
    generatedNctInvariant(...) 위반마다 GENERATED_ILLEGAL_NCT { reason, candidateId, trackPlanId } (range = event.range)
그 외 source:
    GENERATED_ILLEGAL_NCT / NON_ANCHOR_AUTOMATIC_SOURCE (기존)
```

`generatedNctInvariant` (`src/integrity/generated-nct-invariant.ts`, planner를 import하지 않는 독립 구현). 입력: event, 같은 track의 시간순 이전·다음 event, anchor plan, effective chord timeline, atomization, source(key, meter), preset id, anchor locks, phrase. 검사와 reason:

| # | 조건 | reason |
|---|---|---|
| 1 | directive가 planned-nct이고 같은 track, `position == event.start`, `contextChordSpanId == span(event).id`; `nctPlans`에 `nctPlanId` 존재, plan.position == event.start | `NCT_DIRECTIVE_MISMATCH` |
| 2 | plan.kind ∈ {passing, neighbor}, `vocabulary` 존재 | `NCT_PLAN_SHAPE` |
| 3 | `colour-parallel`이면 preset == full | `NCT_VOCABULARY_DISABLED` |
| 4 | lead-parallel: lead pc ∉ chord pc / colour-parallel: lead pc ∈ chord pc | `NCT_LEAD_CONDITION` |
| 5 | colour-parallel: onset이 strong이 아님(§2.6.1) | `NCT_STRONG_ONSET` |
| 6 | `rangeDuration(event) ≤ primaryPulse(event.start)` | `NCT_TOO_LONG` |
| 7 | event pc ∉ chord tone pc | `NCT_IS_SOURCE_CHORD_TONE` |
| 8 | event.pitch.step ∉ chord tone steps | `NCT_LETTER_CLASH` |
| 9 | event.pitch.alter == keyAlter(key, step); generic interval to lead == plan.leadIntervalClass ∈ {3,6}, simple, semitone ∈ {3,4}/{8,9}, placement 방향 일치; `{step,alter} == plan.pitchClass` | `NCT_NOT_KEY_DIATONIC_THIRD_OR_SIXTH` |
| 10 | 이전 event가 note, `end == event.start`, 같은 phrase, `source="anchor"`, `originDirectiveId == plan.preparationDirectiveId`, diatonic step | `NCT_NOT_STEP_APPROACHED` |
| 11 | 다음 event가 note, `start == event.end`, 같은 phrase, `source="anchor"`, `originDirectiveId == plan.resolutionDirectiveId`, `start == plan.resolutionDeadline`, diatonic step, `targetChordSpanId == span(next).id` | `NCT_NOT_STEP_LEFT` |
| 12 | kind/direction이 세 pitch에서 §3.6 규칙과 일치 | `NCT_KIND_DIRECTION_MISMATCH` |
| 13 | 같은 track·position에 `anchor-chord-tone` lock 없음 | `NCT_UNDER_CHORD_TONE_LOCK` |

10·11은 "run 첫/끝 아님", "NCT–NCT 인접 없음", "같은 run"을 함께 보장한다. 이 표가 A9 invariant의 정의다.

추가로 `validateWagCandidate`는 candidate track의 모든 planned-nct directive가 정확히 하나의 event로 실현되는지 확인한다(아니면 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH / NCT_DIRECTIVE_UNREALIZED`). canonical path key 정규식의 prefix를 `wag1-phrase-v1`로 바꾼다(D25; Lead-only `wag1-phrase-v1|tx=0`). `independentStandaloneKey`와 `independentCandidateOrder`는 불변(D18).

validator 독립성 테스트(`validator.test.ts` 첫 테스트)에 "`phrase-planner`, `phrase-planner-config`를 import하지 않는다"를 추가한다.

## 7.2 Full/pair 검사

불변(§5.6).

## 7.3 Diagnostic registry (D22)

새 code 없음. `GENERATED_ILLEGAL_NCT`(baseline: blocking, blocksGeneration=true, blocksComplete=true, scope validation)를 재사용한다. 따라서 baseline·extension JSON, `DIAGNOSTIC_CODES`(`src/domain/diagnostics.ts`), registry version/digest, 99 count가 모두 불변이고 `authority.test.ts`의 99 단언과 `src/domain/ids-diagnostics.test.ts`는 변경되지 않는다. 새 안정 reason 문자열: §7.1 표 13개, `NCT_DIRECTIVE_UNREALIZED`, Solver의 `ANCHOR_REDERIVATION_MISMATCH`, `ANCHOR_DIRECTIVE_MISSING`, `OCTAVE_PATH_DIVERGENCE`, migration의 `WAG_AUTHORITY_SUPERSEDED`. 기존 reason(`ANCHOR_TONE_NOT_REALIZABLE`, `LOCK_INDUCED_NO_LEGAL_CANDIDATE`, `ANCHOR_ON_REST`, …)은 그대로.

## 7.4 Metrics

### `FullSongMetrics` (candidate에 영속, 3곳 동일 구현 — D30)

| field | v1.1 정의 | 구현 위치 |
|---|---|---|
| `sourceChordRespect` | numerator = `source="anchor"` note 중 chord tone인 수, denominator = `source="anchor"` note 수 (NCT 제외) | `pipeline.ts fullSongMetrics`, `integrity/candidate-evidence.ts deriveCandidateEvidence`, `integrity/edited-snapshot-validation.ts sourceChordRespect`(편집 note는 §7.5) |
| `plannedNctResolution` | denominator = candidate에 포함된 track의 NCT plan 수, numerator = 그중 그 track에 `originDirectiveId == resolutionDirectiveId`이고 `start ≤ resolutionDeadline`인 note가 있는 plan 수. 0/0이면 `NO_EVALUABLE_ITEMS` | 세 곳. edited-snapshot-validation 117–121행은 numerator 규칙은 같지만 denominator가 anchor plan의 **모든** track plan이므로(track 필터 없음) marginal snapshot에서 100% 미만이 된다 → `plans`를 snapshot track id로 필터링하도록 수정 |
| 나머지 | 불변 | — |

생성 결과는 정의상 항상 n/n이다. candidate-evidence의 재유도가 pipeline과 바이트 동일해야 project integrity가 통과한다(`project-integrity.ts` 723행 `Candidate metrics differ from independent rederivation`).

### `WagMarginalMetrics` (비영구, pipeline 내부)

삭제: `legalContinuationCount/Duration`, `lowMotionCount/Duration`, `contextualChordToneCount/Duration`(v1.0.1 family 기반). `thirdSixthRelationDuration`은 family가 아니라 generic class 3/6 직접 계산으로 변경. 추가: `holdCount`, `holdDuration`(motion 0), `generatedNctCount`, `generatedNctDuration`, `colourNctCount`, `phraseFinalThirdSixthCount`, `phraseFinalCount`. `h1Compare`가 쓰는 필드(`localRestDurationBp`, `hardOnlyRangeDurationBp`, `preferredMissDurationBp`, `preferredLeapExcessSemitoneSum`, `totalMotionSemitones`, `leadProximityDurationBp`)는 정의 불변.

## 7.5 Edited snapshot validation (D33)

`src/integrity/edited-snapshot-validation.ts`:

- note가 chord tone이 아닐 때 `GENERATED_CHORD_ROLE_CONFLICT`를 내는 155행 검사에서, `originDirectiveId`가 planned-nct directive이고 note `{step, alter}`가 그 plan의 `pitchClass`와 같으면 면제한다(source가 `user-edit`이어도, 예: set-tie 편집). D4 이웃 조건은 snapshot에서 재검사하지 않는다(사용자 편집 맥락).
- `sourceChordRespect`: 면제된 note를 분모·분자에서 제외.
- `plannedNctResolution`: 기존 구현 유지.
- `materializeEditedArrangement`(`edited-snapshot-authority.ts`)는 불변. planned-nct note를 rest로 바꾸는 편집은 기존 `preservesRequiredAnchorProvenance`에 의해 계속 거부된다.

## 7.6 Candidate evidence (`src/integrity/candidate-evidence.ts`)

`canonicalPathKey` prefix 변경(D25), §7.4 metric 두 개 변경. coverage 유도는 불변.

---

# 8. 호환성과 migration (D8)

## 8.1 오늘 일어나는 일 (코드 근거)

| 저장물 | 경로 | v1.1 배포 직후 현재 코드 동작 |
|---|---|---|
| IndexedDB 프로젝트 (`harmonymaker-v0/projects`) | `local-project-store.ts` 78행 `load → importHarmonyProject` | fresh 또는 generation-stale variant가 하나라도 있으면 `validateHarmonyProject`가 blocked: fresh variant는 `project-integrity.ts` 1043–1044행 `Intent planner/grammar version mismatch`(ALGORITHM_CONFIG_MISMATCH), `staleFrom≠intent`인 generation-attempted variant는 934행 `retained version registry mismatch`; → `project-transfer.ts` 91행 `throw RangeError("PROJECT_INTEGRITY_INVALID")` → load reject. **프로젝트를 열 수 없다.** (`staleFrom="intent"`인 non-generation variant는 1041행에서 검사 없이 통과한다 — 이 경우도 §8.3이 reset한다) |
| export 파일 (`.harmonymaker.json`) | `ProjectLibrary.tsx` 27행, `WorkspaceClient.tsx` 311행 → `importHarmonyProject` | 위와 같음 → import 실패 |
| empty variant만 있는 프로젝트 | 같음 | preset profile이 불변(D12)이면 통과. preset profile을 바꿨다면 1241행에서 모든 프로젝트가 실패했을 것 |
| EditedArrangementSnapshot / OutputEdit | variant 내부; `project-integrity.ts` 849–855행(validator/metrics version·config digest 비교) | 위 throw 경로의 일부 |
| PracticeShare (서버) | `practice-share.ts` 78–87행 payload(schemaVersion 4)에 WAG version/digest 없음; `shared-practice.ts` `materializeSharedPractice`는 WAG 검증 없음 | **영향 없음.** 기존 share는 그대로 재생된다 |
| share 생성 복구 envelope | `share-create-recovery.ts` | WAG 무관, 영향 없음 |
| 서버 DB (PostgreSQL) | `src/server/persistence` | 프로젝트를 저장하지 않음(share·OMR·quota만). migration 14 불변 |
| score workspace / import draft | `algorithmVersions`는 `performanceExpander/chordTimelineResolver/sourceLeadAtomizer`만 봉인(`step3ImportVersionsFromRegistry`) | 영향 없음 |
| 배포 전에 열린 탭 | — | 구 bundle이 구 registry로 계속 동작(영향 없음, unverified). reload 후 §8.3 경로 |

## 8.2 필요한 호환성

README "Migration 및 deployment contract": 최초 production은 clean DB에서 시작하고 "최초 live production migration/version이 이후 durable-data upgrade compatibility baseline"이다. production은 가동되지 않았다(같은 README "외부 검증으로 남은 항목"). 따라서 durable data 하위호환 의무는 없다. 남는 요구는 개발·preview 사용자의 로컬 데이터(IndexedDB, export 파일)가 **throw하지 않고 정직하게 열리는 것**과 기존 share 재생 유지다. v1.1은 첫 production 이전에 배포되어야 하며, 그 이후의 WAG 변경은 별도 durable migration 설계가 필요하다(§12.1 R7).

## 8.3 의도된 동작 (D24)

`src/product/project-transfer.ts`에 pre-validation 변환을 추가한다(기존 `migrateMissingCandidateHarmonyRoles`와 같은 패턴).

```ts
const SUPERSEDED_WAG_GRAMMAR_VERSIONS: readonly string[] = ["grammar-v1.0.1"];

async function resetSupersededWagVariants(value: unknown): Promise<unknown> {
  if (!isPlainRecord(value) || value.schemaVersion !== 9 || !isPlainRecord(value.variants)) return value;
  const registry = (await loadFrozenWagAuthority()).diagnostics;
  let changed = false;
  const entries = await Promise.all(Object.entries(value.variants).map(async ([presetId, variant]) => {
    if (!isPlainRecord(variant) || variant.lifecycle === "empty") return [presetId, variant] as const;
    const previous = nestedValue(variant, "intentPlan", "grammarVersion");
    if (typeof previous !== "string" || !SUPERSEDED_WAG_GRAMMAR_VERSIONS.includes(previous)) return [presetId, variant] as const;
    changed = true;
    const generation = isPlainRecord(variant.generationResult) ? variant.generationResult : undefined;
    const count = (field: unknown) => Array.isArray(field) ? field.length : 0;
    const diagnostics = await createDiagnostics([{
      code: "ALGORITHM_CONFIG_MISMATCH",
      severity: "warning",
      messageKo: "이전 편곡 엔진(WAG 1.0.1)으로 만든 결과는 WAG 1.1에서 다시 생성해야 합니다. 원본·가수·잠금 설정은 유지되었습니다.",
      details: {
        stage: "migration", reason: "WAG_AUTHORITY_SUPERSEDED", previousGrammarVersion: previous,
        previousLifecycle: String(variant.lifecycle),
        discardedCandidateCount: count(generation?.candidates),
        discardedOutputEditCount: count(variant.outputEdits),
        discardedEditedSnapshotCount: count(variant.editedSnapshots),
      },
    }], registry);
    return [presetId, { lifecycle: "empty", presetId, diagnostics }] as const;
  }));
  return changed ? { ...value, variants: Object.fromEntries(entries) } : value;
}

// importHarmonyProject:
const validation = await validateHarmonyProject(
  migrateMissingCandidateHarmonyRoles(await resetSupersededWagVariants(value)), registry);
```

규칙:

- reset 대상은 `intentPlan.grammarVersion`이 **알려진 superseded 값**일 때만이다. 다른 불일치(위조·손상)는 지금처럼 integrity 실패로 남는다(조용한 수리 금지).
- 보존: `source`, `chordTimelineState`, `sourceLeadAtomizationState`, `presetProfiles`, `performers`, `trackPlans`, `assignments`, `settings`, `locksByPreset`, `selectedPresetId`. 버림: 그 variant의 plan·candidate·OutputEdit·EditedSnapshot·`activeArrangement`·`lastBlockedAttempt`·기존 diagnostics.
- 남긴 diagnostic은 location이 없어 `assertDiagnosticReferences`를 통과하고, `empty` variant의 diagnostics는 blocking 판정에 쓰이지 않는다(`project.ts`에서 variant diagnostics severity를 읽는 곳 없음). 재생성 성공 시 `generateProjectVariant`가 variant를 교체하며 diagnostic도 사라진다(`workspace.ts` 150–159행).
- 보존된 lock이 v1.1에서 실현 불가능하면(예: v1.0.1 pitch로 만든 PitchLock이 v1.1 Anchor tone과 다름) 재생성은 Solver에서 정직하게 block된다(`STAGE_LOCK_SCOPE_INVALID`, `lastBlockedAttempt` 기록). lock을 자동 삭제하지 않는다(사용자 의도). Q3(§12.2).
- 멱등: reset된 variant는 `empty`라 다시 대상이 아니다. `rememberTransfer` 캐시는 registry key가 바뀌므로 miss한다.
- IndexedDB의 원본 bytes는 다음 save 때 덮어쓴다. load만으로는 쓰지 않는다.
- share, 서버 DB, workspace: 변경 없음.

## 8.4 하지 않는 것

v1.0.1 artifact를 v1.1 의미로 변환하지 않는다(WAG §5.4 "기존 Plan/Candidate를 새 semantics로 migration하지 않는다" 유지). v1.0.1 코드가 v1.1 프로젝트를 읽는 forward compatibility는 요구하지 않는다.

---

# 9. Spec amendment 목록

M4에서 `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.md`를 아래대로 개정한다. "이식"은 이 문서의 해당 절을 의미 변경 없이 옮겨 적는다는 뜻이다(문체만 spec 체로). 표에 없는 절은 불변이다.

| WAG 절 | 개정 |
|---|---|
| 머리말 1–18행 | 제목 3행 `### Frozen v0 Implementation Contract` → `### Frozen Implementation Contract — v1.1 amendment`. `Semantic Version: 1.1.0`, `grammarVersion: grammar-v1.1.0`, config 경로 `...-v1.1.0.canonical.json`, config digest `74bb0c…799f`, 작성 기준일 줄 아래 `개정일: <M4 날짜> (v1.0.1 → v1.1.0, 설계 docs/implementation/WAG_v1.1_PHRASE_PLANNING_DESIGN.md)`. preset·diagnostic digest 줄 불변 |
| §0 선언 블록 | `CONTROLLED_GENERATED_NCT_REQUIRED_FOR_V0 = NO`, `PHRASE_FINAL_REFINEMENT_REQUIRED_FOR_V0 = NO`를 유지하고 그 아래 새 블록 추가: `V1_1_PHRASE_PLANNING = REQUIRED`, `V1_1_CONTROLLED_GENERATED_NCT = LEAD_PARALLEL_ALL_PRESETS + COLOUR_PARALLEL_FULL_ONLY`, `V1_1_PHRASE_FINAL_REFINEMENT = SOFT_COST`, `V1_1_SECOND_VOICE = UPPER_PRIMARY_LOWER_CONDITIONED_SINGLE_LINE`. 0절 목록 4번 "B3, 생성 NCT … 발명하지 않는다"에 "v1.1이 명시한 범위 밖에서"를 덧붙임 |
| §0.1 | 새 단락 "v1.1 amendment 기준선": base commit `29a5b94`, 설계 문서 경로, 측정 증거 요약(§1.2 표) |
| §3.1 | "B1.5-style local source-chord selection" → "phrase 단위 결정적 DP planning (§14)"; "legal continuation 및 low-motion fallback" 삭제; 추가: "lead-parallel generated NCT (§11.5)", "full 전용 colour-parallel NCT", "phrase-final soft refinement와 phrase 진입 soft continuity", "upper-primary / lower-conditioned 두 번째 성부 (§18)" |
| §3.2 표 | `B3-N whole-phrase planning` → `phrase DP planning: v1.1 included (K-best bank 제외)`; `generated passing/neighbor…NCT` → `lead/colour-parallel passing·neighbour: v1.1 included; anticipation/suspension/escape: deferred`; `controlled vocal NCT vocabulary` → `v1.1 limited (§11.5)`; `phrase-final/cadence special refinement` → `v1.1 soft cost only`; `generalized H2 joint search/refinement` → `v1.1 conditioned lower only; joint search deferred`. 나머지 행 불변 |
| §5.1 | 문장 "Human-facing semantic version은 `1.0.0`" → "`1.1.0`", "`grammar-v1.0.1`" → "`grammar-v1.1.0`". 표를 §6.3 값으로 교체 |
| §5.2 | digest 값 8곳 + 본문 값 → `74bb0c…799f` |
| §5.3 | 끝에 "v1.1은 registry를 변경하지 않는다(99 codes, digest 불변)" 한 줄 |
| §5.4 | 끝에 §8.3 규칙 요약(superseded variant reset, 보존·폐기 목록, diagnostic) |
| §5.5 | 4번 → "generated NCT는 §11.5 범위만, Pad·suspension·expressive branch는 0개"; 7번 → "WAG v1.1은 exact candidate 격자 전체에 대한 phrase DP이며 truncation·beam·budget이 없다" |
| §6 | 표 아래 한 단락: preferredMaxLeap은 §14.3 knee, allowColorTones=false는 비용(§14.2) |
| §7.1 | `TWO_PART_PARALLEL` 설명 끝 "두 generated track이 있으면 같은 marginal grammar가 각 track에 독립 적용된다" → "두 track이 같은 phrase에 있으면 upper는 standalone, lower는 upper에 조건화된다(§18.1)" |
| §8.2 | tuple 5·6번을 `standalonePlanCostSum`으로 교체(§3.1). "frozen pure selector의 baseline dry-run" → "standalone phrase planner preview(§14, IntentLock만)" |
| §9.2 | 본문 전체를 §2.3 reachability로 교체(이식). pseudo-code 포함 |
| §9.5 | §3.4 parity 정의로 교체(이식) |
| §9.7 | "새 pitch는…"(유지) 다음에 "phrase 진입 soft continuity 비용(§14.5)은 hard leap가 아니다" 추가 |
| §10 | "v0 generated NCT boundary는 존재하지 않는다" → "generated NCT는 기존 decision 위에서만 생기며 새 boundary를 만들지 않는다". Solver grid = Anchor grid 문장 추가(D21) |
| §11.1 | `V0HarmonyCandidateFamily` → `HarmonyCandidateKind = CHORD_TONE \| LEAD_PARALLEL_NCT \| COLOUR_PARALLEL_NCT \| REST` |
| §11.2 | "Scale degree 또는 key-only diatonic note를 Source chord 밖에서 삽입하지 않는다" → "… 삽입하지 않는다. 유일한 예외는 §11.5의 generated NCT다" |
| §11.5 (신설) | 이 문서 §2.4.2–§2.4.4, §2.5 #6 이식 |
| §12.2 | 첫 문장 앞에 "v1.1에서 chord-aware 3rd/6th는 family가 아니라 vertical 비용(§14.2) 결과다" |
| §13 | 목록을 §2.5로 교체 |
| §14 | 전체를 "Exact phrase planner"로 교체하고 하위 절을 다음처럼 둔다(이 표의 다른 행이 이 번호를 참조): 새 §14.1 = 이 문서 §2.6.1(weight), §14.2 = §2.6.2(node), §14.3 = §2.6.3(transition, preferred knee 포함), §14.4 = §2.8(pair 항), §14.5 = §2.6.4 + §2.9(entry, phrase-final), §14.6 = §2.7(DP·tie-break·증명 스케치·§2.7.4 정리), §14.7 = §2.4.5(후보 ordinal). v1.0.1 §14.1–§14.5(rank tuple)는 삭제 |
| §15.1 | 4번 다음 "NCT 노드는 planned-nct directive + NonChordTonePlan(§3.6 값 규칙)"; `phraseAnchorPlan.nctPlans = []` 블록 삭제; `anchor-planned-nct` lock 문단 유지 |
| §15.2 | 본문을 §3.5로 교체(이식). "future lookahead = none" 블록 삭제 |
| §15.3 | "PitchLock은 Anchor tone을 re-tone하거나 뒤 decision의 path를 조용히 재설계할 수 없다" → "… re-tone할 수 없다. 같은 run의 octave와 다음 phrase entry, 같은 phrase conditioned track의 octave는 DP 결과로 바뀔 수 있다" |
| §16.1 | 끝에 "split된 held decision 위에서도 §11.5 조건을 만족하면 NCT가 가능하다" |
| §17.4 | "각 line을 Lead와 독립 생성한 후에만 pair를 만든다" → §5.2 조건화 순서 |
| §18.1 | "선택된 role mapping에 대해 각 track을 다른 generated track을 보지 않고 생성한다" → "두 track이 같은 phrase에 있으면 upper-role track은 다른 track을 보지 않고, lower-role track은 upper-role track의 확정 선을 비용 입력으로만 보고 생성한다(§14.4). 각 track은 variant당 하나의 선만 가진다". 목록의 "no peer-dependent provenance"는 유지(조건화는 provenance가 아님) |
| §18.3 | 8번 "peer-dependent NCT/meaning 없음" → "peer-dependent NCT provenance 없음 (NCT는 자기 track chord-tone 이웃에만 의존)" |
| §18.4 | 끝에 "lower-conditioned 선도 §24.2를 단독 통과해야 한다. 조건화는 marginal admission ticket이 아니다" |
| §19.2 | 끝에 "H1 label은 §18.1 조건화 순서와 독립이다" |
| §20.2 | "unresolved NCT IDs = []" 유지(설명 추가: NCT는 같은 run 안에서 해결) |
| §20.4.1 | `wag1-local-v1` → `wag1-phrase-v1` (Lead-only key 포함) |
| §21 | "`source="planned-nct"`는 v0 자동 output에 나타나면 안 된다" → "§11.5 invariant를 만족할 때만 나타난다". §21.1 trace의 `candidateFamily`/`rankTuple` → `candidateKind`/`nodeCost`/`incomingTransitionCost` |
| §22.1 | config 경로·digest·sha256 교체 |
| §22.2 | "grammar ID와 `grammar-v1.0.1`" → "`grammar-v1.1.0`"; "Anchor selected tones" 뒤 "및 NonChordTonePlan" |
| §22.4 | digest 값 교체 |
| §24.2 | "no generated NCT" → "generated NCT는 §7.1 표의 13개 조건 전부(이 문서 §7.1 이식)" |
| §24.4 | "phase-final protrusion proxy" 다음 "phrase-final 3rd/6th 비율" 추가 |
| §25.1 | legal continuation/low-motion/contextual 행 삭제; hold, generated NCT(종류별), phrase-final 3rd/6th 추가 |
| §25.2 | fewer-than-three-pitch-class duration, harmony 간 parallel perfect 비율 추가 |
| §25.3 | `plannedNctResolution`과 `sourceChordRespect`를 §7.4 정의로 교체 |
| §26.2 | 끝에 "v1.1 추가 code 없음; NCT 위반은 GENERATED_ILLEGAL_NCT + §7.1 reason" |
| §27 | `hm-original-lead-nct-passing-v0` assertion → "lead-parallel passing NCT (E4 F4* G4)"; `hm-original-activity-hard-leap-dead-end-v0` 입력을 예제 5로 교체(assertion: reachability rest); §10.2 새 fixture 목록 추가 |
| §28.1 | `pitch class ∈ exact ParsedChord.tones`와 `planned NCT = false` → "source=anchor note는 chord tone; source=planned-nct note는 §11.5 invariant"; pair 블록 불변 |
| §29 | 3번 digest 값 교체, 9번 "deferred feature flag가 모두 false이고 generated NCT plan count가 0" → "v1.1 feature flag가 config와 일치하고 모든 generated NCT가 invariant 충족" |
| §29.2 (신설) | "v1.1 amendment closure": 이 문서 §1.2 수용 표와 M6 증거 |
| §30 | 변경 이력에 한 줄: "1.0.1 → 1.1.0: §31 1·2·3·7 제한 채택 (설계 문서 경로)" |
| §31 | 1·2·3·7 항목에 "(v1.1에서 제한 채택, 범위는 §3.2)" 표시 |
| Appendix A | selector pseudocode → Appendix D(이 문서) 이식 |
| Appendix B | "upper = generateStandalone… lower = generateStandalone…" → "upper = standalone; lower = conditioned(upper)" |
| Appendix C | C.2를 예제 1로 교체(v1.0.1의 "E4 may win"은 더 이상 사실이 아님), C.3에 예제 2 수치 추가, 새 C.6 pair 예제 4 |
| Appendix D ledger | `B1_5_LOCAL_SELECTOR = REQUIRED` → `PHRASE_DP_PLANNER = REQUIRED`; `SOURCE_CHORD_TONE_ONLY_GENERATED_NOTES = REQUIRED` → `SOURCE_CHORD_TONE_OR_CONTROLLED_NCT = REQUIRED`; `STANDALONE_FIRST_PAIR_SECOND = REQUIRED` 유지 + `LOWER_CONDITIONED_ON_UPPER = REQUIRED`; `GENERATED_NCT = DEFERRED` → `GENERATED_NCT = LEAD_PARALLEL_AND_FULL_COLOUR_ONLY`; `B3 = DEFERRED` → `B3_N = PHRASE_DP_ONLY`, `B3_E = DEFERRED`; `PHRASE_FINAL_REFINEMENT = DEFERRED` → `SOFT_COST`; `CONFIG_SEMANTIC_DIGEST` 값 교체 |

함께 개정: `docs/WORSHIP_ARRANGEMENT_GRAMMAR_v1.freeze.json`(§6.5-7), `README_APPLY.md`(§6.5-6), `README.md`(§6.5-9), handoff 두 문서의 머리 문단(§6.5-9), `.github/workflows/runtime-closure.yml`(§6.5-10). `docs/HARMONYMAKER_SPEC_v3.1.5.md`는 수정하지 않는다(product invariant 불변).

---

# 10. Test plan

## 10.1 기대값이 바뀌는 기존 테스트

| 파일 | 바뀌는 것 | 새 기대 |
|---|---|---|
| `src/grammar/local-selection.test.ts` | `selectLocalHarmonyDecision` 기반 테스트 전부 무효 | 파일을 `source-chord-tones.test.ts`로 바꾸고 "frozen source chord-tone spelling"과 "frozen source chord semantics" describe만 유지(`realizeSourceChordTone`, sus/omit/extension/slash/N.C.). "unrepresentable altered tone excluded"·"all unrepresentable → rest"는 planner 후보 열거 테스트로 옮김(§10.2). selector describe 2개는 삭제(대체: `phrase-planner.test.ts`) |
| `src/grammar/lifecycle.test.ts` | describe 제목 `v1.0.1` | `v1.1`. 기대값 유지(role preview 결과, evidence, N.C., 6/8, 2/4, lock 분할, 위조 거부). "emits durable R7 hard-impossibility evidence"는 정적 불가능(range C4–C4) 입력이라 유지 |
| `src/grammar/solver.test.ts` | 제목; `generatedNctPlanCount`가 number 타입 | 첫 테스트(lead C4 D4, D4가 run 마지막이라 NCT 없음) 기대값 그대로 유지. 새 테스트 추가(§10.2) |
| `src/grammar/pipeline.test.ts` | path key prefix | 64행 정규식 `^wag1-phrase-v1\|tx=2\|d=0,tr=1,`. 나머지 유지(split-grid 테스트는 run 2가 D4로 시작하므로 NCT 0 → `plannedNctResolution` 0/0 유지) |
| `src/grammar/validator.test.ts` | 제목; 독립성 검사 | `phrase-planner` import 금지 단언 추가. 기존 corruption 테스트는 첫 note(run 첫 decision = chord tone)를 바꾸므로 유지. hard-leap 테스트는 둘째 note가 NCT일 수 있어 `GENERATED_ILLEGAL_NCT`가 추가로 나올 수 있으나 `arrayContaining`이므로 통과 |
| `src/grammar/segment-b.test.ts` | 제목 | 유지(101회 결정성, rename 불변성, held lyric) |
| `src/grammar/fixtures.ts` | 두 fixture | `hm-original-lead-nct-passing-v0.expectedOutcome = "lead-parallel-passing-nct"`; `hm-original-activity-hard-leap-dead-end-v0` 입력을 예제 5로 교체(`generatedRanges: [{E4, D5}]`, chords `Eno3no5@0, Cno3no5@1, C@2`, lead `D4 B4 C4(2)`), 기대 `partial` + `LOCAL_REST_HARD_IMPOSSIBILITY` 유지. 새 fixture 추가(§10.2) |
| `src/grammar/fixture-conformance.test.ts` | 없음 | 새 fixture가 `REQUIRED_SEGMENT_B_FIXTURE_IDS`에 들어가면 자동 포함 |
| `src/grammar/authority.test.ts` | 6개 file sha, 제목, config import 경로 | §6.5-8 |
| `src/domain/digest/plans.test.ts` | 16행 NCT plan 객체 | `vocabulary: "lead-parallel", pitchClass: {step:"F",alter:0}, leadIntervalClass: 3` 추가; 새 필드 변경이 digest를 바꾸는지 테스트 1개 추가 |
| `src/product/product-core.test.ts` | 없음(H1 key 불변) | "canonical ordinal 2 is H1" 기대 유지. 실패하면 D18 위반 |
| `src/domain/project-integrity.test.ts`, `pickup-project-integrity.test.ts`, `residual-parity.test.ts`, `plans-locks.test.ts` | 없음 예상 | 재실행으로 확인 (unverified: 이 테스트들이 생성 pitch를 고정하는지 전수 확인하지 않음) |
| `src/import/workspace/*.test.ts`, `src/import/musicxml/rhythm-only.test.ts`, `src/server/omr/pipeline-determinism.test.ts` | `generateProjectVariant` 경유 | 상태(complete 등)·결정성만 단언하므로 유지 예상 (unverified) |

## 10.2 새 테스트

### `src/grammar/phrase-planner.test.ts` (M2)

1. weight: 4/4 offset 0/1/2/3, 2/4 offset 0/1, 6/8 offset 0/(1/2)/(3/2); 길이 1/2, 1, 2 pulse.
2. node cost: §2.6.2 각 행 1개 이상(예: m2 `13·w`, compound 3rd `0+3·w`, comfortable 밖, preferred 밖, colour policy simple, NCT 두 종류, final, pair 3항).
3. transition cost: §2.6.3 각 행(knee, step-lead 2/5, oblique, parallel perfect with lead, final approach, pair 8도 14/5도 6, hard prune, NCT 비step prune).
4. `LEAP`이 index 3..12에서 강증가, `LEAP[0..2] = 0` (D2 단언).
5. NCT 후보: C major lead D4 upper → F4(3rd), B4(6th); lower → B3(3rd), F3(6th); Eb major lead F4 upper → Ab4(3rd, 3 semitones), D5(6th, D♮, 9 semitones); A natural minor lead B4 upper → D5(3rd), G5(6th, G♮); C major의 E7 chord에서 lead B4 colour(full) upper → 3rd D5는 chord tone이라 제외, 6th G5(G♮)는 chord의 G#과 letter clash로 제외; chord tone pc 제외(lead F#4 over A7 lower → 6th A3 제외, 예제 3); chromatic lead: G#4 in C upper → B4(3), E5(8) 둘 다 허용, Db4 in C upper → F4(4) 허용·B4(10, 증6도) 제외; range 밖 제외; dur > pulse 제외; run 첫/끝 제외; anchor-chord-tone lock 위치 제외; colour는 full만, strong onset 제외.
6. DP 정확성: 고정 seed 의사난수(테스트 전용 LCG)로 decision 2–6개, 후보 1–6개 격자 500개를 만들어 brute-force 열거의 (비용, ord 사전식) 최소와 DP 결과가 같음.
7. 결정성: 같은 격자의 후보 입력 배열을 역순·셔플해도 경로 동일.
8. 정리(§2.7.4): 무작위 격자에서 최적 경로 tone으로 제한한 격자의 DP가 같은 경로를 반환.
9. 예제 1–5 golden: 경로와 표시된 J 값 전부.
10. reachability: 예제 5 rest, 옛 greedy dead-end 입력 rest 없음.

### `src/grammar/phrase-planner-config.test.ts` (M2)

v1.1 JSON의 semantic digest = `74bb0c…`, sha256 = `ab5172…`, typed view 값이 §2.6 표와 같음, 잘못된 모양(길이 11 배열, 음수, preset 키 누락) 거부.

### 새 Segment B fixture (M3, `fixtures.ts` + conformance 자동 포함)

| id | 입력 | 기대 |
|---|---|---|
| `hm-v1-1-greedy-dead-end-resolved-v0` | 옛 dead-end 입력(E4–C5, C4 B4 C4, C, simple) | complete, rest 0, upper `G4 C5 G4` |
| `hm-v1-1-lead-parallel-passing-lower-v0` | 기본 melody C D E G, lower C2–B3, simple | complete, lower `E3 F3* G3 E3`, NCT plan 1개, plannedNctResolution 1/1 |
| `hm-v1-1-colour-candidate-v0` | upper D4–C6, chord C, lead `E4(1) G4(½) A4(½) G4(2)`; standard와 full 각각 (입력은 Appendix B.3 builder로 만든다 — `createWagFixtureInput`은 이 비정수 onset 입력에서 `SOURCE_REVISION_MISMATCH`로 준비 실패함을 관찰, 원인 미확인) | 두 preset 모두 complete, 경로 `C5 E5 F5* E5`(cost 5). full에서만 d1(G4, offset 1, ½박, weak)에 colour 후보 B4(node cost 3)가 격자에 존재하고 선택되지 않음(planner trace 단언). colour가 실제로 선택되는 증거는 §10.3 full golden(colour 33개) |
| `hm-v1-1-phrase-final-v0` | standard, upper D4–C6, chords F@0, G@2, C@3, lead A4 F4 D4 C4 (각 1박) | upper `C5 A4 G4 E4` (final = C chord 3rd, d2에서 G4·B4 동률 → ord로 G4) |
| `hm-v1-1-pair-conditioned-v0` | `hm-segment-b-pair-accepted-v0` 입력 | upper `E4 F4* G4 C5`, lower `G3 G3 G3 E3`, pair projection == marginal projection |
| `hm-v1-1-nct-anchor-lock-v0` | lead-nct-passing 입력 + d1(D4)에 `anchor-chord-tone` G lock | complete, d1이 chord tone G4, NCT 0 |
| `hm-v1-1-nct-pitch-lock-valid-v0` | lead-nct-passing 입력 + d1 PitchLock F4 | complete, d1 = F4 planned-nct |
| `hm-v1-1-nct-pitch-lock-invalid-v0` | 같은 입력 + d1 PitchLock F#4 | blocked, `STAGE_LOCK_SCOPE_INVALID`/`LOCK_INDUCED_NO_LEGAL_CANDIDATE` (stage solver) |
| `hm-v1-1-reachability-activity-lock-v0` | 예제 5 입력 + d1에 `independent-note` ActivityLock | blocked at activity, `LOCK_INDUCED_NO_LEGAL_CANDIDATE` |

### Solver/validator 단위 (M3)

- `solver.test.ts`: (a) 재유도 parity — anchor plan의 한 directive tone을 다른 합법 tone으로 위조하고 digest를 재계산해도 `WAG_V1_ANCHOR_SOLVER_SELECTION_PARITY_MISMATCH / ANCHOR_REDERIVATION_MISMATCH`; (b) PitchLock이 다른 octave를 고정하면 같은 run 다음 decision octave가 바뀔 수 있고 tone은 불변; (c) PitchLock 없는 variant에서 `OCTAVE_PATH_DIVERGENCE`가 나지 않음; (d) atom 중간 AnchorLock 위치가 Solver grid에 포함됨(D21).
- `validator.test.ts`: §7.1 표 13개 reason 각각을 만드는 corruption(예: NCT note pitch를 chord tone으로, 다음 note를 leap으로, plan vocabulary를 colour로(standard), duration 늘림(grid 위반과 별개로 NCT_TOO_LONG), letter clash 위조 chord 등) + `NCT_DIRECTIVE_UNREALIZED`.
- `src/integrity/generated-nct-invariant.test.ts`: 위 13조건 직접 단위 테스트.
- `edited-snapshot` 테스트(기존 product-core의 snapshot describe에 추가): NCT note에 set-tie 편집 → snapshot valid; NCT note pitch를 다른 non-chord pitch로 → `GENERATED_CHORD_ROLE_CONFLICT`(invalid status); NCT note를 rest로 → `EDIT_MATERIALIZATION_BLOCKED / required-anchor-provenance`.
- `candidate-evidence`: NCT 포함 candidate의 metrics 재유도 == pipeline (project integrity complete).

### Migration (M5)

- `src/product/project-transfer.test.ts`(신규): M0에서 v1.0.1 엔진으로 만든 실제 export 파일 `src/product/__fixtures__/wag-v1.0.1-generated-project.json`(standard, 2 tracks, OutputEdit 1개와 EditedSnapshot 1개 포함)을 import → throw 없음, 모든 non-empty variant가 `empty` + diagnostic 1개(`reason=WAG_AUTHORITY_SUPERSEDED`, discarded counts 정확), source/performers/assignments/locks/settings가 바이트 동일, 다시 export→import 멱등, `generateProjectVariant` 성공.
- 위조: `grammarVersion: "grammar-v0.9"`(목록에 없음)인 variant는 reset되지 않고 `PROJECT_INTEGRITY_INVALID`.
- `MemoryLocalProjectStore` 왕복.
- `workspace-controls`: planned-nct directive가 anchor target에 없음, PitchLock target에는 NCT note 포함.

## 10.3 회귀 수용 테스트 `src/grammar/regression/wag-v1-1-regression.test.ts`

입력: Appendix B.1 곡 5개 × B.2 구성 5개, preset `standard`(그리고 정보용 `full`). 각 case를 `planWagIntent → planWagActivity → planWagAnchor → solveWagLocally → assembleWagGeneration → validateWagAssembly`로 실행하고, validator `valid=true`를 먼저 단언한다.

rows와 lines: rows = 각 phrase(canonical 순서)의 `localDecisionsForPhrase(prepared, phrase)`를 이어 붙인 것(lock 없음 → Solver grid와 동일). track line = row마다 그 track `SolvedWagDecision.selectedPitch`의 MIDI 또는 null. 두 track 구성에서 `track:h2`가 모든 phrase에서 `lower`임을 단언한다(이 코퍼스의 secondary 정의).

metric 정의(Appendix B.4 코드가 정본; 아래는 요약):

```text
for each line (pooled over 25 cases and all tracks):
  prev = none
  for each row:
    if row.lead == null or row.chord not ok: prev = none; continue
    if h == null: rests += dur; prev = none; continue
    beats += dur; cls = |h − lead| mod 12
    third/sixth if cls ∈ {3,4,8,9}; second/seventh if cls ∈ {1,2,10,11}; tritone if cls = 6; hollow otherwise (0,5,7)
    offChord if pc(h) ∉ chord pcs
    if prev and prev.phrase == row.phrase:
      moves++; move = |h − prev.h|; leadMove = lead − prev.lead; motion += move; maxLeap = max
      leaps5 if move ≥ 5 ; stepLeadLeaps if move ≥ 5 ∧ 1 ≤ |leadMove| ≤ 2 ; held if move = 0 ∧ leadMove ≠ 0
      follows if h ≠ prev.h ∧ sign(h − prev.h) = sign(leadMove) ∧ |move − |leadMove|| ≤ 1
    phrase-final(이 line에서 그 phrase의 마지막 non-null row): finals++; final36 if chord tone ∧ cls ∈ {3,4,8,9}; finalSmooth if approach ≤ 4 (approach = 같은 phrase 직전 sounding row와의 move, 없으면 0)
    prev = {lead, h, phrase}
pair (two-track cases; a = track:h1, b = track:h2):
  for rows with lead, a, b all non-null: pairBeats += dur; doubled if |{lead, a, b} mod 12| < 3
  for index i > 0 with a_{i−1}, b_{i−1} non-null, same phrase, a_i ≠ a_{i−1}, b_i ≠ b_{i−1}:
     jointMoves++; parallel if (|a_{i−1} − b_{i−1}| mod 12) = (|a_i − b_i| mod 12) ∈ {0, 7}
dur = row duration in quarter notes (exact; 이 코퍼스는 이진 분수라 number로 정확)
```

단언(standard):

| id | 단언 | 측정값 |
|---|---|---|
| A1 | second ≤ 0.020 · beats | 12.5 / 1110 |
| A2 | thirdSixth ≥ 0.760 · beats | 876 / 1110 |
| A3 | stepLeadLeaps ≤ 31 | 23 |
| A4 | leaps5 ≤ 71 | 53 |
| A5 | follows ≥ 0.450 · moves | 463 / 890 |
| A6 | doubled ≤ 0.200 · pairBeats | 57 / 316 |
| A7 | parallel ≤ 0.100 · jointMoves | 8 / 133 |
| A8a | tritone ≤ 28/1110 · beats | 3 |
| A8b | maxLeap ≤ 9 | 7 |
| A8c | held ≤ 371/890 · moves | 140 |
| A8d | motion/moves ≤ 1681/890 | 1651/890 |
| A8e | rests ≤ 3 (beats) | 3 |
| A8f (조정) | non-secondary hollow ≤ 154/792 · nonSecondaryBeats | 96.5 / 792 |
| A8g (조정) | pooled hollow ≤ (207.5/1110 + 0.020) · beats | 218.5 / 1110 |
| A8h (신규) | non-secondary final36 ≥ 49 (of 50) 그리고 finalSmooth ≥ 30 | 50, 45 |
| A8i | beats == 1110 그리고 moves == 890 (같은 grid) | 1110, 890 |
| A9 | validator valid, NCT invariant 위반 0, offChord ≤ 0.200 · beats | 0, 135.5/1110 |
| G | golden: Appendix B.5의 모든 raw 값과 정확히 같음 | — |

조정 근거(D26):

- **hollow**: pair 목표 A6(<3 pitch class ≤ 20%)은 lead가 chord root 또는 5th일 때 한 harmony가 lead와 완전 4/5도가 되어야만 달성된다(예: lead C, upper E(3도), triad 완성 lower = G, lead 아래 P4). 측정 frontier(Appendix C.3): doubled를 20% 이하로 둔 모든 비용 설정에서 pooled hollow 18.4–20.6%(C.3 표); 18.7% 이하는 P4·P5 비용을 6–7로 올려 2nd/7th가 1.6%(목표 2% 한계)로 오르는 설정에서만 0.2pt 차로 가능했다(코퍼스 과적합으로 판단해 채택하지 않음). conditioned 선의 hollow 상승은 trio 완성의 대가이고, non-secondary 선은 19.4% → 12.2%로 개선된다.
- **off-chord**: D4/D5가 의도적으로 만드는 값이다. 의미 있는 단언은 "모두 유효 NCT"(A9)다.
- **phrase-final**: baseline은 final 3rd/6th 68/70이지만 approach ≤ 4 semitone은 42/70. v1.1은 non-secondary에서 50/50, 45/50; secondary는 final triad 완성을 위해 10/20이 P4/P5다(예: lead Eb4, upper G4, lower Bb3). pooled final36(60/70)은 baseline보다 낮으므로 측정 범위를 non-secondary로 정한다.

정보용(full, 단언 아님 — golden만): Appendix B.5.

## 10.4 Prototype과 명세의 차이

없음(알려진 것). 확인한 동등성: (1) prototype은 track별 song 전체를 한 번에 계획하지만 코퍼스의 두 track 구성은 모든 phrase에서 h1=upper라 phrase-major 순서와 동일; (2) prototype preview의 bp 반올림 `Math.round`는 양수에서 `roundHalfUp`과 동일; (3) lock 없음 → Intent grid = Solver grid; (4) 코퍼스는 4/4만 사용. 구현 결과가 golden과 다르면 이 네 가지를 먼저 확인하고, 그래도 다르면 구현 결함으로 본다.

## 10.5 결정성

- 기존 `segment-b.test.ts` 101회 동일, rename·입력 순서 불변 테스트 유지.
- 회귀 테스트에서 25 case를 2회 실행해 결과 JSON 동일.
- `phrase-planner.test.ts` 7번(후보 순서 셔플).
- NCT가 있는 fixture(`hm-v1-1-lead-parallel-passing-lower-v0`)로 `executeWagSegmentB` 101회 동일을 추가.

---

# 11. Implementation milestones

각 milestone 끝에서 `npm run typecheck && npm run lint && npm test`가 green이어야 한다(예외는 명시). 빌드는 M3·M6에서 `npm run build`.

| M | 제목 | 파일 | 완료 조건 | 증명 명령 |
|---|---|---|---|---|
| M0 | 회귀 하네스와 v1.0.1 기준선 | 새 `src/grammar/regression/{songs.ts,build-input.ts,metrics.ts,baseline.test.ts}`; 새 `src/product/__fixtures__/wag-v1.0.1-generated-project.json`(현재 엔진으로 생성: product 경로(프로젝트 생성 → `generateProjectVariant`, standard, 2 track)로 variant를 만들고 OutputEdit 1개·EditedSnapshot 1개를 추가한 뒤 `exportHarmonyProject`. 생성 helper 선택은 구현자 재량 — `product-core.test.ts`의 기존 프로젝트 구성 helper 재사용 권장, unverified) | `baseline.test.ts`가 현재 엔진에서 Appendix B.5 baseline raw 값과 정확히 일치 | `npx vitest run src/grammar/regression` |
| M1 | NCT plan 타입·projection | `src/domain/plans.ts`, `src/domain/project.ts`(`isNctPlan`), `src/domain/digest/plans.ts`, `src/domain/project-integrity.ts`(`nctSemanticProjection`), `src/domain/digest/plans.test.ts` | 새 필드가 shape·digest·integrity projection에 들어감. 엔진 출력 불변(NCT 미생성) | `npm test` |
| M2 | v1.1 config JSON과 순수 planner | 새 `src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json`(Appendix A로 생성, authority는 아직 v1.0.1 로드), `.gitattributes`에 `-text` 추가, 새 `phrase-planner-config.ts`(+test), 새 `phrase-planner.ts`(+test) | §10.2 planner/config 테스트 green. lifecycle 미연결 | `npx vitest run src/grammar/phrase-planner` |
| M3 | 엔진 전환 (version 문자열은 아직 v1.0.1) | `lifecycle.ts`(Intent preview, Activity reachability, Anchor), `solver.ts`, `pipeline.ts`, `validator.ts`, 새 `src/integrity/generated-nct-invariant.ts`(+test), `candidate-evidence.ts`, `edited-snapshot-validation.ts`, `local-selection.ts`→`source-chord-tones.ts`, `index.ts`, `fixtures.ts`, grammar 테스트 갱신(§10.1), 새 fixture·solver·validator 테스트(§10.2), `regression/baseline.test.ts`를 `wag-v1-1-regression.test.ts`로 교체(§10.3) | 전체 green, 회귀 테스트 A1–A9·G 통과, `phrase-planner-config.ts`는 v1.1 JSON을 직접 import하고 그 semantic digest를 런타임 검증 | `npm run typecheck && npm run lint && npm test && npm run build` |
| M4 | identity bump와 frozen artifact | `algorithm-version-registry.ts`, `authority.ts`(import·상수·binding), v1.0.1 JSON 삭제, `.gitattributes`, `phrase-planner-config.ts`가 authority의 grammarConfig를 쓰도록 변경, lifecycle `grammarRuleIds`, spec md 개정(§9), freeze JSON v6, `README_APPLY.md`, `README.md`, handoff 머리 문단, `authority.test.ts` | §6.5 1–9 완료, `authority.test.ts`가 새 6개 sha와 digest를 검증, 전체 green. **주의**: M4~M5 사이에는 v1.0.1 저장 프로젝트 load가 throw(개발 브랜치 한정) | `npm test` + `node -e` 로 6개 파일 sha 출력 확인 |
| M4b | CI pin | `.github/workflows/runtime-closure.yml` | pin = M4 commit SHA, 경로 = v1.1.0 config | CI 실행(로컬에서는 `git diff --exit-code <M4 SHA> -- <3 paths>`) |
| M5 | migration과 product lock target | `src/product/project-transfer.ts`, `src/product/workspace-controls.ts`, 새 `src/product/project-transfer.test.ts`, product-core 보강 | §10.2 migration 테스트 green | `npx vitest run src/product` |
| M6 | 최종 검증과 증거 | 새 `docs/implementation/WAG_v1.1_IMPLEMENTATION_EVIDENCE.md`(명령·commit·digest·수용 표 실측) | 전체 green, build, 101회 결정성, 회귀 golden 일치, 브라우저 playback 확인(WAG §29 13번: Lead/Upper/Lower mute·solo, held transition, NCT 포함 곡) | `npm run typecheck && npm run lint && npm test && npm run build` (+ `npm run test:postgres`는 경로 불변 확인용) |

M3은 크다. 내부 순서 권장: (1) Activity reachability + Intent preview(테스트 갱신) → (2) Anchor planner + NCT plan 방출 → (3) Solver 재유도·octave DP → (4) pipeline metrics·path key → (5) validator·integrity·snapshot → (6) fixture·회귀. (1)–(5) 중간 commit에서는 grammar 테스트 일부가 red일 수 있다(예: (2) 후 (3) 전에는 Solver가 planned-nct directive를 거부). M3 종료 시점 green이 기준이다.

---

# 12. Risks와 open questions

## 12.1 결정됨 (근거 포함)

| ID | 위험 | 결정 |
|---|---|---|
| R1 | conditioned lower 선의 hollow 증가(38.4%) | 구조적. A8f/A8g로 범위 관리, Q1·Q2로 PO 확인 |
| R2 | Lead+lower marginal duet 품질 하락(P2) | §5.1 근거로 P2 채택, 우회 경로(track disable) 존재 |
| R3 | 5곡 코퍼스 과적합 | frontier 위에서 "원칙적인" 표(완전·tritone 동일 5, 2도 9/13)를 선택하고 경계 0.2pt 설정을 거부. A6 여유는 2.0pt(18.0 vs 20.0)로 가장 작다 |
| R4 | 최악 계산량 | §2.10 상한 ~1e8 정수 연산, truncation 없음 |
| R5 | lock 효과 범위 확대(run, 다음 phrase entry, conditioned track) | 정상 divergence로 정의(§4.3), 실패는 run-local |
| R6 | 동률 tie-break가 "lead에 가까운 쪽"이라 드물게 hollow를 고름(§10.2 `hm-v1-1-phrase-final-v0`: d2에서 G4/B4 동률 → G4, lead D4와 P4) | 정수 비용 동률은 희소; 결정성 우선 |
| R7 | 첫 production 이후 WAG 변경은 durable migration 필요 | v1.1을 production 전에 배포; 이후는 별도 설계 |
| R8 | 특수 key(조성 tonic의 alter가 scale letter에서 −2..2 밖) | 그 key에서 NCT 미생성(안전) |
| R9 | D21 grid 변경이 atom 중간 AnchorLock의 결과를 바꿈 | 잠재 결함 수정(UI 생성 lock은 decision start라 영향 없음 — unverified) |
| R10 | `WorkspaceClient.tsx` planned-nct 분기가 죽은 코드 | UI 범위 밖(D9), 다음 UI 작업에서 정리 |
| R11 | `GrammarCandidateTrace.score` 의미 변경 | 비semantic trace |
| R12 | NCT가 rhythm(짧은 음)에만 생겨 긴 음 중심 곡에서는 효과 작음 | 의도(D4 "≤ 1 pulse") |
| R13 | v1.0.1 기존 동작: N.C. decision 위 `independent-note` ActivityLock이 진단 없이 rest (`lifecycle.ts` 1139행 조건 밖으로 떨어짐) | v1.1 범위 밖, 동작 유지. 별도 수정 후보 |

## 12.2 Product owner 결정 필요

| Q | 질문 | 기본값(답이 없을 때 구현) | 영향 범위 |
|---|---|---|---|
| Q1 | D7을 P2(lower의 유일한 선이 upper에 조건화, dropout equivalence 유지)로 바꾸는 것을 승인하는가? 거부 시 P1에 필요한 것: directive line 구분자, ordinal 5곳, PitchLock을 선별 적용하는 새 규칙, product lock target 변경, validator dropout 재정의 | P2 | §5 전체, M3 |
| Q2 | 수용 기준 조정 3건(hollow 범위, off-chord 대체, phrase-final 범위)을 승인하는가? | 승인 가정 | §10.3 단언 |
| Q3 | migration 때 lock을 보존(재생성이 정직하게 block될 수 있음)할지, PitchLock만 삭제할지 | 전부 보존 | §8.3 |
| Q4 | §30 절차의 "regression and playback evidence → explicit acceptance"를 누가, 어떤 청취 세트로 서명하는가(지표는 proxy) | M6에 5곡 trio/duet 재생 증거를 기록, 서명은 PO | M6 |
| Q5 | 조건화 순서 upper-primary(음악적 판단 + 측정)를 고정할지, 사용자가 primary를 고르게 할지(고르게 하면 새 IntentLock 종류 필요) | upper 고정 | §5.2 |
| Q6 | D5 "short and metrically weak" = "≤ 1 primary pulse이고 4/4의 1·3박(2/4의 1박, 6/8의 1·4번째 8분) onset이 아님"으로 확정하는가 | 그대로 | §2.4.3 |
| Q7 | reset diagnostic 문구와, load 직후 자동 재생성 여부(UI 범위 밖) | 문구 §8.3, 자동 재생성 없음 | §8.3 |

---

# Appendix A — v1.1.0 config 유도 스크립트 (정본)

`scripts/make-wag-grammar-v1.1.0.mjs`로 커밋한다(M2). repo root에서
`node scripts/make-wag-grammar-v1.1.0.mjs src/grammar/worship-arrangement-grammar-v1.0.1.canonical.json src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json`
을 실행하면 아래 기대값의 파일이 생성되어야 한다. M4에서 v1.0.1 JSON을 지운 뒤에는 스크립트를 재실행할 수 없으므로(입력 소실), 스크립트는 역사 기록으로 남기고 v1.1.0 JSON 자체가 정본이 된다.

```text
expected semanticDigest(JSON.parse(file)) = 74bb0c5bf25019b4743550addaebe7329d5a9712ca7c52d734b801a1015b799f
expected sha256(file bytes)               = ab5172d5d1e202fbd373bc68e75df2e4382b27fafcceb10aaa471528a4120b31
expected size                             = 23092 bytes, LF, trailing newline, keys sorted, 2-space indent
self-check: 같은 직렬화를 v1.0.1 객체에 적용하면 원본 파일과 바이트 동일 (확인함)
```

```js
// Usage (from the repository root):
//   node <this-file> src/grammar/worship-arrangement-grammar-v1.0.1.canonical.json src/grammar/worship-arrangement-grammar-v1.1.0.canonical.json
// Deterministically derives the WAG v1.1.0 frozen config from the v1.0.1 frozen config.
import { readFileSync, writeFileSync } from "node:fs";

const [, , fromPath, toPath] = process.argv;
const base = JSON.parse(readFileSync(fromPath, "utf8"));
const next = structuredClone(base);

// 1. Removed v1.0.1 local-selector authorities (replaced by phrasePlanner).
for (const key of ["candidateFamilies", "leadProximityOrdinals", "rangeBandOrdinals", "rankTupleLeadChordTone", "rankTupleLeadSourceNct"]) delete next[key];

// 2. Identity.
next.semanticVersion = "1.1.0";
next.grammarVersion = "grammar-v1.1.0";
next.registryGrammarVersion = "grammar-v1.1.0";
next.strategyId = "wag1.1-phrase-planned-lead-coupled-source-first-v1";
next.versions = {
  ...base.versions,
  activityPlannerVersion: "activity-planner-v3-reachability-r1",
  anchorPlannerVersion: "anchor-planner-v3-phrase-dp-r1",
  assemblerVersion: "assembler-v3-conditioned-pair-r1",
  grammarVersion: "grammar-v1.1.0",
  metricsVersion: "metrics-v3-lasi-nct-r1",
  plannerVersion: "planner-v3-wag1-1-r1",
  solverVersion: "solver-v3-phrase-dp-r1",
  validatorVersion: "validator-v3-lasi-nct-r1",
};

// 3. Candidate kinds.
next.candidateKinds = ["CHORD_TONE", "LEAD_PARALLEL_NCT", "COLOUR_PARALLEL_NCT", "REST"];
next.hardCandidateFilters = [
  "EFFECTIVE_CHORD_STATUS_OK",
  "EXACT_SOURCE_CHORD_TONE_OR_ELIGIBLE_GENERATED_NCT",
  "STRICT_PLACEMENT",
  "PERFORMER_HARD_RANGE",
  "CONTINUOUS_HARD_LEAP",
  "GENERATED_NCT_STEP_IN_STEP_OUT",
  "STAGE_LOCKS",
  "CANONICAL_SPELLING",
  "NO_DUPLICATE_SEMANTIC_CANDIDATE",
];

// 4. Phrase planner (D1-D3, D6).
next.phrasePlanner = {
  candidateKindOrdinal: { CHORD_TONE: 0, COLOUR_PARALLEL_NCT: 2, LEAD_PARALLEL_NCT: 1 },
  candidateOrdinalOrder: ["candidateKindOrdinal", "leadDistanceSemitones", "chordToneCanonicalOrdinal", "canonicalPitchTuple"],
  costDomain: "non-negative-safe-integer",
  distanceCost: { from10To12SemitonesPerWeight: 2, over12SemitonesPerWeight: 3 },
  durationWeight: { atLeastOnePrimaryPulse: 2, atLeastTwoPrimaryPulses: 3, belowOnePrimaryPulse: 1 },
  leapCostByMotionSemitones: [0, 0, 0, 3, 4, 8, 11, 14, 18, 22, 27, 32, 38],
  metricStrengthWeight: { strong: 1, weak: 0 },
  obliqueMotionCost: 1,
  objective: "minimum-total-path-cost-then-lexicographically-smallest-candidate-ordinal-sequence",
  parallelPerfectWithLeadCost: 6,
  phraseEntry: { beyondTwelveSemitonesPerSemitone: 4, costTable: "leapCostByMotionSemitones", enabled: true, requires: "previous-phrase-last-decision-sounding-on-same-track-and-exactly-adjacent", subjectToHardLeap: false },
  phraseFinal: { approachMotion3To4Cost: 2, approachMotion5PlusCost: 6, notChordToneGenericThirdOrSixthCost: 4 },
  policyId: "wag1.1-phrase-dp-v1",
  preferredLeapExcessCostPerSemitone: 2,
  rangeCost: { outsideComfortablePerWeight: 3, outsidePreferredInsideComfortablePerWeight: 1 },
  runDefinition: "maximal-exactly-adjacent-independent-note-decisions-of-one-track-inside-one-phrase",
  sourceColorPolicyCostPerWeight: 4,
  stepLeadLeapSurcharge: { motion3To4: 2, motion5Plus: 5 },
  strongOnsetsByMeter: { "2/4": ["0/1"], "4/4": ["0/1", "2/1"], "6/8": ["0/1", "3/2"] },
  tieBreak: "backward-dp-smallest-successor-ordinal-then-smallest-start-ordinal",
  verticalIntervalCostBySemitoneClass: [7, 13, 9, 0, 0, 5, 5, 5, 0, 0, 9, 13],
};

// 5. Controlled generated NCT (D4, D5).
next.generatedNct = {
  adjacentGeneratedNctAllowed: false,
  colourParallel: { costBase: 2, costPerWeight: 1, requiresLeadSourceChordTone: true, requiresWeakOnset: true },
  departure: "diatonic-step-to-the-immediately-following-chord-tone-decision-of-the-same-run",
  approach: "diatonic-step-from-the-immediately-preceding-chord-tone-decision-of-the-same-run",
  diatonicStep: { genericInterval: 2, semitones: [1, 2] },
  excludedUnderAnchorChordToneLock: true,
  excludedWhenLetterEqualsAnySourceChordToneLetter: true,
  excludedWhenPitchClassIsSourceChordTone: true,
  firstOrLastDecisionOfRunAllowed: false,
  intervalToLead: { sixthSemitones: [8, 9], simpleIntervalOnly: true, thirdSemitones: [3, 4] },
  keySource: "source-measure-key-else-song-default-key",
  kindRule: "passing-when-approach-and-departure-share-direction-else-neighbor",
  leadParallel: { cost: 1, requiresLeadSourceNct: true },
  maxDurationPrimaryPulses: 1,
  minorKeyScale: "natural-minor",
  planRepresentation: "NonChordTonePlan(kind=passing|neighbor,vocabulary,pitchClass,leadIntervalClass)+planned-nct-directive",
  presetEnablement: {
    full: { colourParallel: true, leadParallel: true },
    simple: { colourParallel: false, leadParallel: true },
    standard: { colourParallel: false, leadParallel: true },
  },
  spelling: "letter-advance-from-lead-with-key-signature-alteration",
};

// 6. Pair conditioning (D7, closest-alternative form).
next.pairConditioning = {
  conditionedPlacementRole: "lower",
  conditioningScope: "per-phrase-where-both-tracks-have-roles",
  harmonicSecondCostPerWeight: 6,
  parallelFifthCost: 6,
  parallelUnisonOrOctaveCost: 14,
  policyId: "upper-primary-lower-conditioned-v1",
  primaryPlacementRole: "upper",
  samePitchClassCostPerWeight: 5,
  secondaryLineIsItsTracksOnlyLine: true,
  spacing: { costPerWeight: 3, thresholdSemitones: 19 },
};

// 7. Policies whose meaning changed.
next.activityPolicy = {
  ...base.activityPolicy,
  activityFeasibilityPreview: {
    downstreamAnchorOrSolverLockMayLegitimatelyChangeEligibility: true,
    executionOrder: "phrase-track-canonical-performance-order",
    materializesExactRestVersusIndependentNote: true,
    method: "forward-reachability-over-source-chord-tone-candidates",
    ordinaryPhraseBoundaryResetsState: true,
    persistsPitchOrTone: false,
    restWhenReachableSetEmpty: true,
    restClearsReachabilityAndMakesNextSoundingDecisionReentry: true,
    runsAfterActivityLocks: true,
    sameEffectiveInputParityRequiredAtAnchor: true,
    stateIsStageLocalAndNotPersisted: true,
  },
  policyId: "full-phrase-lead-coupled-reachability-v1",
};
next.canonicalPathKeyPolicy = { ...base.canonicalPathKeyPolicy, leadOnlyExactKey: "wag1-phrase-v1|tx=0", versionPrefix: "wag1-phrase-v1" };
next.featureFlags = {
  automaticGestureBranches: false,
  canonicalTriggeredHeldSyllableTransition: true,
  colourParallelNctFullPresetOnly: true,
  conditionedSecondVoice: true,
  controlledGeneratedNct: true,
  expressiveRerank: false,
  lasiProjectionValidation: true,
  learnedRuntimeSelection: false,
  phraseFinalRefinement: true,
  stableColorExtension: false,
  standaloneFirstPairSecond: true,
  unconstrainedJointTrioSearch: false,
  wholePhrasePlanning: true,
};
next.metricsPolicy = {
  ...base.metricsPolicy,
  plannedNctResolutionZeroDenominatorRequired: false,
  plannedNctResolutionDefinition: "resolved-plan-count-over-plan-count-of-candidate-tracks",
  sourceChordRespectDefinition: "chord-tone-anchor-notes-only-generated-nct-notes-excluded",
};
next.pairPolicy = { ...base.pairPolicy, conditionedSecondVoice: "pairConditioning", policyId: "upper-primary-conditioned-pair-v1" };
next.roleMappingPreviewKey = [
  "blockingDecisionCount",
  "localRestDurationBp",
  "hardOnlyRangeDurationBp",
  "preferredMissDurationBp",
  "standalonePlanCostSum",
  "roleChangeCount",
  "canonicalTrackRoleTuple",
];
next.solverLimitsPolicy = {
  ...base.solverLimitsPolicy,
  candidateEnumeration: "all-exact-ParsedChord-tones-times-all-hard-range-octaves-plus-eligible-generated-nct-before-hard-filters",
  legacyBudgetDiagnosticsMustNotBeEmittedByAutomaticWagV1Path: ["GEN_ANCHOR_LIMIT_EXCEEDED", "GEN_SEARCH_BUDGET_EXHAUSTED"],
  policyId: "exhaustive-phrase-dp-v1",
};
next.stageOwnership = {
  ...base.stageOwnership,
  anchor: { generatedNctPlanCount: "d4-d5-eligible-only", owns: ["selected-source-chord-tone-or-generated-nct-per-independent-decision"], readsLocks: ["AnchorLock"] },
  solver: { mayRetoneAnchor: false, owns: ["exact-spelled-pitch-and-octave-materialization"], readsLocks: ["SolverLock"], wholePhraseOptimization: true },
};

function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortDeep(value[key])]));
  return value;
}
writeFileSync(toPath, `${JSON.stringify(sortDeep(next), null, 2)}\n`);
```

`phrase-planner-config.ts`가 읽는 키(오탈자 금지): `phrasePlanner.{verticalIntervalCostBySemitoneClass, leapCostByMotionSemitones, preferredLeapExcessCostPerSemitone, stepLeadLeapSurcharge.{motion3To4,motion5Plus}, obliqueMotionCost, parallelPerfectWithLeadCost, distanceCost.{from10To12SemitonesPerWeight,over12SemitonesPerWeight}, rangeCost.{outsideComfortablePerWeight,outsidePreferredInsideComfortablePerWeight}, sourceColorPolicyCostPerWeight, durationWeight.*, metricStrengthWeight.*, strongOnsetsByMeter, phraseFinal.*, phraseEntry.{enabled,beyondTwelveSemitonesPerSemitone}, candidateKindOrdinal}`, `generatedNct.{leadParallel.cost, colourParallel.{costBase,costPerWeight}, presetEnablement, maxDurationPrimaryPulses, intervalToLead.{thirdSemitones,sixthSemitones}, diatonicStep.semitones}`, `pairConditioning.{samePitchClassCostPerWeight, spacing.{thresholdSemitones,costPerWeight}, harmonicSecondCostPerWeight, parallelUnisonOrOctaveCost, parallelFifthCost, primaryPlacementRole}`. `strongOnsetsByMeter` 값 `"n/d"`는 `fraction(n, d)`로 해석한다.

---

# Appendix B — 회귀 fixture (정본)

## B.1 곡 (`src/grammar/regression/songs.ts`)

"ode"는 Beethoven 「Ode to Joy」 주제(public domain), 나머지 넷은 이 시험용으로 작성된 원곡이다. 형식: 4/4 마디당 문자열, 토큰 `Pitch[:duration]`(기본 1박, `r`=쉼표, 끝 `~`=tie start), chord 문자열은 마디당 `"C"` 또는 `"C@0 G/B@2"`(onset 박), 빈 문자열은 이전 chord carry. phrase는 `[startMeasure, endMeasureExclusive]`.

```ts
export const REGRESSION_SONGS = [
  { name: "ode-G", key: { step: "G", alter: 0, mode: "major" },
    measures: ["B4 B4 C5 D5", "D5 C5 B4 A4", "G4 G4 A4 B4", "B4:3/2 A4:1/2 A4:2",
               "B4 B4 C5 D5", "D5 C5 B4 A4", "G4 G4 A4 B4", "A4:3/2 G4:1/2 G4:2"],
    chords: ["G", "D", "G", "G@0 D@2", "G", "D", "G", "D@0 G@2"], phrases: [[0, 4], [4, 8]] },
  { name: "modern-G", key: { step: "G", alter: 0, mode: "major" },
    measures: ["B4:1/2 B4:1/2 B4 A4:1/2 G4:1/2 A4", "A4:3/2 A4:1/2 B4 A4", "G4:1/2 G4:1/2 G4 E4:1/2 G4:1/2 B4", "A4:2 G4 E4",
               "D5:1/2 D5:1/2 D5 C5:1/2 B4:1/2 A4", "C5:3/2 B4:1/2 A4 G4", "A4:2 A4 B4", "G4:4"],
    chords: ["G", "D/F#", "Em7", "Cadd9", "G/B", "Am7", "Dsus4@0 D@2", "G"], phrases: [[0, 4], [4, 8]] },
  { name: "stepwise-C", key: { step: "C", alter: 0, mode: "major" },
    measures: ["E4 F4 G4 A4", "G4 F4 E4 D4", "C4 D4 E4 F4", "G4:2 E4:2", "A4 G4 F4 E4", "D4 E4 F4 D4", "E4:2 D4:2", "C4:4"],
    chords: ["C", "C", "F", "C", "F", "G", "C@0 G@2", "C"], phrases: [[0, 4], [4, 8]] },
  { name: "leaps-D", key: { step: "D", alter: 0, mode: "major" },
    measures: ["D4 F#4 A4 D5", "B4 A4 F#4 A4", "G4 B4 D5 B4", "A4:2 E4:2", "F#4 A4 D5 F#5", "E5 D5 B4 G4", "A4 F#4 E4:2", "D4:4"],
    chords: ["D", "Bm", "G", "A", "D", "G", "A7", "D"], phrases: [[0, 4], [4, 8]] },
  { name: "ballad-Eb", key: { step: "E", alter: -1, mode: "major" },
    measures: ["G4:3/2 Ab4:1/2 Bb4:2", "C5 Bb4 Ab4 G4", "F4:3/2 G4:1/2 Ab4 Bb4", "G4:3 r",
               "Bb4:3/2 C5:1/2 Eb5:2", "D5 C5 Bb4 Ab4", "G4 F4 Eb4 F4", "Eb4:4"],
    chords: ["Eb", "Abmaj7", "Bbsus4@0 Bb@2", "Eb", "Eb/G", "Ab", "Bb7sus4@0 Bb7@2", "Eb"], phrases: [[0, 4], [4, 8]] },
] as const;
```

## B.2 구성 (voicing)

```ts
const ALTO    = { low: "F3", high: "D5", comfortable: { low: "A3", high: "C5" } };
const TENOR   = { low: "C3", high: "A4", comfortable: { low: "D3", high: "G4" } };
const SOPRANO = { low: "C4", high: "G5", comfortable: { low: "E4", high: "E5" } };
export const REGRESSION_CONFIGS = [
  { id: "alto1", ranges: [ALTO] }, { id: "tenor1", ranges: [TENOR] }, { id: "sop1", ranges: [SOPRANO] },
  { id: "sop+tenor", ranges: [SOPRANO, TENOR] }, { id: "sop+alto", ranges: [SOPRANO, ALTO] },
] as const;   // preferredTessitura 없음. track:h1 = ranges[0], track:h2 = ranges[1]
```

## B.3 입력 구성 (`build-input.ts`)

`scratchpad/probe/probe-lib.ts` `buildInput`과 동일 규칙(그 파일이 사라져도 아래로 재현 가능):

```text
- measure i: SourceMeasure{ id: sourceMeasureId(i), number: i+1, implicit:false, time: COMMON_TIME, duration: fraction(4),
    leadEvents: 토큰 순서대로 id leadEventId(i, ordinal), onset 누적, "r"는 rest, note는 pitch/tieStart(~)/tieStop(직전 ~),
    lyric: tieStop이 아닌 note마다 { id: lyricTokenId(i, ordinal, 1, 0), text: "la", syllabic: "single", leadEventId, verse: 1, extend: tieStart, emphasis: "none" },
    chordEvents: 토큰마다 { id: sourceChordEventId(i, ordinal), onset: fraction(@값), sourceText, parseResult: parseChord(symbol), source: "manual", confirmation: "confirmed" },
    lyricTokens, textEvents: [], repeat: { startRepeat: false } }
- performanceSequence = expandRepeats(measures, registry.performanceExpanderVersion).sequence
- 한 sectionDefinition(type "chorus", 전 마디, confirmed)과 한 sectionOccurrence(base, verse 1)
- phraseRegions: 각 [s,e)를 musicalRange({s,0},{e,0}), id phraseRegionId(0, start, end), boundarySource "manual"
- source = normalizeSongSourceDocument({ schemaVersion: 9, documentId: `regression:${name}`, revisionOrdinal: 0, revisionDigest: "", revisionHistory: [],
    revisionHistoryDigest: semanticDigest({ projectionSchema: "hm-fixture-revision-history-v1", fixtureId: name }),
    sourceProvenanceDigest: computeSourceProvenanceDigest({ rights }), title: name,
    defaultKey: { tonic: key.step/alter, mode }, defaultTempo: { beatUnit: 4, dotted: false, bpm: 76 }, ..., rights: { basis: "self-authored", allowedUses: ["evaluation","generation","share"] } })
  그 다음 revisionDigest = digestMusicalSource(normalized)   ← normalize 후 digest가 필수(아니면 SOURCE_REVISION_MISMATCH)
- timeline = resolveEffectiveChordTimeline({ ..., policy: { gapPolicy: "block-gap" } }) ; atomization = atomizeSourceLead(...)
- performers: Lead = { id: performerId(0), hardRange = comfortableRange = [melody 최저, 최고] }, harmony i = { id: performerId(i+1), hardRange: ranges[i], comfortableRange: ranges[i].comfortable }
- trackPlans: SOURCE_LEAD_TRACK + generated-harmony { id: harmonyTrackId(i+1), canonicalOrdinal: i+1, enabled: true }; assignments track→performer 순서대로
- userCaps = { maxHarmonyTracks: min(2, ranges.length), allowOctaveDouble: true }
- effectiveConfig = resolveEffectiveArrangementConfig({ registry: authority.presetProfiles, mode: worship-band-v1/band-supported, presetId, userCaps, assignedEnabledHarmonyTrackCount: ranges.length })
```

## B.4 Metric 코드 (정본, compare.probe.test.ts와 동일)

```ts
interface Stats { beats: number; thirdSixth: number; second: number; hollow: number; tritone: number; offChord: number;
  moves: number; leaps5: number; maxLeap: number; motion: number; follows: number; held: number; stepLeadLeaps: number; rests: number;
  finals: number; final36: number; finalSmooth: number }
function measure(rows: readonly Row[], line: readonly (number | null)[], s: Stats): void {
  let prev: { lead: number; h: number; phrase: string } | undefined;
  rows.forEach((row, i) => {
    const h = line[i];
    if (row.leadMidi === null || row.chordPcs === null) { prev = undefined; return; }
    if (h === null) { s.rests += row.beats; prev = undefined; return; }
    const cls = Math.abs(h - row.leadMidi) % 12;
    s.beats += row.beats;
    if ([3, 4, 8, 9].includes(cls)) s.thirdSixth += row.beats;
    else if ([1, 2, 10, 11].includes(cls)) s.second += row.beats;
    else if (cls === 6) s.tritone += row.beats;
    else s.hollow += row.beats;
    if (!row.chordPcs.includes(h % 12)) s.offChord += row.beats;
    let approach = 0;
    if (prev && prev.phrase === row.phraseId) {
      const move = Math.abs(h - prev.h); const leadMove = row.leadMidi - prev.lead;
      s.moves += 1; s.motion += move; s.maxLeap = Math.max(s.maxLeap, move); approach = move;
      if (move >= 5) s.leaps5 += 1;
      if (move >= 5 && leadMove !== 0 && Math.abs(leadMove) <= 2) s.stepLeadLeaps += 1;
      if (move === 0 && leadMove !== 0) s.held += 1;
      if (h - prev.h !== 0 && Math.sign(h - prev.h) === Math.sign(leadMove) && Math.abs(move - Math.abs(leadMove)) <= 1) s.follows += 1;
    }
    const isFinal = !rows.slice(i + 1).some((later, j) => later.phraseId === row.phraseId && line[i + 1 + j] !== null);
    if (isFinal) { s.finals += 1; if (row.chordPcs.includes(h % 12) && [3, 4, 8, 9].includes(cls)) s.final36 += 1; if (approach <= 4) s.finalSmooth += 1; }
    prev = { lead: row.leadMidi, h, phrase: row.phraseId };
  });
}
function measurePair(rows: readonly Row[], a: readonly (number | null)[], b: readonly (number | null)[], p: { beats: number; doubled: number; parallel: number; jointMoves: number }): void {
  rows.forEach((row, i) => {
    if (row.leadMidi === null || a[i] === null || b[i] === null) return;
    p.beats += row.beats;
    if (new Set([row.leadMidi % 12, a[i]! % 12, b[i]! % 12]).size < 3) p.doubled += row.beats;
    const [pa, pb] = [a[i - 1], b[i - 1]];
    if (i > 0 && pa != null && pb != null && rows[i - 1].phraseId === row.phraseId && a[i] !== pa && b[i] !== pb) {
      p.jointMoves += 1;
      const before = Math.abs(pa - pb) % 12; const after = Math.abs(a[i]! - b[i]!) % 12;
      if (before === after && (after === 0 || after === 7)) p.parallel += 1;
    }
  });
}
// Row: { leadMidi: number|null, chordPcs: number[]|null (realized chord tone pcs, status ok만), beats: number (quarter), phraseId }
// non-secondary bucket = 1-track case의 line + 2-track case의 track:h1 line; secondary bucket = 2-track case의 track:h2 line
```

## B.5 기준값 (raw, exact)

baseline = 현재 v1.0.1 엔진(M0 `baseline.test.ts`가 정확 일치를 단언). v1.1 = 이 문서 알고리즘(M3 이후 golden).

```text
standard baseline   beats 1110 | thirdSixth 805 | second 69.5 | hollow 207.5 | tritone 28 | offChord 0 | moves 890 | leaps5 119 | maxLeap 9
                    motion 1681 | follows 167 | held 371 | stepLeadLeaps 70 | rests 3 | finals 70 | final36 68 | finalSmooth 42
                    non-secondary: beats 792 hollow 154 thirdSixth 570 second 48 finals 50 final36 49 finalSmooth 30
                    secondary:     beats 318 hollow 53.5 thirdSixth 235 second 21.5 finals 20 final36 19 finalSmooth 12
                    pair: beats 316 doubled 256 parallel 85 jointMoves 118
standard v1.1       beats 1110 | thirdSixth 876 | second 12.5 | hollow 218.5 | tritone 3 | offChord 135.5 | moves 890 | leaps5 53 | maxLeap 7
                    motion 1651 | follows 463 | held 140 | stepLeadLeaps 23 | rests 3 | finals 70 | final36 60 | finalSmooth 64
                    non-secondary: beats 792 hollow 96.5 thirdSixth 694 second 1.5 finals 50 final36 50 finalSmooth 45
                    secondary:     beats 318 hollow 122 thirdSixth 182 second 11 finals 20 final36 10 finalSmooth 19
                    pair: beats 316 doubled 57 parallel 8 jointMoves 133
                    generated NCT notes 148 (lead-parallel 148, colour 0), invariant violations 0
full v1.1           beats 1110 | thirdSixth 904.5 | second 12 | hollow 190.5 | tritone 3 | offChord 164.5 | moves 890 | leaps5 53 | maxLeap 8
                    motion 1704 | follows 489 | held 107 | stepLeadLeaps 23 | rests 3 | finals 70 | final36 60 | finalSmooth 64
                    non-secondary: beats 792 hollow 74.5 thirdSixth 716.5 second 1 finals 50 final36 50 finalSmooth 45
                    secondary:     beats 318 hollow 116 thirdSixth 188 second 11 finals 20 final36 10 finalSmooth 19
                    pair: beats 316 doubled 54 parallel 8 jointMoves 156
                    generated NCT notes 180 (lead-parallel 147, colour 33), invariant violations 0
(full baseline은 standard baseline과 동일 값이었음 — v1.0.1 출력이 preset 차이를 거의 만들지 않음)
```

simple은 정보용이다(2-track 구성에서 Intent가 한 track만 고르므로 다른 track line은 전부 null). v1.0.1 role을 고정한 측정: 3rd/6th 89.1%(baseline 69.8%), 2nd/7th 0.4%(7.1%), leap≥5 28(62), step-lead 5(35), follows 59.7%(21.3%). v1.1 preview로 role이 바뀌면 값이 달라질 수 있어 golden에 넣지 않는다.

---

# Appendix C — 측정 기록

모든 행은 standard, 5곡×5구성 pooled. "dbl"=pair <3 pc, "par"=pair 평행 P8/P5 (P8+P5/joint moves).

## C.1 입력으로 받은 기존 prototype (참고)

| variant | 3/6 | 2/7 | hollow | leap≥5 (step-lead) | follows | dbl | par |
|---|---:|---:|---:|---|---:|---:|---|
| A current engine | 73% | 6% | 19% | 119 (70) | 19% | 81% | 85/118 |
| C phrase look-ahead | 66% | 2% | 31% | 73 (38) | 29% | 18% | 1/94 |
| D C + passing | 77% | 1% | 22% | 65 (27) | 50% | 13% | 9/146 |
| E D + colour | 81% | 1% | 17% | 47 (14) | 56% | 11% | 11/160 |

## C.2 이 설계의 ablation (최종 표 대비; 초기 leap 표 `[0,0,0,2,3,6,8,10,13,16,20,24,28]`, P4=P5=5, v1.0.1 role 기준)

| variant | 3/6 | 2/7 | hollow | 3/6 secondary | leap≥5 | step-lead | follows | held | dbl | par |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 기준(cand) | 79.3 | 1.2 | 19.1 | 57.4 | 63 | 27 | 51.3 | 14.5 | 17.9 | 1+7/138 |
| D4 끔 | 68.3 | 2.6 | 27.5 | 52.5 | 68 | 38 | 28.0 | 30.9 | 21.4 | 0+2/93 |
| pair 조건 끔 | 84.7 | 0.1 | 15.2 | 86.9 | 42 | 14 | 56.6 | 11.2 | 74.7 | 138/178 |
| D6 entry 끔 | 79.2 | 1.3 | 19.1 | 57.4 | 62 | 28 | 51.6 | 14.4 | 17.4 | 1+7/139 |
| D6 final 0 (최종 표, preview) | 76.8 | 1.1 | 21.9 | 57.9 | 48 | 21 | 52.6 | 15.5 | 16.8 | 1+8/134 |
| NCT 인접 허용 | 79.3 | 1.2 | 19.1 | 57.4 | 63 | 27 | 51.3 | 14.5 | 17.9 | 동일 |
| letter-clash 규칙 끔 | 동일 | | | | | | | | | |
| oblique 0 / 2 / 3 | 79.1 / 79.4 / 80.4 | | 19.3 / 19.0 / 18.1 | | 63 / 64 / 63 | | | 15.5 / 13.8 / 12.5 | 16.6 / 17.4 / 20.9 | |
| leap 표 완만 / 최종(가파름) | 79.8 / 78.9 | | 18.8 / 19.6 | | 69 / 54 | 28 / 22 | | | 17.4 / 18.0 | |
| preferred knee 0 / 2 / 4 (최종 표) | 79.0 / 78.9 / 78.2 | | 19.6 / 19.7 / 20.4 | | 53 / 53 / 51 | 23 / 23 / 21 | | | 18.0 | max leap 8 / 7 / 5 |
| **최종 표 + pair 조건 끔** | 88.2 | 0.2 | 11.5 | 89.8 (hollow 9.9) | 35 | 9 | 59.8 | 10.8 | 84.5 | 155+0/185 |

## C.3 hollow–doubling frontier (최종 leap 표, preview, vertical의 P4·TT·P5와 pair samePc 변화)

| P4 | TT | P5 | samePc | 3/6 | 2/7 | pooled hollow | dbl | par |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 5 | 5 | 5 | 5 | **78.9** | **1.1** | **19.7** | **18.0** | **6.0%** ← 채택 |
| 5 | 5 | 5 | 6 | 77.9 | 1.2 | 20.6 | 14.2 | 5.0% |
| 5 | 5 | 6 | 5 | 79.3 | 1.5 | 18.9 | 19.3 | 5.2% |
| 6 | 5 | 6 | 5 | 80.5 | 1.5 | 17.7 | 23.1 ✗ | 5.3% |
| 6 | 5 | 6 | 6 | 79.3 | 1.6 | 18.8 | 18.0 | 4.5% |
| 7 | 8 | 6 | 7 | 79.7 | 1.6 | 18.5 | 16.8 | 6.3% |
| 7 | 5 | 6 | 7 | 79.6 | 1.6 | 18.4 | 17.4 | 5.0% |
| 7 | 5 | 5 | 5 | 81.0 | 0.7 | 17.9 | 27.2 ✗ | 5.4% |

pooled hollow ≤ 18.7%와 dbl ≤ 20%를 동시에 만족하는 설정은 P4를 옥타브와 같은 7로 올리고 2nd/7th가 1.6%(A1 한계 근처)가 되는 경우뿐이며 여유가 0.2–0.3pt다. 채택 표는 "모든 완전·tritone 간격 = 5" 원칙형이고 hollow 조건은 §10.3에서 조정했다.

pair 비용 sweep(초기 leap 표): samePc 3/4/5 × par8 8/14/20 — samePc 3·par 8: dbl 19.6, par 13.4% ✗; samePc 5·par 14: dbl 10.6, 3/6 74.5 ✗. 평행 5도 비용 0/4/6/8: par 8.7/7.2/6.0/5.8%, dbl 16.0/17.2/17.9/17.9. baseline의 평행 85회 중 84회가 8도(doubling)였다.

## C.4 role preview

v1.1 preview(range-first) vs v1.0.1 role 고정: 3/6 78.9 vs 78.8, leap≥5 53 vs 54, follows 52.0 vs 51.6. 단일 track 구성 중 ode·modern·stepwise의 sop1/alto1에서 phrase role이 바뀜. 두 track 구성은 모든 phrase에서 h1=upper(두 방식 동일). preview tuple에서 standalonePlanCostSum을 hardOnly보다 앞에 둔 "cost-first"는 3/6 78.7, leap 52로 차이가 작아, 가수 음역 보호를 우선하는 range-first를 채택.

## C.5 조건화 순서

upper-primary(채택): dbl 18.0%, par 8/133, conditioned 3/6 57.2%, conditioned hollow 38.4%. 품질키 primary(rest·hardOnly·planCost 최소; 이 코퍼스에서 10개 중 9개가 lower): dbl 22.9%, par 5/119, conditioned 3/6 50.0%, hollow 46.8%. full에서도 같은 경향(17.1% vs 22.3%).

## C.6 결정성

같은 입력 2회 실행 line 전체 JSON 동일. prototype에는 random·float·Map 반복 순서 의존이 없다.

---

# Appendix D — Planner pseudocode (구현 기준)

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
  readonly entryFrom?: SpelledPitch;       // §2.6.4
  readonly primary?: readonly (number | null)[];   // conditioned일 때 decision별 upper midi
  readonly restrict?: readonly ((c: PlannerCandidate) => boolean)[];   // Solver: anchor tone / pitch lock 제한 (ord 유지)
  readonly config: PhrasePlannerConfig }
interface RunPlan { readonly path: readonly PlannerCandidate[]; readonly cost: number; readonly nodeCosts: readonly number[]; readonly transitionCosts: readonly number[] }

export function chordToneCandidates(d: PlannerDecision, role, performer): PlannerCandidate[]          // §2.4.1
export function nctCandidates(d: PlannerDecision, role, performer, positionInRun: "first" | "inner" | "last", cfg, presetId): PlannerCandidate[] // §2.4.2–4
export function orderCandidates(cands: PlannerCandidate[], leadMidi: number): PlannerCandidate[]     // §2.4.5, ord 부여
export function reachability(decisions, role, performer, hardMaxLeap, activityLocks): ("note" | "rest" | "blocked")[]  // §2.3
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
// nodeCost / transitionCost / entryCost = §2.6.2 / §2.6.3 (+§2.8 when input.primary) / §2.6.4, 모든 상수는 input.config에서.
```

lifecycle 통합 요약:

```ts
// Intent preview: per phrase, per mapping, per track → reachability(no activity locks) → runs → planRun(no primary, entry=previous winner path)
// Activity:       per phrase, per track → reachability(with ActivityLocks) → spans/attacks/evidence
// Anchor:         per phrase: [upperTrack, lowerTrack] (or single) → runs from Activity → planRun(anchor locks; primary=upper path for lower)
//                 → directives (global ordinal: phrase → trackOrdinal → decision) + NonChordTonePlan
// Solver:         re-run Anchor planning (parity) → per phrase [upper, lower] → planRun(restrict = directive tone/NCT pitch, pitchLocks,
//                 primary = upper materialized path) → events/realizedAnchors
```


