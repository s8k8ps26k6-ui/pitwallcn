"use client";

import { useEffect, useRef, useState } from "react";
import { accountAction } from "./actions";
import s from "./account.module.css";

const pendingText = {
  send: "正在发送…",
  verify: "正在验证…",
  logout: "正在退出…",
};

const sampleEmail = "driver@example.test";
const previewSteps = { send: "邮箱", verify: "验证码", logout: "已登录" };
type Step = keyof typeof previewSteps;

export function AccountPreview() {
  const [step, setStep] = useState<Step>("send");
  return (
    <>
      <aside className={s.preview} aria-label="账号界面预览">
        <strong>界面预览</strong> · 使用示例数据，不发邮件或创建账号
        <div role="group" aria-label="切换预览步骤">
          {(Object.keys(previewSteps) as Step[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={step === key}
              onClick={() => setStep(key)}
            >
              {previewSteps[key]}
            </button>
          ))}
        </div>
      </aside>
      <AccountForm
        key={step}
        signedInEmail={step === "logout" ? sampleEmail : ""}
        preview={{ step, setStep }}
      />
    </>
  );
}

export function AccountForm({
  signedInEmail,
  preview,
}: {
  signedInEmail: string;
  preview?: { step: Step; setStep: (step: Step) => void };
}) {
  const [email, setEmail] = useState(preview ? sampleEmail : "");
  const [otp, setOtp] = useState(preview ? "123456" : "");
  const [sent, setSent] = useState(preview?.step === "verify");
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<keyof typeof pendingText | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const action = signedInEmail ? "logout" : sent ? "verify" : "send";

  useEffect(() => {
    if (!retryAt) return;
    function update() {
      const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setRetryAt(0);
    }
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  function validate() {
    if (sent) return /^\d{6}$/.test(otp) ? "" : "请输入 6 位数字验证码。";
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
      input.current?.validity.valid
      ? ""
      : "请输入有效的邮箱地址。";
  }

  async function submit(kind: keyof typeof pendingText) {
    if (preview) {
      preview.setStep(
        kind === "send" ? "verify" : kind === "verify" ? "logout" : "send",
      );
      return;
    }
    if (pending) return;
    if (kind !== "logout" && !(kind === "send" && sent)) {
      const message = validate();
      if (message) {
        setError(message);
        input.current?.focus();
        return;
      }
    }
    setError("");
    setPending(kind);
    try {
      const message = await accountAction(
        kind,
        email.trim(),
        kind === "verify" ? otp : "",
      );
      if (message) {
        setError(message);
        input.current?.select();
      } else if (kind === "send") {
        setSent(true);
        setOtp("");
        setRetryAt(Date.now() + 60000);
        requestAnimationFrame(() => input.current?.focus());
      }
      // Session changes re-render the server page using the signed cookie.
    } catch {
      setError("连接失败，请检查网络后重试。");
    } finally {
      setPending(null);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit(action);
      }}
    >
      <h1 aria-live="polite">
        {signedInEmail ? "已登录" : sent ? "验证邮箱" : "注册或登录"}
      </h1>
      <p role="status">
        {signedInEmail ? (
          <>
            邮箱已验证
            <br />
            <strong>{signedInEmail}</strong>
          </>
        ) : sent ? (
          <>
            6 位验证码已发送至 <strong>{email}</strong>，5 分钟内有效。
          </>
        ) : (
          "首次验证自动注册，已有账号直接登录。"
        )}
      </p>
      {!signedInEmail && (
        <label className={s.field}>
          {sent ? "验证码" : "邮箱地址"}
          <input
            key={action}
            ref={input}
            type={sent ? "text" : "email"}
            autoComplete={preview ? "off" : sent ? "one-time-code" : "email"}
            inputMode={sent ? "numeric" : "email"}
            maxLength={sent ? 6 : 254}
            required
            autoCapitalize="none"
            spellCheck={false}
            readOnly={!!preview || !!pending}
            aria-invalid={!!error}
            aria-describedby={error ? "account-error" : undefined}
            value={sent ? otp : email}
            onChange={(event) => {
              (sent ? setOtp : setEmail)(event.target.value);
              setError("");
            }}
            onBlur={() => {
              if (!pending && !error && (sent ? otp : email))
                setError(validate());
            }}
          />
        </label>
      )}
      {error && (
        <div role="alert" id="account-error" className={s.error}>
          {error}
        </div>
      )}
      <button
        type="submit"
        className={signedInEmail ? s.logout : s.primary}
        disabled={!!pending}
        aria-live="polite"
      >
        {pending === action
          ? pendingText[action]
          : signedInEmail
            ? "退出登录"
            : sent
              ? "验证并登录"
              : "发送验证码"}
      </button>
      {sent && (
        <div className={s.options}>
          <button
            type="button"
            disabled={!!pending}
            onClick={() => {
              if (preview) return preview.setStep("send");
              setSent(false);
              setOtp("");
              setError("");
              requestAnimationFrame(() => input.current?.select());
            }}
          >
            更换邮箱
          </button>
          <button
            type="button"
            disabled={!!preview || !!pending || remaining > 0}
            onClick={() => void submit("send")}
          >
            {pending === "send"
              ? pendingText.send
              : remaining
                ? `${remaining} 秒后重发`
                : "重新发送"}
          </button>
        </div>
      )}
    </form>
  );
}
