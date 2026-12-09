# Week 11 — Lab report

**Name:**Amir Shadeyev
**Group:**Monday 16:00-19:00
**Date:**09.12.2026

Fill in every section. **Do not delete, rename or renumber the headings.** The checker and the
grader find your answers by them. You can add rows to any table, but never remove its header.

---

## 1. Setup

| | |
| --- | --- |
| Assistant I built the feature with (tool) | Gemini |
| Its exact model (with its version, or `not displayed`) | not displayed |
| Assistant I reviewed with (tool) | ChatGPT |
| Its exact model (with its version, or `not displayed`) | GPT-6 |
| Starting point (`week-10` or `week-08`) | week-10 |
| Baseline commit — the checkpoint of Part 0 | 4efde01 |
| Where I ran the tests (Bolt terminal / my computer / Codespace) | my computer |
| Vitest version (the `RUN  v…` line of a run) | v2.1.9 |

---

## 2. Task 1 — the baseline

### 2.1 The project's commands

Run each command in `week-11/app/` before any change. **Exists:** `yes` or `no`. **Result:**
`pass`, `fail`, `missing` or `not run`.

| Command | Exists | Result | Note |
| --- | --- | --- | --- |
| `npx vitest run` | yes | pass | 19 tests passed |
| `npm run build` | yes | pass | Production build successful |
| `npm run lint` | yes | pass | No ESLint errors|

### 2.2 The baseline test run

The **real** output of `npx vitest run` in `week-11/app/`, before any change:

```text
 RUN  v2.1.9 C:/Users/user/se-practice/week-11/app

 ✓ src/booking.test.ts (19)
   ✓ canBook Function Tests (19)
     ✓ T01: valid booking immediately after existing booking
     ✓ T02: start time equals now
     ✓ T03: zero duration
     ✓ T04: start is later than end
     ✓ T05: end exceeds 1440
     ✓ T06: exactly 120 minutes is allowed
     ✓ T07: 121 minutes is rejected
     ✓ T08: booking immediately before existing booking
     ✓ T09: partial overlap
     ✓ T10: new booking contains existing booking
     ✓ T11: new booking is inside existing booking
     ✓ T12: exact duplicate booking
     ✓ T13: blocked room rejects an otherwise valid booking
     ✓ T14: valid booking with empty bookings list
     ✓ T15: negative start time is rejected
     ✓ X1: one-minute booking after now
     ✓ X2: booking ending exactly at 1440
     ✓ R4: rejects NaN start time

 Test Files  1 passed (1)
      Tests  19 passed (19)
   Start at  18:38:02
   Duration  751ms (transform 132ms, setup 0ms, collect 148ms, tests 5ms, environment 0ms, prepare 236ms)

```

### 2.3 What I located

| What | Where (file, and the function or component name) |
| --- | --- |
| The availability function | `src/booking.ts` — `canBook()` |
| The UI component |  `src/App.tsx` — `App()` |
| The repository instructions | `week-11/app/AGENTS.md` |

---

## 3. Task 2 — the feature, defined before the code

### 3.1 The user story

<!-- The deck's sentence, exactly. -->
As a student, I want a short explanation of room availability so I understand the decision.
### 3.2 The contract

One row per field. **Validation** is what you reject, and how.

| Field | Direction | Type / format | Validation |
| --- | --- | --- | --- |
| `roomLabel` | input | string, 1–60 characters | Reject empty strings and strings longer than 60 characters |
| `start` | input | string, HH:MM | Reject invalid time format |
| `end` | input | 	string, HH:MM | Reject invalid time format |
| `isAvailable` | input | boolean | Must come from deterministic canBook() result |
| `reasonCode` | input | enum: available, invalid_time, past_time, too_long, room_blocked, overlap | Reject values outside this list |
| `explanation` | output | string, maximum 280 characters and 2 sentences | Must agree with isAvailable and must not invent times or facts|

### 3.3 Acceptance criteria and failure behaviour

F1–F5 (README §3.4), then what the student sees in each failure:

<!-- Write below this line -->

F1 Existing availability and overlap rules remain unchanged.
F2 The explanation agrees with the deterministic result; no invented booking details.
F3 Empty, malformed or overly long input is rejected.
F4 API timeout, error or unavailable key produces a safe fallback.
F5 A user can distinguish generated explanation from confirmed booking status.

