import "server-only";
import { createHmac } from "node:crypto";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { createTransport } from "nodemailer";
import { Pool } from "pg";

function createAccountService() {
  const {
    ACCOUNT_ORIGIN: origin,
    ACCOUNT_SECRET: secret,
    ACCOUNT_DATABASE_URL: databaseUrl,
    ACCOUNT_SMTP_HOST: host,
    ACCOUNT_SMTP_USER: user,
    ACCOUNT_SMTP_PASSWORD: pass,
    ACCOUNT_FROM: from,
  } = process.env;
  if (
    !origin ||
    !databaseUrl ||
    !secret ||
    secret.trim().length < 32 ||
    !host ||
    !from
  )
    return null;
  if (
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin ||
    !URL.canParse(databaseUrl) ||
    !/^postgres(ql)?:$/.test(new URL(databaseUrl).protocol)
  )
    return null;

  const local = process.env.ACCOUNT_LOCAL_TEST === "1";
  if (local) {
    if (
      process.env.VERCEL ||
      !origin.startsWith("http://127.0.0.1:") ||
      new URL(databaseUrl).hostname !== "127.0.0.1" ||
      host !== "127.0.0.1"
    )
      return null;
  } else if (!origin.startsWith("https://") || !user || !pass) return null;

  const database = new Pool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    query_timeout: 8000,
  });
  database.on("error", () =>
    console.error("Account database connection closed"),
  );
  const transport = createTransport({
    host,
    port: local ? 1025 : 465,
    secure: !local,
    auth: local ? undefined : { user, pass },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  const digest = (value: string) =>
    createHmac("sha256", secret).update(value).digest("hex");
  async function sendVerificationOTP({
    email,
    otp,
  }: {
    email: string;
    otp: string;
  }) {
    if (local && !email.endsWith(".test"))
      throw new Error("Test recipients only");
    await transport.sendMail({
      from: { name: "LAPMETRY", address: from },
      to: { name: "", address: email },
      subject: "LAPMETRY 邮箱验证码",
      text: `你的验证码是 ${otp}，5 分钟内有效。\n\n请勿与他人分享。如非本人操作，请忽略这封邮件。`,
    });
  }
  const auth = betterAuth({
    appName: "LAPMETRY",
    baseURL: origin,
    secret,
    database,
    telemetry: { enabled: false },
    logger: { disabled: true },
    advanced: { useSecureCookies: !local, cookiePrefix: "lapmetry" },
    session: { expiresIn: 7 * 86400, disableSessionRefresh: true },
    verification: { storeIdentifier: "hashed" },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 5,
        storeOTP: { hash: async (otp) => digest("otp:" + otp) },
        sendVerificationOTP,
      }),
      nextCookies(),
    ],
  });

  // Server actions bypass Better Auth's HTTP limiter. Share counters across instances.
  async function take(key: string, max: number) {
    const result = await database.query(
      `INSERT INTO account_limit AS l (key, hits, expires)
       VALUES ($1, 1, now() + interval '60 seconds')
       ON CONFLICT (key) DO UPDATE SET
         hits = CASE WHEN l.expires <= now() THEN 1 ELSE l.hits + 1 END,
         expires = CASE WHEN l.expires <= now() THEN excluded.expires ELSE l.expires END
       WHERE l.expires <= now() OR l.hits < $2
       RETURNING hits`,
      [digest("limit:" + key), max],
    );
    return result.rowCount === 1;
  }
  // Better Auth catches background delivery errors. Await SMTP acceptance here
  // before telling the browser to proceed. Only the mail transport receives the code.
  async function send(email: string) {
    const otp = await auth.api.createVerificationOTP({
      body: { email, type: "sign-in" },
    });
    await sendVerificationOTP({ email, otp });
  }
  return { api: auth.api, origin, take, send };
}

let service: ReturnType<typeof createAccountService> | undefined;
export function accountService() {
  if (service === undefined) service = createAccountService();
  return service;
}
