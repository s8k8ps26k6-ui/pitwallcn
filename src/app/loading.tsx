import s from "./loading.module.css";

export default function Loading() {
  return (
    <section className={s.loading} aria-busy="true" role="status">
      <span aria-hidden="true" />
      正在载入赛事数据…
    </section>
  );
}