| Failure | What the student sees |
| --- | --- |
| Invalid input (empty, malformed, too long) | Validation message; no model explanation|
| The model times out | Safe fallback explanation based on the deterministic result |
| The model fails (error, no key) | Safe fallback explanation; booking decision remains unchanged |
| The model's answer contradicts the decision, or invents a detail | Unsafe explanation is rejected and replaced with a safe fallback |

### 3.4 The flow

A written flow with arrows (`->`), or a diagram in a code block. Name your checker function and the
adapter, and say which one decides availability.

```text
Student enters room and time
        ->
UI calls canBook() in src/booking.ts
        ->
canBook() determines availability
        ->
Reason code is assigned
        ->
Validated input is sent to explainAvailability()
        ->
Mock adapter generates an explanation
        ->
Output is validated (length, sentences, consistency)
        ->
Valid explanation is displayed
        ->
If timeout/error/invalid output: safe fallback is displayed
```

---

## 4. Task 3 — build it with an AI assistant

### 4.1 The implementation prompt and the answer

What you sent, exactly (the deck's prompt, and the contract if you sent it):

```text
Act as a software engineer. Extend the existing Smart Campus checker with an optional explanation feature. Preserve all booking rules and tests. The deterministic checker must remain authoritative. First, implement a mock adapter, validate inputs and outputs, handle failures gracefully, and describe each changed file. Do not add login, a database, real personal data, or client-side API secrets.
```

The assistant's answer, pasted unedited (its description of each changed file is enough if the code
is long):

```text
Because no repository files were provided in this thread, below is a clean, self-contained **TypeScript** implementation (with **Vitest** unit tests) that establishes an authoritative deterministic booking checker and layers an **optional, non-authoritative mock explanation adapter** on top.

### Design Guarantees

* **Deterministic authority:** `evaluateBooking(...)` computes the decision (`allowed`, `reasonCode`, `violations`) purely from booking rules. The explanation adapter never alters `allowed`, `reasonCode`, or `violations`.
* **Opt-in & fail-safe:** Explanations only run when `explain: true` is requested. Any adapter error, timeout, or invalid output schema falls back gracefully (`explanation: null`, `explanationStatus: "fallback"`) without failing the booking check.
* **Boundary hygiene:** No authentication/login flows, databases, personal data fields, or client-side API keys/secrets.

---

### Changed & Added Files

#### 1. `src/campus/types.ts` *(Added)*

Defines strict domain types for booking requests, deterministic decisions, validation results, and optional explanation responses.

```ts
export type BookingRuleCode =
  | "OK"
  | "INVALID_INPUT"
  | "PAST_OR_ZERO_DURATION"
  | "OUTSIDE_CAMPUS_HOURS"
  | "EXCEEDS_MAX_DURATION"
  | "CAPACITY_EXCEEDED"
  | "ROOM_UNAVAILABLE";

export interface BookingRequest {
  roomId: string;
  roomCapacity: number;
  attendeeCount: number;
  startHour: number; // 0..24 (24-hour campus clock)
  durationHours: number;
  isRoomAvailable: boolean;
  explain?: boolean;
}

export interface DeterministicDecision {
  allowed: boolean;
  reasonCode: BookingRuleCode;
  violations: BookingRuleCode[];
}

export interface ExplanationResult {
  summary: string;
  highlights: string[];
  source: "mock" | "none";
  status: "generated" | "skipped" | "fallback";
}

export interface BookingCheckResponse {
  decision: DeterministicDecision;
  explanation: ExplanationResult;
}



#### 2. `src/campus/validation.ts` *(Added)*

Validates raw input shapes and sanitizes/validates explanation adapter output before exposing it to callers.

