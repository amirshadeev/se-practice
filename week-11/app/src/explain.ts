export const REASON_CODES = [
  'available',
  'invalid_time',
  'past_time',
  'too_long',
  'room_blocked',
  'overlap',
] as const;

export type ReasonCode = (typeof REASON_CODES)[number];

export interface ExplainInput {
  roomLabel: string;
  start: string;
  end: string;
  isAvailable: boolean;
  reasonCode: ReasonCode;
}

export interface ExplainOutput {
  explanation: string;
}

export type ExplanationAdapter = (
  input: ExplainInput,
  signal?: AbortSignal,
) => Promise<ExplainOutput | string> | ExplainOutput | string;

const HH_MM_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const MAX_ROOM_LABEL_LENGTH = 60;
const MAX_EXPLANATION_LENGTH = 280;
const MAX_SENTENCES = 2;
const DEFAULT_TIMEOUT_MS = 1000;

const UNAVAILABLE_CODES = new Set<ReasonCode>([
  'invalid_time',
  'past_time',
  'too_long',
  'room_blocked',
  'overlap',
]);

function isValidReasonCode(value: unknown): value is ReasonCode {
  return typeof value === 'string' && (REASON_CODES as readonly string[]).includes(value);
}

function isValidHhMm(value: unknown): value is string {
  return typeof value === 'string' && HH_MM_REGEX.test(value);
}

export function validateExplainInput(input: unknown): ExplainInput {
  if (!input || typeof input !== 'object') {
    throw new Error('Explanation input must be a non-null object.');
  }

  const candidate = input as Record<string, unknown>;

  if (typeof candidate.roomLabel !== 'string') {
    throw new Error('roomLabel must be a string.');
  }
  const trimmedRoomLabel = candidate.roomLabel.trim();
  if (
    trimmedRoomLabel.length === 0 ||
    candidate.roomLabel.length > MAX_ROOM_LABEL_LENGTH ||
    trimmedRoomLabel.length > MAX_ROOM_LABEL_LENGTH
  ) {
    throw new Error('roomLabel must be between 1 and 60 characters.');
  }

  if (!isValidHhMm(candidate.start)) {
    throw new Error('start must be a valid "HH:MM" 24-hour time string.');
  }

  if (!isValidHhMm(candidate.end)) {
    throw new Error('end must be a valid "HH:MM" 24-hour time string.');
  }

  if (typeof candidate.isAvailable !== 'boolean') {
    throw new Error('isAvailable must be a boolean.');
  }

  if (!isValidReasonCode(candidate.reasonCode)) {
    throw new Error('reasonCode is not one of the allowed reason codes.');
  }

  if (candidate.isAvailable && candidate.reasonCode !== 'available') {
    throw new Error('When isAvailable is true, reasonCode must be "available".');
  }

  if (!candidate.isAvailable && candidate.reasonCode === 'available') {
    throw new Error('When isAvailable is false, reasonCode cannot be "available".');
  }

  return {
    roomLabel: trimmedRoomLabel,
    start: candidate.start,
    end: candidate.end,
    isAvailable: candidate.isAvailable,
    reasonCode: candidate.reasonCode,
  };
}

function countSentences(text: string): number {
  const matches = text.match(/[^.!?]+(?:[.!?]+|$)/g);
  if (!matches) {
    return 0;
  }
  return matches.map((s) => s.trim()).filter((s) => s.length > 0).length;
}

