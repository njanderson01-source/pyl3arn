import { allDrills, lessons } from "@content/index";
import { GymView } from "@/components/GymView";

export const metadata = { title: "Debugging Gym" };
export default function Gym() {
  return <GymView drills={allDrills.map((d) => ({ ...d, lessonId: lessons.find((l) => l.drill.id === d.id)?.id ?? null }))} />;
}