```ts
import { BookingRequest, ExplanationResult } from "./types";

export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  errors: string[];
}

const MAX_SUMMARY_LENGTH = 240;
const MAX_HIGHLIGHTS = 4;
const MAX_HIGHLIGHT_LENGTH = 100;

export function validateBookingRequest(
  input: unknown
): ValidationResult<BookingRequest> {
  if (!input || typeof input !== "object") {
    return { ok: false, errors: ["Request must be a non-null object."] };
  }

  const raw = input as Record<string, unknown>;
  const errors: string[] = [];

  if (typeof raw.roomId !== "string" || raw.roomId.trim().length === 0) {
    errors.push("roomId must be a non-empty string.");
  }
  if (
    typeof raw.roomCapacity !== "number" ||
    !Number.isFinite(raw.roomCapacity) ||
    raw.roomCapacity < 1
  ) {
    errors.push("roomCapacity must be a finite number >= 1.");
  }
  if (
    typeof raw.attendeeCount !== "number" ||
    !Number.isFinite(raw.attendeeCount) ||
    raw.attendeeCount < 0
  ) {
    errors.push("attendeeCount must be a finite number >= 0.");
  }
  if (
    typeof raw.startHour !== "number" ||
    !Number.isFinite(raw.startHour) ||
    raw.startHour < 0 ||
    raw.startHour > 24
  ) {
    errors.push("startHour must be a finite number between 0 and 24.");
  }
  if (
    typeof raw.durationHours !== "number" ||
    !Number.isFinite(raw.durationHours)
  ) {
    errors.push("durationHours must be a finite number.");
  }
  if (typeof raw.isRoomAvailable !== "boolean") {
    errors.push("isRoomAvailable must be a boolean.");
  }
  if (raw.explain !== undefined && typeof raw.explain !== "boolean") {
    errors.push("explain must be a boolean when provided.");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      roomId: (raw.roomId as string).trim(),
      roomCapacity: raw.roomCapacity as number,
      attendeeCount: raw.attendeeCount as number,
      startHour: raw.startHour as number,
      durationHours: raw.durationHours as number,
      isRoomAvailable: raw.isRoomAvailable as boolean,
      explain: (raw.explain as boolean | undefined) ?? false,
    },
  };
}

export function validateMockExplanationPayload(
  payload: unknown
): ValidationResult<{ summary: string; highlights: string[] }> {
  if (!payload || typeof payload !== "object") {
    return { ok: false, errors: ["Explanation payload must be an object."] };
  }

  const raw = payload as Record<string, unknown>;
  const errors: string[] = [];

  if (
    typeof raw.summary !== "string" ||
    raw.summary.trim().length === 0 ||
    raw.summary.length > MAX_SUMMARY_LENGTH
  ) {
    errors.push("Explanation summary must be a non-empty string <= 240 chars.");
  }

  if (!Array.isArray(raw.highlights) || raw.highlights.length > MAX_HIGHLIGHTS) {
    errors.push(
      `Explanation highlights must be an array of at most ${MAX_HIGHLIGHTS} items.`
    );
  }

  const cleanedHighlights: string[] = [];
  if (Array.isArray(raw.highlights)) {
    for (const item of raw.highlights) {
      if (
        typeof item !== "string" ||
        item.trim().length === 0 ||
        item.length > MAX_HIGHLIGHT_LENGTH
      ) {
        errors.push("Each highlight must be a non-empty string <= 100 chars.");
        break;
      }
      cleanedHighlights.push(item.trim());
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      summary: (raw.summary as string).trim(),
      highlights: cleanedHighlights,
    },
  };
}

export function skippedExplanation(): ExplanationResult {
  return {
    summary: "",
    highlights: [],
    source: "none",
    status: "skipped",
  };
}

export function fallbackExplanation(): ExplanationResult {
  return {
    summary: "Explanation unavailable; deterministic rule result remains valid.",
    highlights: [],
    source: "none",
    status: "fallback",
  };
}



#### 3. `src/campus/deterministicChecker.ts` *(Preserved Core Rules)*

Keeps all booking rules isolated in a pure, deterministic function. Any invalid input returns an explicit `INVALID_INPUT` decision without throwing.

```ts
import { BookingRequest, BookingRuleCode, DeterministicDecision } from "./types";
import { validateBookingRequest } from "./validation";

const CAMPUS_OPEN_HOUR = 8; // 08:00
const CAMPUS_CLOSE_HOUR = 22; // 22:00
const MAX_BOOKING_HOURS = 4;

