"use client";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { ErrorBox, Loading } from "@/components/ui";

interface Category { id: string; name: string; parentId: string | null; code: string | null; isActive: boolean }

export default function CategoriesPage() {
  const data = useApi<Category[]>("/api/categories");
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [softOffer, setSoftOffer] = useState<Category | null>(null);
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <ErrorBox message={data.error || "خطا"} onRetry={data.reload} />;
  const roots = data.data.filter((item) => !item.parentId);
  const parent = parentId || roots[0]?.id || "";

  async function save(path: string, body?: object, method = "POST") {
    setError(null);
    setPending(true);
    try {
      await api(path, { method, body: body ? JSON.stringify(body) : undefined });
      if (body && method === "POST" && path === "/api/categories") setName("");
      setSoftOffer(null);
      await data.reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && path.includes("/delete")) {
        const id = path.split("/")[3];
        const row = data.data?.find((item) => item.id === id) || null;
        setSoftOffer(row);
        setError("حذف ممکن نیست چون استعلام فعال به این دسته وابسته است. می‌توانید غیرفعال‌سازی نرم انجام دهید.");
      } else {
        setError(err instanceof Error ? err.message : "ذخیره تغییرات انجام نشد.");
      }
    } finally {
      setPending(false);
    }
  }

  function branch(item: Category, ancestors: string[] = []) {
    const parents = [...ancestors, item.id];
    const children = data.data?.filter((child) => child.parentId === item.id && !parents.includes(child.id)) ?? [];
    return (
      <li key={item.id}>
        <div className="category-row">
          <Icon name="folder" />
          <span>{item.name}{item.isActive ? "" : " (غیرفعال)"}</span>
          {!item.code && (
            <span className="row-actions">
              {item.isActive ? (
                <button className="btn small ghost" disabled={pending} onClick={() => void save(`/api/categories/${item.id}`, { isActive: false }, "PUT")}>غیرفعال</button>
              ) : null}
              <button className="btn small ghost" disabled={pending} aria-label={`حذف ${item.name}`} onClick={() => void save(`/api/categories/${item.id}/delete`)}>حذف</button>
            </span>
          )}
        </div>
        {children.length > 0 && <ul>{children.map((child) => branch(child, parents))}</ul>}
      </li>
    );
  }

  return (
    <>
      <div className="page-head"><div><h2>درخت دسته‌بندی</h2><p>مدیریت دسته‌های اصلی و زیرشاخه‌های استعلام</p></div></div>
      {error && <ErrorBox message={error} />}
      {softOffer ? (
        <div className="banner warn" role="status">
          دسته «{softOffer.name}» در استفاده است.
          <button
            className="btn small secondary"
            style={{ marginInlineStart: 8 }}
            disabled={pending}
            onClick={() => void save(`/api/categories/${softOffer.id}`, { isActive: false }, "PUT")}
          >
            غیرفعال‌سازی نرم (isActive=false)
          </button>
        </div>
      ) : null}
      <div className="grid two">
        <section className="card"><ul className="category-tree">{roots.map((root) => branch(root))}</ul></section>
        <form className="card" onSubmit={(event) => {
          event.preventDefault();
          void save("/api/categories", { name: name.trim(), parentId: parent, isActive: true, sortOrder: 1 });
        }}>
          <h3>افزودن زیرشاخه</h3>
          <div className="field"><label htmlFor="cname">نام زیرشاخه</label><input id="cname" required value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label htmlFor="parent">دستهٔ والد</label>
            <select id="parent" value={parent} onChange={(e) => setParentId(e.target.value)}>
              {roots.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <button className="btn" disabled={pending || !parent || !name.trim()} type="submit">افزودن</button>
        </form>
      </div>
    </>
  );
}
