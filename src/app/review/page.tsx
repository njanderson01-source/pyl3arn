import { reviewItems } from "@content/index";
import { ReviewView } from "@/components/ReviewView";

export const metadata = { title: "Review" };
export default function Review() { return <ReviewView items={reviewItems} />; }
