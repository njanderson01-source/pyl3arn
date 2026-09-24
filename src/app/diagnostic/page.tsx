import { requirePageUser } from "@/lib/server/page";
import { publicDiagnostic } from "@/lib/server/public-content";
import { Diagnostic } from "@/components/Diagnostic";
import { lessons } from "@content/index";

export const metadata = { title: "Diagnostic" };
export default async function Page() {
  await requirePageUser();
  return <Diagnostic questions={publicDiagnostic()} lessonTitles={Object.fromEntries(lessons.map((l) => [l.id, l.title]))} />;
}
