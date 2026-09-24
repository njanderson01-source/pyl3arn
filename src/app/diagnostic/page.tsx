import { Diagnostic } from "@/components/Diagnostic";
import { lessons, diagnostic } from "@content/index";

export const metadata = { title: "Diagnostic" };
export default function Page() {
  return <Diagnostic questions={diagnostic} lessonTitles={Object.fromEntries(lessons.map((l) => [l.id, l.title]))} />;
}
