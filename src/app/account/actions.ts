"use server";

import { APIError } from "better-auth/api";
import { z } from "zod";
import { headers } from "next/headers";
import { accountService } from "./auth";

export async function accountAction(
  action: "send" | "verify" | "logout",
  email = "",
  otp = "",
) {
  const unavailable = "账号服务暂时不可用，请稍后再试。";
  const invalid = "请输入有效的邮箱地址。";
  try {
    const service = accountService();
    const request = await headers();
    if (!service || request.get("origin") !== service.origin)
      return unavailable;
    const { api, take } = service;
    // Do not forward client-controlled IP headers or record the browser fingerprint.
    const cookies = new Headers({ cookie: request.get("cookie") ?? "" });
    if (action === "logout") {
      await api.signOut({ headers: cookies });
      return null;
    }
    if (action !== "send" && action !== "verify") return unavailable;
    if (typeof email !== "string" || email.length > 254) return invalid;
    email = email.trim().toLowerCase();
    if (!z.email().safeParse(email).success) return invalid;
    const ip = process.env.VERCEL
      ? request.get("x-vercel-forwarded-for")
      : "local";
    if (
      !(await take(
        action + ":ip:" + (ip || "unknown"),
        action === "send" ? 6 : 20,
      ))
    )
      return "操作过于频繁，请稍后再试。";
    if (action === "send") {
      if (!(await take("send:email:" + email, 1)))
        return "验证码请求过于频繁，请在 1 分钟后重试。";
      await service.send(email);
    } else {
      if (typeof otp !== "string" || !/^\d{6}$/.test(otp))
        return "请输入 6 位数字验证码。";
      await api.signInEmailOTP({ body: { email, otp }, headers: cookies });
    }
    return null;
  } catch (error) {
    if (error instanceof APIError) {
      switch (error.body?.code) {
        case "INVALID_EMAIL":
          return invalid;
        case "OTP_EXPIRED":
          return "验证码已过期，请重新发送。";
        case "INVALID_OTP":
          return "验证码有误或已失效，请核对最新邮件。";
        case "TOO_MANY_ATTEMPTS":
          return "验证次数已达上限，请重新发送。";
      }
    }
    return action === "send"
      ? "验证码发送失败，请在 1 分钟后重试。"
      : unavailable;
  }
}