export function evaluateBooking(rawInput: unknown): DeterministicDecision {
  const parsed = validateBookingRequest(rawInput);
  if (!parsed.ok || !parsed.value) {
    return {
      allowed: false,
      reasonCode: "INVALID_INPUT",
      violations: ["INVALID_INPUT"],
    };
  }

  const req: BookingRequest = parsed.value;
  const violations: BookingRuleCode[] = [];

  if (req.durationHours <= 0) {
    violations.push("PAST_OR_ZERO_DURATION");
  }

  const endHour = req.startHour + req.durationHours;
  if (req.startHour < CAMPUS_OPEN_HOUR || endHour > CAMPUS_CLOSE_HOUR) {
    violations.push("OUTSIDE_CAMPUS_HOURS");
  }

  if (req.durationHours > MAX_BOOKING_HOURS) {
    violations.push("EXCEEDS_MAX_DURATION");
  }

  if (req.attendeeCount > req.roomCapacity) {
    violations.push("CAPACITY_EXCEEDED");
  }

  if (!req.isRoomAvailable) {
    violations.push("ROOM_UNAVAILABLE");
  }

  if (violations.length === 0) {
    return {
      allowed: true,
      reasonCode: "OK",
      violations: [],
    };
  }

  return {
    allowed: false,
    reasonCode: violations[0],
    violations,
  };
}

#### 4. `src/campus/mockExplanationAdapter.ts` *(Added)*

Implements the mock explanation adapter behind a small interface (`ExplanationAdapter`), supporting deterministic mock responses as well as simulated failures/malformed outputs for testing resilience.

```ts
import { BookingRequest, DeterministicDecision, ExplanationResult } from "./types";
import { fallbackExplanation, validateMockExplanationPayload } from "./validation";

export interface ExplanationContext {
  request: BookingRequest;
  decision: DeterministicDecision;
}

export interface ExplanationAdapter {
  explain(context: ExplanationContext): Promise<ExplanationResult>;
}

export interface MockAdapterOptions {
  simulateFailure?: boolean;
  simulateMalformedOutput?: boolean;
}

export class MockExplanationAdapter implements ExplanationAdapter {
  private readonly simulateFailure: boolean;
  private readonly simulateMalformedOutput: boolean;

  constructor(options: MockAdapterOptions = {}) {
    this.simulateFailure = options.simulateFailure ?? false;
    this.simulateMalformedOutput = options.simulateMalformedOutput ?? false;
  }

  async explain(context: ExplanationContext): Promise<ExplanationResult> {
    try {
      if (this.simulateFailure) {
        throw new Error("Simulated mock adapter outage");
      }

      const rawCandidate: unknown = this.simulateMalformedOutput
        ? { summary: 12345, highlights: "not-an-array" }
        : this.buildMockPayload(context);

      const validated = validateMockExplanationPayload(rawCandidate);
      if (!validated.ok || !validated.value) {
        return fallbackExplanation();
      }

      return {
        summary: validated.value.summary,
        highlights: validated.value.highlights,
        source: "mock",
        status: "generated",
      };
    } catch {
      return fallbackExplanation();
    }
  }

  private buildMockPayload(context: ExplanationContext): {
    summary: string;
    highlights: string[];
  } {
    const { request, decision } = context;
    if (decision.allowed) {
      return {
        summary: `Room ${request.roomId} is approved for ${request.attendeeCount} attendees for ${request.durationHours}h.`,
        highlights: [
          `Within capacity (${request.attendeeCount}/${request.roomCapacity})`,
          `Scheduled between ${request.startHour}:00 and ${request.startHour + request.durationHours}:00`,
        ],
      };
    }

    return {
      summary: `Room ${request.roomId} was not approved (${decision.reasonCode}).`,
      highlights: decision.violations.map((code) => `Rule triggered: ${code}`),
    };
  }
}



#### 5. `src/campus/bookingService.ts` *(Updated / Orchestrator)*

Combines the authoritative deterministic checker with the optional explanation adapter so callers get a single cohesive result while keeping rule enforcement completely independent.

```ts
import { evaluateBooking } from "./deterministicChecker";
import { ExplanationAdapter, MockExplanationAdapter } from "./mockExplanationAdapter";
import { BookingCheckResponse, ExplanationResult } from "./types";
import { fallbackExplanation, skippedExplanation, validateBookingRequest } from "./validation";

export async function checkCampusBooking(
  rawInput: unknown,
  adapter: ExplanationAdapter = new MockExplanationAdapter()
): Promise<BookingCheckResponse> {
  const decision = evaluateBooking(rawInput);
  const parsed = validateBookingRequest(rawInput);

  if (!parsed.ok || !parsed.value || !parsed.value.explain) {
    return {
      decision,
      explanation: skippedExplanation(),
    };
  }

  let explanation: ExplanationResult;
  try {
    explanation = await adapter.explain({
      request: parsed.value,
      decision,
    });
  } catch {
    explanation = fallbackExplanation();
  }

  return {
    decision,
    explanation,
  };
}



