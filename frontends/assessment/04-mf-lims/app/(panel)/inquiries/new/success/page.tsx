"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useState } from "react";
import { Icon } from "@/components/icon";
import { Loading } from "@/components/ui";

function Success() {
  const params = useSearchParams();
  const code = params.get("code") || "";
  const [copyMessage, setCopyMessage] = useState("");
  const message = params.get("message") || "استعلام شما با موفقیت ثبت شد.";
  return (
    <section className="card tracking-card">
      <span className="report-icon"><Icon name="check" /></span>
      <h2>ثبت انجام شد</h2>
      <p>{message}</p>
      {code ? <p><bdi className="code-xl">{code}</bdi></p> : null}
      <div className="row-actions">
        {code ? <button className="btn secondary" onClick={() => navigator.clipboard.writeText(code).then(() => setCopyMessage("کد رهگیری کپی شد."), () => setCopyMessage("کد را می‌توانید از متن بالا کپی کنید."))}>رونوشت کد رهگیری</button> : null}
        <Link className="btn ghost" href="/dashboard">پیشخوان</Link>
      </div>
      {copyMessage ? <p role="status">{copyMessage}</p> : null}
    </section>
  );
}

export default function SuccessPage() {
  return <Suspense fallback={<Loading />}><Success /></Suspense>;
}
