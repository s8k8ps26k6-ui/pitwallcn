import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { accountService } from "./auth";
import { AccountForm, AccountPreview } from "./account-form";
import s from "./account.module.css";

export const metadata: Metadata = {
  title: "账号",
  robots: { index: false, follow: false },
};

async function currentEmail() {
  // Server actions synchronize cookies before render, but not the original headers.
  const jar = await cookies();
  try {
    const service = accountService();
    if (!service) return null;
    const session = await service.api.getSession({
      headers: new Headers({ cookie: jar.toString() }),
    });
    return session?.user.emailVerified ? session.user.email : "";
  } catch {
    return null;
  }
}

export default async function AccountPage() {
  const email = await currentEmail();
  const preview =
    email === null &&
    process.env.VERCEL_ENV === "preview" &&
    !process.env.ACCOUNT_ORIGIN;
  return (
    <main className={s.page}>
      <section className={s.panel} aria-label="LAPMETRY 账号">
        {preview ? (
          <AccountPreview />
        ) : email === null ? (
          <>
            <h1>账号暂不可用</h1>
            <p>你仍可浏览赛历和比赛数据。</p>
          </>
        ) : (
          <AccountForm key={email} signedInEmail={email} />
        )}
        <Link className={s.back} href="/">
          {email ? "返回赛事地球" : "以访客身份继续浏览"}
        </Link>
      </section>
    </main>
  );
}
