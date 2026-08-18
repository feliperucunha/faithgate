// ---------------------------------------------------------------------------
// Normalising the raw KJV source text.
//
// The public-domain KJV file carries two different kinds of editorial markup,
// both written with curly braces:
//
//   1. Supplied words — {was}, {it was}. The KJV italicises words the
//      translators added for English grammar that aren't in the Hebrew/Greek.
//      These are part of the verse and must be kept; only the braces go.
//
//   2. Translator margin notes — {the light from...: Heb. between the light
//      and between the darkness}. These are apparatus, not scripture, and
//      make the reader almost unusable if left in.
//
// The two are told apart by shape: a margin note always contains a colon or an
// ellipsis (it is written as "lemma...: note"), while supplied words never do.
//
// Square brackets are left alone — in this text they mark psalm superscriptions
// like "[A Psalm of David.]", which genuinely belong to the passage.
// ---------------------------------------------------------------------------

/**
 * A brace group is a margin note if its text contains a colon or an ellipsis —
 * the "lemma...: note" shape the apparatus always uses.
 */
function isMarginNote(content: string): boolean {
  return content.includes(":") || content.includes("...");
}

/**
 * Resolve brace groups, innermost first.
 *
 * Groups nest — Micah 7:12 reads `{{and from} the fortified cities: or, ...}`,
 * a margin note that itself contains a supplied-word group — so a flat regex
 * pass mangles it. This scans with a depth counter instead: each group is
 * resolved once its contents are known, then folded into its parent.
 */
function resolveBraces(raw: string): string {
  // stack[0] is the output being built; each nested group pushes a new frame.
  const stack: string[] = [""];

  for (const char of raw) {
    if (char === "{") {
      stack.push("");
      continue;
    }

    if (char === "}" && stack.length > 1) {
      const content = stack.pop()!;
      // Drop margin notes entirely; keep supplied words without their braces.
      stack[stack.length - 1] += isMarginNote(content) ? "" : content;
      continue;
    }

    stack[stack.length - 1] += char;
  }

  // An unbalanced "{" (malformed source) leaves frames behind — keep their text
  // rather than silently losing part of the verse.
  return stack.join("");
}

export function cleanVerseText(raw: string): string {
  return (
    resolveBraces(raw)
      // A few verses in the source have a stray, unmatched brace (Romans 16:27,
      // 1 Corinthians 16:24, Hebrews 10:34). Drop the character but keep the
      // words, so no scripture is ever lost to a source typo.
      .replace(/[{}]/g, "")
      // Tidy up the spacing the removals leave behind.
      .replace(/\s+/g, " ")
      .replace(/\s+([,;:.!?])/g, "$1")
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")")
      .trim()
  );
}
