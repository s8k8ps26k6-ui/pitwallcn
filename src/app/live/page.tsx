import { LiveTimingTable } from "@/components/live-timing-table";
import { getLiveTiming } from "@/lib/f1-service";
import styles from "@/app/data-pages.module.css";
import view from "@/components/live-timing.module.css";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  const snapshot = await getLiveTiming();

  return (
    <main className={`${styles.page} ${view.livePage}`}>
      <LiveTimingTable snapshot={snapshot} />
    </main>
  );
}