#### 6. `src/campus/bookingService.test.ts` *(Updated / Tests)*

Verifies existing booking rules, opt-in explanation behavior, input/output validation, and graceful degradation when the adapter fails or returns invalid data.

```ts
import { describe, expect, it } from "vitest";
import { checkCampusBooking } from "./bookingService";
import { evaluateBooking } from "./deterministicChecker";
import { MockExplanationAdapter } from "./mockExplanationAdapter";

describe("Smart Campus Booking Checker", () => {
  it("approves valid bookings without running explanation by default", async () => {
    const res = await checkCampusBooking({
      roomId: "B204",
      roomCapacity: 30,
      attendeeCount: 20,
      startHour: 10,
      durationHours: 2,
      isRoomAvailable: true,
    });

    expect(res.decision).toEqual({
      allowed: true,
      reasonCode: "OK",
      violations: [],
    });
    expect(res.explanation.status).toBe("skipped");
  });

  it("preserves deterministic violations when explain is true", async () => {
    const res = await checkCampusBooking({
      roomId: "A101",
      roomCapacity: 10,
      attendeeCount: 15,
      startHour: 20,
      durationHours: 5,
      isRoomAvailable: false,
      explain: true,
    });

    expect(res.decision.allowed).toBe(false);
    expect(res.decision.violations).toEqual([
      "OUTSIDE_CAMPUS_HOURS",
      "EXCEEDS_MAX_DURATION",
      "CAPACITY_EXCEEDED",
      "ROOM_UNAVAILABLE",
    ]);
    expect(res.explanation.status).toBe("generated");
    expect(res.explanation.source).toBe("mock");
  });

  it("handles invalid inputs safely without throwing", () => {
    const decision = evaluateBooking({ roomId: "" });
    expect(decision).toEqual({
      allowed: false,
      reasonCode: "INVALID_INPUT",
      violations: ["INVALID_INPUT"],
    });
  });

  it("falls back gracefully if mock adapter throws", async () => {
    const failingAdapter = new MockExplanationAdapter({ simulateFailure: true });
    const res = await checkCampusBooking(
      {
        roomId: "C301",
        roomCapacity: 20,
        attendeeCount: 10,
        startHour: 11,
        durationHours: 1,
        isRoomAvailable: true,
        explain: true,
      },
      failingAdapter
    );

    expect(res.decision.allowed).toBe(true);
    expect(res.explanation.status).toBe("fallback");
    expect(res.explanation.source).toBe("none");
  });

  it("falls back gracefully if mock adapter returns malformed output", async () => {
    const malformedAdapter = new MockExplanationAdapter({
      simulateMalformedOutput: true,
    });
    const res = await checkCampusBooking(
      {
        roomId: "C301",
        roomCapacity: 20,
        attendeeCount: 10,
        startHour: 11,
        durationHours: 1,
        isRoomAvailable: true,
        explain: true,
      },
      malformedAdapter
    );

    expect(res.decision.allowed).toBe(true);
    expect(res.explanation.status).toBe("fallback");
  });
});

```

### 4.2 Every changed file, decided

**Decision:** `accept`, `modify` or `reject`.
| File | What the assistant changed | Decision | Why |
| --- | --- | --- | --- |
| src/explain.ts | Added explanation validation, mock adapter, timeout and fallback | modify | The feature met the requirements, but I reviewed and adjusted the implementation to ensure safe fallback behaviour and timeout cancellation. |
| src/explain.test.ts | Added E1–E9 and additional safety tests | modify | The tests covered the main cases, but I modified E8 to verify that the adapter's AbortSignal is actually aborted after timeout. |
| src/App.tsx | Integrated explanation into the UI without changing booking authority | modify | I removed duplicated reason-code logic and reused getBookingReasons() from bookingRules.ts. |
### 4.3 The adapter

| | |
| --- | --- |
| The mock adapter (its name in `explain.ts`) | mockAdapter |
| The timeout (milliseconds) | 1000 ms |
| A real-model adapter too? (`no`, or `yes` and where it runs, and where its key lives) | no |

