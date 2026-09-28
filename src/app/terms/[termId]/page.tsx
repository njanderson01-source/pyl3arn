import { notFound } from "next/navigation";
import { getTerm } from "@content/glossary";
import { TermDetail } from "@/components/terms/TermDetail";

export async function generateMetadata({ params }: { params: Promise<{ termId: string }> }) {
  return { title: `${getTerm((await params).termId)?.term ?? "Term"} · AI Terms` };
}

export default async function TermPage({ params }: { params: Promise<{ termId: string }> }) {
  const { termId } = await params;
  if (!getTerm(termId)) notFound();
  return <TermDetail key={termId} termId={termId} />;
}
