"use client";
import { useState } from "react";
import { ROLE_LABELS, ROLES } from "@lims/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { ErrorBox, Loading } from "@/components/ui";

interface UserRow { id: string; fullName: string; username: string; role: string; scope: string; province: string | null; active: boolean }

export default function UsersPage() {
  const data = useApi<UserRow[]>("/api/admin/users");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function saveRole(user: UserRow, role: string) {
    setPending(true);
    setError(null);
    try {
      await api(`/api/admin/users/${user.id}`, { method: "PUT", body: JSON.stringify({ role, scope: user.scope, province: user.province, active: user.active }) });
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تغییر نقش انجام نشد.");
    } finally {
      setPending(false);
    }
  }
  if (data.loading && !data.data) return <Loading />;
  if (data.error || !data.data) return <ErrorBox message={data.error || "خطا"} onRetry={data.reload} />;
  return (
    <>
      <div className="page-head"><div><h2>کاربران و نقش‌ها</h2><p>مدیر سیستم متن استعلام‌ها را نمی‌بیند.</p></div></div>
      {error && <ErrorBox message={error} />}
      <div className="card table-wrap">
        <table className="responsive">
          <thead><tr><th>نام</th><th>شناسه</th><th>نقش</th><th>دامنه</th><th>وضعیت</th></tr></thead>
          <tbody>
            {data.data.map((user) => (
              <tr key={user.id}>
                <td data-label="نام">{user.fullName}</td>
                <td data-label="شناسه"><bdi>{user.username}</bdi></td>
                <td data-label="نقش">
                  <select aria-label={`نقش ${user.fullName}`} value={user.role} disabled={pending} onChange={(e) => void saveRole(user, e.target.value)}>
                    {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                  </select>
                </td>
                <td data-label="دامنه">{user.scope === "NATIONAL" ? "ملی" : user.province}</td>
                <td data-label="وضعیت"><span className={`badge ${user.active ? "sla-ok" : ""}`}>{user.active ? "فعال" : "غیرفعال"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