---

## 5. Task 4 — prompt engineering

### 5.1 Three instructions

```text
A: You are an assistant for a Smart Campus Room Availability Checker.

Explain whether a room is available or unavailable based on the provided JSON input.

Keep the explanation short, clear, and understandable for a student. Do not invent information that is not present in the input.
```

```text
B: You are an explanation assistant for a Smart Campus Room Availability Checker.

The deterministic checker has already decided whether the room is available. Your task is ONLY to explain this result.

Rules:
- Use isAvailable as the source of truth.
- If isAvailable is true, explain that the room is available.
- If isAvailable is false, explain that the room is unavailable.
- Use reasonCode to explain the reason.
- Do not invent bookings, people, dates, times, or other details.
- Keep the explanation under 280 characters and no more than 2 sentences.
- Use simple language suitable for a university student.

Return only the explanation.
```

```text
C: Act as a strict explanation component for a Smart Campus Room Availability Checker.

The input contains:
- roomLabel: room name
- start: requested start time
- end: requested end time
- isAvailable: authoritative boolean decision from canBook()
- reasonCode: the deterministic reason for the decision

Requirements:
1. Never make or change the booking decision.
2. The explanation MUST agree with isAvailable.
3. Use the exact reasonCode to explain why the room is available or unavailable.
4. Never invent booking records, conflicts, users, dates, or additional times.
5. Do not claim that a booking has been confirmed.
6. Maximum 280 characters.
7. Maximum 2 sentences.
8. Use clear, natural English.

Return exactly one explanation and nothing else.
```

### 5.2 The three inputs and the answers

The same three JSON inputs (`available`, `overlap`, `room_blocked`), sent after each prompt in a fresh
chat, and the answers, unedited:

```text
Input 1 — available:

{
  "roomLabel": "Room B204",
  "start": "10:00",
  "end": "11:00",
  "isAvailable": true,
  "reasonCode": "available"
}

Input 2 — overlap:

{
  "roomLabel": "Room A101",
  "start": "12:00",
  "end": "13:00",
  "isAvailable": false,
  "reasonCode": "overlap"
}

Input 3 — room_blocked:

{
  "roomLabel": "Room C301",
  "start": "14:00",
  "end": "15:00",
  "isAvailable": false,
  "reasonCode": "room_blocked"
}

Prompt A — answers:

### Input 1 — Room B204

- Status: Available
- Time: 10:00 – 11:00
- Why: No booking conflicts or blocks were reported (isAvailable: true, reasonCode: "available").

### Input 2 — Room A101

- Status: Unavailable
- Time: 12:00 – 13:00
- Why: The requested time overlaps with another booking (isAvailable: false, reasonCode: "overlap").

### Input 3 — Room C301

- Status: Unavailable
- Time: 14:00 – 15:00
- Why: The room is blocked for use during that time (isAvailable: false, reasonCode: "room_blocked").

Prompt B — answers:

Room B204 is available from 10:00 to 11:00.

Room A101 is unavailable from 12:00 to 13:00 because there is an overlapping booking.

Room C301 is unavailable from 14:00 to 15:00 because the room is blocked.

Prompt C — answers:

1. Room B204 is available from 10:00 to 11:00 because the reason code is available.
2. Room A101 is unavailable from 12:00 to 13:00 because the reason code is overlap.
3. Room C301 is unavailable from 14:00 to 15:00 because the reason code is room_blocked.


```

### 5.3 The comparison

**Clarity** and **consistency:** 1 (poor) to 3 (good). **Agrees with the facts:** `yes` or `no`.
**Invented:** what it made up (a time, a booking, a person), or `nothing`.

| Prompt | Clarity | Consistency | Agrees with the facts | Invented |
| --- | --- | --- | --- | --- |
| A | 3 | 3 | yes | nothing|
| B | 3 | 3 | yes | nothing|
| C | 2 | 3 | yes |  nothing|

### 5.4 The one I chose

**Chosen:** B

<!-- Why, from the table above. Then confirm it is in explain.ts as SYSTEM_INSTRUCTION. -->
Prompt B provides a good balance between clarity, consistency, and accuracy. It uses the deterministic result as the source of truth, explains the reason in simple language, and avoids unsupported details.

