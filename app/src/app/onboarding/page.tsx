import { Onboarding } from "@/components/Onboarding";
import { lessons } from "@content/index";

export const metadata = { title: "Welcome" };
export default function Page() { return <Onboarding firstLessonId={lessons[0].id} />; }
