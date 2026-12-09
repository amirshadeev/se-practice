
import { describe, it, expect, vi } from 'vitest';
import {
  explainAvailability,
  getFallbackExplanation,
  mockAdapter,
  type ExplainInput,
  type ExplanationAdapter,
} from './explain';

const baseAvailableInput: ExplainInput = {
  roomLabel: 'Room A101',
  start: '10:30',
  end: '11:30',
  isAvailable: true,
  reasonCode: 'available',
};

describe('explainAvailability tests', () => {
  it('E1: returns a valid mock explanation for an available slot', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await explainAvailability(baseAvailableInput, mockAdapter, 500);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.explanation).toContain('Room A101');
    expect(result.explanation).toContain('10:30');
    expect(result.explanation).toContain('11:30');
    expect(result.explanation).not.toBe(
      getFallbackExplanation(baseAvailableInput).explanation,
    );
    expect(result.explanation.length).toBeGreaterThan(0);
    expect(result.explanation.length).toBeLessThanOrEqual(280);
    fetchSpy.mockRestore();
  });

  it('E2: returns a valid mock explanation for an overlapping booking', async () => {
    const input: ExplainInput = {
      roomLabel: 'Room A101',
      start: '10:00',
      end: '11:00',
      isAvailable: false,
      reasonCode: 'overlap',
    };

    const result = await explainAvailability(input, mockAdapter, 500);
    expect(result.explanation).toContain('overlap');
    expect(result.explanation).not.toBe(getFallbackExplanation(input).explanation);
  });

  it('E3: returns a valid mock explanation for a blocked room', async () => {
    const input: ExplainInput = {
      roomLabel: 'Lab B202',
      start: '12:00',
      end: '13:00',
      isAvailable: false,
      reasonCode: 'room_blocked',
    };

    const result = await explainAvailability(input, mockAdapter, 500);
    expect(result.explanation).toContain('blocked');
    expect(result.explanation).not.toBe(getFallbackExplanation(input).explanation);
  });

  it('E4: returns a valid mock explanation for an invalid time range', async () => {
    const input: ExplainInput = {
      roomLabel: 'Room A101',
      start: '14:00',
      end: '13:00',
      isAvailable: false,
      reasonCode: 'invalid_time',
    };

    const result = await explainAvailability(input, mockAdapter, 500);
    expect(result.explanation).toContain('time range is invalid');
    expect(result.explanation).not.toBe(getFallbackExplanation(input).explanation);
  });

  it('E5: returns a valid mock explanation for a past time', async () => {
    const input: ExplainInput = {
      roomLabel: 'Room A101',
      start: '09:00',
      end: '09:30',
      isAvailable: false,
      reasonCode: 'past_time',
    };

    const result = await explainAvailability(input, mockAdapter, 500);
    expect(result.explanation).toContain('past');
    expect(result.explanation).not.toBe(getFallbackExplanation(input).explanation);
  });

  it('E6: rejects empty roomLabel', async () => {
    await expect(
      explainAvailability({ ...baseAvailableInput, roomLabel: '   ' }, mockAdapter, 500),
    ).rejects.toThrow();
  });

  it('E7: rejects roomLabel longer than 60 characters', async () => {
    await expect(
      explainAvailability(
        { ...baseAvailableInput, roomLabel: 'R'.repeat(61) },
        mockAdapter,
        500,
      ),
    ).rejects.toThrow();
  });

  it('E8 F4: triggers safe fallback and aborts adapter when it times out', async () => {
  let receivedSignal: AbortSignal | undefined;

  const slowAdapter: ExplanationAdapter = (_input, signal) => {
    receivedSignal = signal;

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          explanation: 'Room A101 is free to book from 10:30 to 11:30.',
        });
      }, 200);
    });
  };

  const result = await explainAvailability(baseAvailableInput, slowAdapter, 20);

  expect(result.explanation).toBe(
    getFallbackExplanation(baseAvailableInput).explanation,
  );
  expect(receivedSignal).toBeDefined();
  expect(receivedSignal?.aborted).toBe(true);
});


  it('E9: triggers safe fallback based on reasonCode when adapter fails', async () => {
    const failingAdapter: ExplanationAdapter = async () => {
      throw new Error('Simulated adapter failure');
    };

    const unavailableInput: ExplainInput = {
      roomLabel: 'Lab B202',
      start: '12:00',
      end: '13:00',
      isAvailable: false,
      reasonCode: 'too_long',
    };

    const result = await explainAvailability(unavailableInput, failingAdapter, 500);
    expect(result.explanation).toBe(
      getFallbackExplanation(unavailableInput).explanation,
    );
  });

  it('falls back when explanation is longer than 280 characters', async () => {
    const longAdapter: ExplanationAdapter = async () => ({
      explanation: `Room A101 is available from 10:30 to 11:30. ${'Details '.repeat(40)}`,
    });

    const result = await explainAvailability(baseAvailableInput, longAdapter, 500);
    expect(result.explanation.length).toBeLessThanOrEqual(280);
    expect(result.explanation).toBe(
      getFallbackExplanation(baseAvailableInput).explanation,
    );
  });

  it('falls back when explanation has more than 2 sentences', async () => {
    const threeSentenceAdapter: ExplanationAdapter = async () => ({
      explanation:
        'Room A101 is available from 10:30 to 11:30. No conflicts exist. You may proceed.',
    });

    const result = await explainAvailability(
      baseAvailableInput,
      threeSentenceAdapter,
      500,
    );
    expect(result.explanation).toBe(
      getFallbackExplanation(baseAvailableInput).explanation,
    );
  });

  it('falls back when explanation contradicts availability', async () => {
    const contradictingAdapter: ExplanationAdapter = async () => ({
      explanation: 'Room A101 is unavailable from 10:30 to 11:30 due to an overlap.',
    });

    const result = await explainAvailability(
      baseAvailableInput,
      contradictingAdapter,
      500,
    );
    expect(result.explanation).toBe(
      getFallbackExplanation(baseAvailableInput).explanation,
    );
  });

  it('falls back when explanation does not match reasonCode', async () => {
    const blockedInput: ExplainInput = {
      roomLabel: 'Room A101',
      start: '10:30',
      end: '11:30',
      isAvailable: false,
      reasonCode: 'room_blocked',
    };

    const mismatchedReasonAdapter: ExplanationAdapter = async () => ({
      explanation:
        'Room A101 cannot be booked from 10:30 to 11:30 because the duration exceeds the allowed limit.',
    });

    const result = await explainAvailability(
      blockedInput,
      mismatchedReasonAdapter,
      500,
    );
    expect(result.explanation).toBe(getFallbackExplanation(blockedInput).explanation);
  });

  it('falls back when explanation invents booking or time details', async () => {
    const inventedTimeAdapter: ExplanationAdapter = async () => ({
      explanation:
        'Room A101 is available from 10:30 to 11:30 after booking #42 ends at 09:00.',
    });

    const result = await explainAvailability(
      baseAvailableInput,
      inventedTimeAdapter,
      500,
    );
    expect(result.explanation).toBe(
      getFallbackExplanation(baseAvailableInput).explanation,
    );
  });

  it('performs no network requests when using mockAdapter', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await explainAvailability(baseAvailableInput, mockAdapter, 500);
    await explainAvailability(
      {
        roomLabel: 'Room A101',
        start: '10:00',
        end: '11:00',
        isAvailable: false,
        reasonCode: 'overlap',
      },
      mockAdapter,
      500,
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