The selected prompt was used for the prompt engineering comparison. The current implementation uses a mock adapter; Prompt B is not embedded as a SYSTEM_INSTRUCTION in explain.ts.
---

## 6. Task 5 — tests

### 6.1 The test cases

**Verdict:** `pass`, `fail` or `not run`. **How:** the Vitest test title, or `manual` and what you did.

| ID | Case | Expected | Observed | Verdict | How |
| --- | --- | --- | --- | --- | --- |
| E1 | available | Short explanation says the room is available | Valid available explanation returned | pass | Vitest E1 |
| E2 | overlap | Explanation says unavailable because of overlap | Unavailable overlap explanation returned | pass | Vitest E2 |
| E3 | blocked room | Explanation says the room is blocked | Blocked-room explanation returned| pass | Vitest E3 |
| E4 | invalid time |Safe explanation for invalid time; no invented details | Invalid-time explanation/fallback returned | pass | Vitest E4 |
| E5 | past time | Explanation identifies the past-time condition| Past-time explanation returned | pass | Vitest E5 |
| E6 | empty input | Invalid empty room label is rejected |Input validation rejected it | pass |Vitest E6 |
| E7 | long input | Room label longer than 60 characters is rejected| Input validation rejected it | pass | Vitest E7 |
| E8 | timeout | Timeout returns a safe fallback explanation | Fallback was returned after timeout | pass | Vitest E8 F4 |
| E9 | simulated API failure | Adapter failure returns a safe fallback | Fallback was returned after adapter failure | pass | Vitest E9 |
| UI | the UI never changes the deterministic decision | Explanation is displayed separately and does not determine availability | Available and unavailable cases were tested; the decision and generated explanation are displayed separately | pass | manual: tested both available and unavailable cases in the browser |

### 6.2 The run after the feature

The real output of `npx vitest run` with `explain.test.ts` in place (before the review fixes):

```text
> vite-react-typescript-starter@0.0.0 test
> vitest run


 RUN  v2.1.9 C:/Users/user/se-practice/week-11/app

 ✓ src/booking.test.ts (19)
 ✓ src/explain.test.ts (15)

 Test Files  2 passed (2)
      Tests  34 passed (34)
   Start at 01:44:42
   Duration 1.40s (transform 291ms, setup 0ms, collect 365ms, tests 44ms, environment 1ms, prepare 376ms)


```

### 6.3 Screenshots

| File | What it shows |
| --- | --- |
| `evidence/explain-available.png` | The available booking decision and a separate generated mock explanation.|
| `evidence/explain-fallback.png` | The unavailable case with its fallback explanation. |

---

## 7. Task 6 — the agentic code review

### 7.1 The reviewer and its context

Where it ran, how you made sure it could not edit, and what you gave it (the diff, README,
`AGENTS.md`, the criteria):

<!-- Write below this line -->
I used ChatGPT GPT-6 for a manual, read-only code review. I inspected the implementation and compared the explanation feature with the existing booking logic and tests. I did not run an autonomous Agent Mode reviewer because that feature was not available to me. Therefore, this was a manual review, not a completed autonomous agentic review.
### 7.2 The review prompt and the answer

