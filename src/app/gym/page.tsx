import { requirePageUser } from "@/lib/server/page";
import { publicDrills } from "@/lib/server/public-content";
import { GymView } from "@/components/GymView";

export const metadata = { title: "Debugging Gym" };
export default async function Gym() {
  await requirePageUser();
  return <GymView drills={publicDrills()} />;
}
