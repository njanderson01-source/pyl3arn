export const DAY = 24 * 60 * 60 * 1000;
/** UTC calendar day key used for daily caps. */
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
