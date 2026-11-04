import React from "react";
import { NotFoundIllustrationSvg } from "./errorPageIllustrations";

export default function StandaloneNotFoundPage({
  message = "صفحهٔ مورد نظر یافت نشد.",
  title = "صفحه یافت نشد",
  homeHref = "#/",
}) {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[1400] flex items-center justify-center overflow-hidden px-4 py-6"
      style={{
        background:
          "radial-gradient(circle at 82% 10%, rgba(2,132,199,0.16) 0%, transparent 42%), radial-gradient(circle at 12% 90%, rgba(99,102,241,0.12) 0%, transparent 40%), linear-gradient(180deg, #f0f9ff 0%, #eff6ff 38%, #f8fafc 100%)",
      }}
    >
      <div className="flex w-full max-w-[460px] flex-col items-center rounded-[2rem] border border-white/85 bg-white/92 px-6 py-8 text-center shadow-[0_1px_0_rgba(255,255,255,0.95)_inset,0_28px_72px_rgba(15,23,42,0.08)] backdrop-blur-md sm:px-9 sm:py-10">
        <NotFoundIllustrationSvg />

        <p
          aria-hidden
          className="mb-3 bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-500 bg-clip-text text-[4rem] font-black leading-none tracking-tight text-transparent sm:text-[4.75rem]"
        >
          404
        </p>

        <div className="mb-4 inline-flex rounded-full border border-sky-300/45 bg-sky-50/95 px-4 py-1 text-[0.72rem] font-extrabold tracking-[0.28em] text-sky-800">
          404
        </div>

        <h1 className="mb-3 text-[1.35rem] font-black tracking-tight text-slate-900 sm:text-[1.55rem]">{title}</h1>
        <p className="mb-7 max-w-[360px] text-[0.95rem] leading-8 text-slate-600 sm:text-[1.02rem]">{message}</p>

        <a
          href={homeHref}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-8 py-3.5 text-[0.96rem] font-extrabold text-white no-underline shadow-[0_12px_32px_rgba(14,165,233,0.28)] transition hover:-translate-y-0.5 hover:bg-blue-700"
        >
          <span className="material-symbols-outlined text-[20px]">home</span>
          بازگشت به صفحهٔ اصلی
        </a>
      </div>
    </div>
  );
}