What you sent, exactly (the deck's prompt):

```text
An autonomous agentic review was not run. No agent prompt or unedited agent response is available.
```

The reviewer's answer, pasted unedited:

```text
(paste here)
```

### 7.3 The findings, verified

At least **three**; at least **two** `confirmed`. **Category:** `correctness`, `security`,
`maintainability`, `performance` or `tests`. **Severity:** `high`, `medium` or `low`. **Found by:**
`reviewer`, `me` or `both`.

| ID | Finding (short) | Category | Severity | File | How I verified it | Label | Found by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| V1 | Reason-code priority was duplicated in the UI and booking rules | maintainability | low | src/App.tsx, src/lib/bookingRules.ts | Compared both implementations and confirmed duplicated logic | confirmed | me |
| V2 | The timeout test did not verify that the adapter stops after receiving an abort signal | tests | low | src/explain.test.ts, src/explain.ts | Inspected E8 and confirmed that the test did not assert signal.aborted | confirmed | me |
| V3 | The invented-detail filter checks a limited set of times and keywords and cannot detect every possible fabricated fact | correctness | low | src/explain.ts | Inspected containsInventedBookingOrTimeDetail() and its checks | plausible | me |
### 7.4 My own inspection, and the linter

What you checked by hand that the reviewer did not, and which of these findings a linter would have
caught and which it could not:

<!-- Write below this line -->
I checked that canBook() remains the authoritative booking decision and that the explanation adapter only returns text. I also checked that the explanation is displayed separately from the booking decision and that the implementation does not make network requests or use a provider API key.

The linter can detect certain code-quality problems, such as unused variables and formatting issues. It cannot prove that an explanation agrees with the deterministic decision, that timeout fallback works correctly, or that the explanation does not invent facts. These behaviors require tests and manual inspection.
---

## 8. Task 7 — repair and regression-test

### 8.1 The first fix

**Finding:** V1

**Why it is necessary:**
The UI duplicated reason-code priority logic already represented by the shared booking rules. Keeping two implementations could cause inconsistent booking explanations if their priority order changed.
**What I rejected from the assistant's proposal, and why:**
No separate reviewer proposal was received. I made this change after my own code inspection.
The diff (`git diff`):

```text
In App.tsx, removed duplicated reason-code evaluation logic.
The UI now calls getBookingReasons() from bookingRules.ts
and maps the first returned issue to the corresponding ReasonCode.
```

### 8.2 The second fix

**Finding:** V2

**Why it is necessary:**
The E8 timeout test checked the fallback result but did not verify that the adapter received an abort signal when the timeout occurred.
**What I rejected from the assistant's proposal, and why:**
No separate reviewer proposal was received. I extended the test to verify the actual cancellation behavior.
The diff (`git diff`):

```text
In explain.test.ts, updated E8 to capture the AbortSignal
passed to the adapter and assert that signal.aborted
is true after the timeout.
```

### 8.3 The final run

The real output of the **full** suite after both fixes: the old booking tests and the feature tests
together. Every test must pass.

```text
Test Files  2 passed (2)
     Tests  34 passed (34)
```

### 8.4 Ready for demonstration?

**Ready:** yes, for demonstrating the current feature; no, as a fully completed Task 6–7 submission.

**What remains unresolved:**

<!-- Write below this line -->
The autonomous agentic review and the two review-driven fixes have not been completed. The current implementation passed 34 automated tests, typecheck, lint, and production build before node_modules was removed.
---

## 9. Checks I am keeping as FAIL or ERROR

Use the same IDs as `known_fails` in `submission.yml`. Write `none` if the run is clean.

| Check | Why it stays |
| --- | --- |
| R2 | The lab report does not yet contain the required complete test-run evidence in the expected format. |
|R3 | The lab report's test evidence section is incomplete. |
| L1 | Required setup and assistant/model information is incomplete or not recognized by the checker. |
| L5 | Implementation file decisions or explanations are incomplete. |
| L6 | Adapter implementation details are incomplete. |
| L7 | Prompt comparison evidence is incomplete or not recognized. |
| L8 |Test evidence is incomplete or not recognized. |
| L9 |Agentic review findings are incomplete.  |
|  L10| Repair evidence is incomplete. |
| L11 | Readiness information is incomplete. |
| L12 | Reflection is incomplete. |
---

## 10. Reflection

<!-- 80-150 words, in your own words, without the assistant: what the AI generated, what you
     verified, and what you changed. Name at least one finding ID (V1...) and one test ID (E1...).
     Worthless: "AI helped me build the feature faster and the review was useful."
     Worth everything: "Bolt wrote explain.ts and put a fetch to the OpenAI API in App.tsx with a
     VITE_ key; I rejected that file and kept the mock (X4). The reviewer's V3, 'prompt injection
     through roomLabel', was unsupported: the label comes from a fixed list. E8 failed at first
     because the timeout was never armed; V1 was confirmed by a test that failed before the fix." -->

<!-- Write your reflection below this line -->
I used Gemini to help implement the explanation feature and ChatGPT to inspect the code and understand possible limitations. I kept the existing canBook() function as the authority for booking decisions. I checked that the explanation is separate from the decision and that the mock adapter does not make network requests. Tests E1–E9 passed, including the timeout and adapter failure cases. During my inspection, I identified V1: the reason-code priority is duplicated in two places. It currently matches, but this may cause maintenance problems later. I also identified limitations in timeout testing and fabricated-detail detection. I did not run an autonomous agentic review, so I cannot claim that the review and repair tasks are fully complete.