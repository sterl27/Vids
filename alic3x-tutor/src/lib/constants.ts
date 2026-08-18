/** Loudness targets used when the tutor talks about mastering. */
export const LUFS_TARGETS = {
  streaming: -14,
  clubCinematic: -9,
} as const;

/** Sonic lineage anchor from SOUL.md — grounds genre discussion. */
export const LINEAGE = ["Memphis", "Rare Phonk", "s73rl"] as const;

/**
 * The ColdCase rule: export labels carry style/genre descriptors only, never
 * artist names. Enforced in the system prompt and checked by `violatesColdCaseRule`.
 */
export const COLDCASE_RULE =
  "Export labels use style/genre descriptors only — never artist names. " +
  "Correct: memphis-phonk_808-loop_85bpm. Incorrect: travis-scott-style_loop.";

/**
 * Heuristic guard for label suggestions the tutor emits. This catches the
 * common "<name>-style" / "<name>-type" phrasing rather than trying to
 * recognise every artist on earth — the real enforcement is the system prompt.
 */
export function violatesColdCaseRule(label: string): boolean {
  return /\b[a-z0-9]+(?:[-_ ][a-z0-9]+)?[-_ ](?:style|type|esque|vibe)\b/i.test(
    label,
  );
}
