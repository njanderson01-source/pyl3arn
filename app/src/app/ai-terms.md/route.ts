import { glossaryMarkdown } from "@content/glossary";

// The whole AI Terms glossary as Markdown (static text built from content/glossary).
export const dynamic = "force-static";
export function GET() {
  return new Response(glossaryMarkdown(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": 'inline; filename="ai-terms.md"', "X-Content-Type-Options": "nosniff" },
  });
}
