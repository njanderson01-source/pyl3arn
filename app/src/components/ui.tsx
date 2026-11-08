export const LEVEL_NAMES = ["Not introduced", "Introduced", "Practiced", "Developing", "Proficient", "Mastered"];
export function Level({ level, needsReview, title }: { level: number; needsReview?: boolean; title?: string }) {
  return (
    <span className={`lvl lvl-${level}`} title={LEVEL_NAMES[level]}>
      <span className="lvl-dot" aria-hidden />
      {title ? <span>{title}</span> : null}
      <span className={title ? "sr-only" : ""}>{title ? `: ${LEVEL_NAMES[level]}` : LEVEL_NAMES[level]}</span>
      {needsReview && <span className="pill warn">review</span>}
    </span>
  );
}
export function relTime(t: number) {
  const d = Date.now() - t;
  if (d < 60_000) return "just now";
  if (d < 3600_000) return `${Math.round(d / 60_000)} min ago`;
  if (d < 86400_000) return `${Math.round(d / 3600_000)} h ago`;
  return `${Math.round(d / 86400_000)} d ago`;
}
const TYPE_LABELS: Record<string, string> = { IncorrectDataHandling: "Incorrect data handling", WrongCondition: "Wrong condition", WrongLoop: "Wrong loop", WrongReturn: "Wrong return value", WrongAssumption: "Wrong assumption" };
export const errorTypeLabel = (t: string) => TYPE_LABELS[t] ?? t;
