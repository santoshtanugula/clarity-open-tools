/** A [placeholder] the person must fill in, such as [number of people] or [by what %]. */
export const PLACEHOLDER = /(\[[^\]\n]{1,60}\])/g;

export const hasPlaceholder = (text: string) => /\[[^\]\n]{1,60}\]/.test(text);

/** Splits text into plain parts and placeholders. Placeholders are at the odd positions. */
export const splitPlaceholders = (text: string) => text.split(PLACEHOLDER);
