// ---------------------------------------------------------------------------
// Shared enum-ish constants.
//
// These deliberately live outside the "use server" action modules: a file with
// the "use server" directive may only export async functions, so any `const`
// exported from one arrives on the client as undefined. Keeping the values here
// lets both the server actions and the client components import them safely.
// ---------------------------------------------------------------------------

/** Highlight palette. Values match the --color-hl-* tokens in globals.css. */
export const HIGHLIGHT_COLORS = ["amber", "rose", "sky", "emerald", "violet"] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/** The kinds of post someone can share to the community. */
export const POST_KINDS = ["reflection", "prayer", "insight"] as const;
export type PostKind = (typeof POST_KINDS)[number];

/** Reactions available on a post. "pray" is only offered on prayer requests. */
export const REACTION_KINDS = ["amen", "pray"] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];
