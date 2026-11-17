"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatJalali } from "@lims/shared";
import { api } from "@/lib/api";
import { env } from "@/src/env";
import { ROLE_FA, SessionUser, useAuth } from "@/components/auth";
import { Icon, type IconName } from "@/components/icon";
import { Emblem } from "@/components/ui";

const ACCOUNTS = [
  ["teacher", "فاطمه نوری", "TEACHER", "ثبت و پیگیری استعلام"],
  ["student", "علی رضایی", "STUDENT", "دسترسی دانش‌آموز"],
  ["citizen", "مریم حسینی", "PUBLIC", "نقش پیشنهادی عموم"],
  ["expert", "سارا احمدی", "LEGAL_EXPERT", "کارتابل ستاد، دامنه ملی"],
  ["expert2", "حسین کریمی", "LEGAL_EXPERT", "دامنه استانی"],
  ["director", "رضا محمدی", "DIRECTOR_GENERAL", "تأیید، بازگشت یا رد"],
  ["admin", "نگار سلیمانی", "ADMIN", "تنظیمات، بدون متن پرونده"],
  ["auditor", "واحد بازرسی", "AUDITOR", "مشاهده ممیزی"],
] as const;

const ACCOUNT_ICONS: Record<(typeof ACCOUNTS)[number][2], IconName> = {
  TEACHER: "book", STUDENT: "student", PUBLIC: "person", LEGAL_EXPERT: "inbox",
  DIRECTOR_GENERAL: "check", ADMIN: "settings", AUDITOR: "shield",
};

export default function LoginPage() {
  const router = useRouter();
  const { user, ready, setUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) router.replace("/dashboard");
  }, [ready, user, router]);

  function loginHref(): string {
    const url = new URL("/login", env.SHELL_ORIGIN);
    const returnUrl = new URL("/legal-inquiry/", env.SHELL_ORIGIN).href;
    url.searchParams.set("returnUrl", returnUrl);
    return url.href;
  }

  async function enter(username: string) {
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
            <p>برای ورود آزمایشی، یکی از حساب‌های زیر را انتخاب کنید.</p>
            {error ? <div className="banner bad" role="alert">{error}</div> : null}
            <div className="roles">
              {ACCOUNTS.map(([username, name, role, hint]) => (
                <button key={username} className="role" onClick={() => enter(username)} disabled={busy !== null}>
                  <span className="icon-tile"><Icon name={ACCOUNT_ICONS[role]} /></span>
                  <span className="role-copy">
                    <b>{username === "expert2" ? "کارشناس استان اصفهان" : ROLE_FA[role]}</b>
                    <span>{name}</span>
                    <span>{busy === username ? "در حال ورود…" : hint}</span>
                  </span>
                  <span className="role-arrow"><Icon name="arrow" /></span>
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
              <span className="icon-tile"><Icon name="person" /></span>
              <span className="role-copy">
                <b>ورود از پنجره خدمات</b>
                <span>احراز هویت یکپارچه وزارتی</span>
                <span>نشست شما از طریق Gateway بررسی می‌شود</span>
              </span>
              <span className="role-arrow"><Icon name="arrow" /></span>
            </a>
          </>
        )}
        <nav className="login-links" aria-label="خدمات سامانه">
          <Link href="/bank"><Icon name="book" /> بانک پرسش‌ها</Link>
          <Link href="/track"><Icon name="search" /> پیگیری با کد</Link>
        </nav>
      </section>
    </div>
  );
}
