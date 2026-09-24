import { requirePageUser } from "@/lib/server/page";
import { getDb } from "@/lib/db";
import { reviewQueue, masteryMap } from "@/lib/server/learning";
import { reviewItems } from "@content/index";
import { publicReviewItem } from "@/lib/server/public-content";
import { ReviewView } from "@/components/ReviewView";

export const metadata = { title: "Review" };
export default async function Review() {
  const user = await requirePageUser();
  const db = await getDb();
  const [queue, mastery] = await Promise.all([reviewQueue(db, user.id), masteryMap(db, user.id)]);
  return <ReviewView queue={queue} items={reviewItems.map(publicReviewItem)} mastery={mastery.map((m) => ({ conceptId: m.conceptId, title: m.title, level: m.level }))} />;
}