function containsInventedBookingOrTimeDetail(
  explanation: string,
  input: ExplainInput,
): boolean {
  const allowedTimes = new Set([input.start, input.end]);
  const timeMatches = explanation.match(/\b\d{1,2}:\d{2}\b/g) ?? [];
  for (const foundTime of timeMatches) {
    const normalized = foundTime.padStart(5, '0');
    if (!allowedTimes.has(normalized) && !allowedTimes.has(foundTime)) {
      return true;
    }
  }

  const forbiddenKeywords = [
    /\bbooking\s*(id|#|number|ref|code)\b/i,
    /\breservation\s*(id|#|number|ref|code)\b/i,
    /\bbooked\s+by\b/i,
    /\battendee/i,
    /\borganizer/i,
    /\bstudent\b/i,
  ];
  return forbiddenKeywords.some((pattern) => pattern.test(explanation));
}

function agreesWithAvailability(explanation: string, isAvailable: boolean): boolean {
  const lower = explanation.toLowerCase();

  const withoutNegatedAvailable = lower.replace(
    /\b(?:not|never|no longer|isn't|isnt|aren't|arent)\s+available\b/g,
    '',
  );

  // Strip explicit absence-of-conflict phrases (e.g. "no conflicts", "no rule conflicts")
  // so they do not trigger unavailability conflict detection.
  const withoutNoConflicts = lower.replace(
    /\bno\s+(?:booking\s+|room\s+|schedule\s+|time\s+|rule\s+)?conflicts?\b/g,
    '',
  );

  const claimsUnavailable =
    /\b(?:not|never|no longer|isn't|isnt|aren't|arent)\s+(?:available|free|open|bookable)\b/.test(
      lower,
    ) ||
    /\b(?:unavailable|cannot\s+(?:be\s+)?book(?:ed)?|can't\s+(?:be\s+)?book(?:ed)?|unable\s+to\s+book|denied|rejected|blocked|overlaps?|overlapping|conflict(?:s|ing)?|past\s+time|in\s+the\s+past|after\s+(?:the\s+)?current\s+time|too\s+long|time\s+range\s+is\s+invalid|invalid\s+time(?:\s+range)?|duration\s+exceeds?(?:\s+the)?(?:\s+(?:max|maximum|allowed))?\s+(?:duration|limit)|exceeds?(?:\s+the)?(?:\s+(?:max|maximum|allowed))?\s+(?:duration|limit))\b/.test(
      withoutNoConflicts,
    );

  const claimsAvailable =
    /\b(?:is|are|remains?|looks?)\s+(?:currently\s+)?(?:available|free|open|bookable)\b/.test(
      withoutNegatedAvailable,
    ) ||
    /\b(?:free\s+to\s+book|open\s+for\s+booking|can\s+be\s+booked|ready\s+to\s+book|approved\s+for\s+booking)\b/.test(
      withoutNegatedAvailable,
    );

  if (isAvailable) {
    if (claimsUnavailable || !claimsAvailable) {
      return false;
    }
    return true;
  }

  if (claimsAvailable || !claimsUnavailable) {
    return false;
  }
  return true;
}

function matchesReasonCode(explanation: string, reasonCode: ReasonCode): boolean {
  const lower = explanation.toLowerCase();

  switch (reasonCode) {
    case 'available':
      return /\b(?:available|free|open|bookable)\b/.test(lower);
    case 'invalid_time':
      return /\b(?:invalid\s+time(?:\s+range)?|time\s+range\s+is\s+invalid|invalid\s+start\s+or\s+end\s+time)\b/.test(
        lower,
      );
    case 'past_time':
      return /\b(?:start\s+time\s+is\s+in\s+the\s+past|in\s+the\s+past|start\s+time\s+(?:must|has\s+to)\s+be\s+after\s+(?:the\s+)?current\s+time|after\s+(?:the\s+)?current\s+time)\b/.test(
        lower,
      );
    case 'too_long':
      return /\b(?:duration\s+exceeds?(?:\s+the)?(?:\s+(?:max|maximum|allowed))?\s+(?:duration|limit)|exceeds?(?:\s+the)?(?:\s+(?:max|maximum|allowed))?\s+duration|duration\s+is\s+too\s+long)\b/.test(
        lower,
      );
    case 'room_blocked':
      return /\b(?:room\s+(?:is\s+)?(?:currently\s+)?blocked|blocked\s+room)\b/.test(
        lower,
      );
    case 'overlap':
      return /\b(?:overlap|overlaps?|overlapping|booking\s+conflict|schedule\s+conflict|time\s+conflict|conflicting\s+booking)\b/.test(
        lower,
      );
  }
}

export function validateExplainOutput(
  rawOutput: unknown,
  input: ExplainInput,
): ExplainOutput | null {
  const text =
    typeof rawOutput === 'string'
      ? rawOutput.trim()
      : rawOutput &&
          typeof rawOutput === 'object' &&
          typeof (rawOutput as { explanation?: unknown }).explanation === 'string'
        ? ((rawOutput as { explanation: string }).explanation).trim()
        : '';

  if (!text) {
    return null;
  }

  if (text.length > MAX_EXPLANATION_LENGTH) {
    return null;
  }

  const sentenceCount = countSentences(text);
  if (sentenceCount === 0 || sentenceCount > MAX_SENTENCES) {
    return null;
  }

  if (!agreesWithAvailability(text, input.isAvailable)) {
    return null;
  }

  if (!matchesReasonCode(text, input.reasonCode)) {
    return null;
  }

  if (containsInventedBookingOrTimeDetail(text, input)) {
    return null;
  }

  return { explanation: text };
}

export function getFallbackExplanation(input: ExplainInput): ExplainOutput {
  const base = `${input.roomLabel} (${input.start}–${input.end})`;
  switch (input.reasonCode) {
    case 'available':
      return { explanation: `${base} is available for booking.` };
    case 'invalid_time':
      return { explanation: `${base} is unavailable due to an invalid time range.` };
    case 'past_time':
      return { explanation: `${base} is unavailable because the start time is in the past.` };
    case 'too_long':
      return { explanation: `${base} is unavailable because the duration exceeds the limit.` };
    case 'room_blocked':
      return { explanation: `${base} is unavailable because the room is blocked.` };
    case 'overlap':
      return { explanation: `${base} is unavailable due to an overlapping booking.` };
    default: {
      const fallbackText = UNAVAILABLE_CODES.has(input.reasonCode)
        ? `${base} is unavailable.`
        : `${base} is unavailable because availability could not be verified.`;
      return { explanation: fallbackText };
    }
  }
}

export const mockAdapter: ExplanationAdapter = async (
  input: ExplainInput,
): Promise<ExplainOutput> => {
  const slot = `${input.start} to ${input.end}`;
  switch (input.reasonCode) {
    case 'available':
      return {
        explanation: `Mock summary: ${input.roomLabel} is free to book from ${slot} with no conflicts.`,
      };
    case 'invalid_time':
      return {
        explanation: `Mock summary: ${input.roomLabel} cannot be booked from ${slot} because the time range is invalid.`,
      };
    case 'past_time':
      return {
        explanation: `Mock summary: ${input.roomLabel} cannot be booked from ${slot} because the start time is in the past.`,
      };
    case 'too_long':
      return {
        explanation: `Mock summary: ${input.roomLabel} cannot be booked from ${slot} because the duration exceeds the allowed limit.`,
      };
    case 'room_blocked':
      return {
        explanation: `Mock summary: ${input.roomLabel} cannot be booked from ${slot} because the room is blocked.`,
      };
    case 'overlap':
      return {
        explanation: `Mock summary: ${input.roomLabel} cannot be booked from ${slot} because it overlaps an existing booking.`,
      };
  }
};

export async function explainAvailability(
  rawInput: ExplainInput,
  adapter: ExplanationAdapter = mockAdapter,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<ExplainOutput> {
  const validatedInput = validateExplainInput(rawInput);

  if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error('timeoutMs must be a positive finite number.');
  }

  const controller = new AbortController();
  let timerId: ReturnType<typeof setTimeout> | undefined;

  try {
    const adapterPromise = Promise.resolve().then(() =>
      adapter(validatedInput, controller.signal),
    );

    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => {
        controller.abort();
        reject(new Error('Explanation adapter timed out.'));
      }, timeoutMs);
    });

    const rawResult = await Promise.race([adapterPromise, timeoutPromise]);
    const validatedOutput = validateExplainOutput(rawResult, validatedInput);

    if (!validatedOutput) {
      return getFallbackExplanation(validatedInput);
    }

    return validatedOutput;
  } catch {
    return getFallbackExplanation(validatedInput);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}