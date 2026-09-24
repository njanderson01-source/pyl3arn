import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/server/page";
import { getDb } from "@/lib/db";
import { getPublicLesson } from "@/lib/server/public-content";
import { lessonProgressMap } from "@/lib/server/learning";
import { lessons, concepts } from "@content/index";
import { LessonView } from "@/components/LessonView";

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }) {
  const l = getPublicLesson((await params).lessonId);
  return { title: l?.title ?? "Lesson" };
}

export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const user = await requirePageUser();
  const lesson = getPublicLesson(lessonId);
  if (!lesson) notFound();
  const lp = (await lessonProgressMap(await getDb(), user.id))[lessonId];
  const idx = lessons.findIndex((l) => l.id === lessonId);
  const next = lessons[idx + 1] ? { id: lessons[idx + 1].id, title: lessons[idx + 1].title } : null;
  return <LessonView key={lessonId} lesson={lesson} doneSteps={lp?.steps ?? []} status={lp?.status ?? null} next={next} conceptTitles={Object.fromEntries(concepts.map((c) => [c.id, c.title]))} />;
}
