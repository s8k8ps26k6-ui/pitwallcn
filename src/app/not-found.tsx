import Link from "next/link";
import s from "./data-pages.module.css";

export default function NotFound() {
  return (
    <main className={s.errorPage}>
      <section className={s.errorState}>
        <p className={s.source}>LAPMETRY / 页面未找到</p>
        <h1 className={s.errorTitle}>404</h1>
        <p className={s.errorDescription}>
          找不到这个页面。可以从赛历重新选择比赛。
        </p>
        <div className={s.errorActions}>
          <Link href="/schedule" className={s.back}>
            查看赛历
          </Link>
          <Link href="/" className={s.back}>
            回到地球
          </Link>
        </div>
      </section>
    </main>
  );
}
