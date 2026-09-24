import { requirePageUser } from "@/lib/server/page";
import { Onboarding } from "@/components/Onboarding";
import { lessons } from "@content/index";

export const metadata = { title: "Welcome" };
export default async function Page() {
  await requirePageUser();
  return <Onboarding firstLessonId={lessons[0].id} />;
}
