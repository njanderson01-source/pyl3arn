import { notFound } from "next/navigation";
import { lessons, concepts, getLesson } from "@content/index";
import { LessonView } from "@/components/LessonView";

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }) {
  return { title: getLesson((await params).lessonId)?.title ?? "Lesson" };
}

export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const lesson = getLesson(lessonId);
  if (!lesson) notFound();
  const idx = lessons.findIndex((l) => l.id === lessonId);
  const next = lessons[idx + 1] ? { id: lessons[idx + 1].id, title: lessons[idx + 1].title } : null;
  return <LessonView key={lessonId} lesson={lesson} next={next} conceptTitles={Object.fromEntries(concepts.map((c) => [c.id, c.title]))} />;
}
