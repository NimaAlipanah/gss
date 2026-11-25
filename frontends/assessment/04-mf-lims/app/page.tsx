"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatJalali } from "@lims/shared";
import { api } from "@/lib/api";
import { env, loginHref as envLoginHref } from "@/src/env";
import { ROLE_FA, SessionUser, useAuth } from "@/components/auth";
import { DEMO_ACCOUNTS, DEMO_ACCOUNT_ICONS, demoRoleLabel } from "@/components/demo-accounts";
import { Icon } from "@/components/icon";
import { Emblem } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const { user, ready, setUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) router.replace("/dashboard");
  }, [ready, user, router]);

  function loginHref(): string {
    return envLoginHref();
  }

  async function enter(username: string) {
    // بدون سشن مدو/شل — کارت دمو فقط راهنماست؛ ورود از پنجرهٔ خدمات
    if (!user) {
      setError("سشن یافت نشد. وارد شوید.");
      return;
    }
    setBusy(username);
    setError(null);
    try {
      const result = await api<{ token: string; user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username }),
      });
      setUser(result.user, result.token);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود");
    } finally {
      setBusy(null);
    }
  }

  const showMockLogin = import.meta.env.DEV && env.MOCK_LOGIN_ENABLED;

  return (
    <div className="login">
      <section className="login-hero">
        <div className="login-intro">
          <Emblem light />
          <p className="login-agency">وزارت آموزش و پرورش · معاونت حقوقی و امور مجلس</p>
          <h1>سامانه استعلامات حقوقی</h1>
          <p>درگاه ثبت و پیگیری استعلام و دسترسی به پاسخ‌های حقوقی منتشرشده.</p>
        </div>
        <p className="login-date">محیط آزمایشی · {formatJalali(new Date())}</p>
      </section>
      <section className="login-panel" id="main">
        {showMockLogin ? (
          <>
            <h2>انتخاب نقش برای ورود</h2>
            <p>بدون ورود مدو، انتخاب نقش کار نمی‌کند. اول از پنجرهٔ خدمات وارد شوید.</p>
            {error ? (
              <div className="banner bad" role="alert">
                {error}{" "}
                <a href={loginHref()}>ورود</a>
              </div>
            ) : null}
            <div className="roles">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.username}
                  className="role"
                  onClick={() => enter(account.username)}
                  disabled={busy !== null}
                >
                  <span className="icon-tile">
                    <Icon name={DEMO_ACCOUNT_ICONS[account.role]} />
                  </span>
                  <span className="role-copy">
                    <b>{demoRoleLabel(account, ROLE_FA)}</b>
                    <span>{account.name}</span>
                    <span>{busy === account.username ? "در حال ورود…" : account.hint}</span>
                  </span>
                  <span className="role-arrow">
                    <Icon name="arrow" />
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2>ورود به سامانه</h2>
            <p>برای ثبت و پیگیری استعلام، از پنجره خدمات ملی وارد شوید.</p>
            {error ? <div className="banner bad" role="alert">{error}</div> : null}
            <a className="role" href={loginHref()}>
              <span className="icon-tile">
                <Icon name="person" />
              </span>
              <span className="role-copy">
                <b>ورود از پنجره خدمات</b>
                <span>احراز هویت یکپارچه وزارتی</span>
                <span>نشست شما از طریق Gateway بررسی می‌شود</span>
              </span>
              <span className="role-arrow">
                <Icon name="arrow" />
              </span>
            </a>
          </>
        )}
        <nav className="login-links" aria-label="خدمات سامانه">
          <Link href="/bank">
            <Icon name="book" /> بانک پرسش‌ها
          </Link>
          <Link href="/track">
            <Icon name="search" /> پیگیری با کد
          </Link>
        </nav>
      </section>
    </div>
  );
}
