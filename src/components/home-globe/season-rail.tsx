import Link from "next/link";
import { memo, useEffect, useRef } from "react";
import type { UnifiedRace } from "@/lib/atlas/race-detail";
import { Icon } from "../icon";
import { CircuitOutline } from "../race-shared/circuit-outline";
import { raceCopy } from "../race-shared/race-format";
import styles from "./season-rail.module.css";

type Props = {
  events: UnifiedRace[];
  selected: UnifiedRace;
  onSelect: (id: string) => void;
};

export const SeasonRail = memo(function SeasonRail({
  events,
  selected,
  onSelect,
}: Props) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Only scroll this strip. scrollIntoView can also shift the locked page.
    const item = active.current;
    const strip = item?.parentElement;
    if (!item || !strip) return;
    const reveal = () => {
      const left = item.offsetLeft - item.offsetWidth;
      strip.scrollTo({ left, behavior: "instant" });
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [selected.eventId]);
  return (
    <section className={styles.season} aria-label="赛季赛历">
      <header>
        <h2>
          赛季赛历 <small>2026 归档</small>
        </h2>
        <Link
          href={{ pathname: "/schedule", query: { event: selected.eventId } }}
        >
          完整赛历
          <Icon name="next" size={14} />
        </Link>
      </header>
      <div className={styles.strip}>
        {events.map(({ race: item, circuit }) => {
          const copy = raceCopy(item);
          const current = item.id === selected.race.id;
          return (
            <button
              key={item.id}
              ref={current ? active : undefined}
              onClick={() => onSelect(item.id)}
              aria-pressed={current}
            >
              <span>
                <b>R{copy.round}</b>
                {copy.dates}
                <strong>{copy.name}</strong>
              </span>
              <CircuitOutline
                className={styles.trace}
                outline={circuit?.outline}
                title={copy.circuit}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
});
