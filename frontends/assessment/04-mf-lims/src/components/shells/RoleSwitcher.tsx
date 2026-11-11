import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Sparkles, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { env } from "@/env";
import { APPLICANT_SUBTOGGLES } from "@/lib/role-routing";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";
import { APPLICANT_TYPE_LABELS, ROLE_LABELS } from "@/types";

/** سوییچر فشرده نقش دمو — مناسب هدر کنار زنگوله */
export function RoleSwitcher() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const personas = useLimsStore((s) => s.personas);
  const activePersonaId = useLimsStore((s) => s.activePersonaId);
  const currentUser = useLimsStore((s) => s.currentUser);
  const setActivePersona = useLimsStore((s) => s.setActivePersona);
  const setApplicantType = useLimsStore((s) => s.setApplicantType);
  const getHomePath = useLimsStore((s) => s.getHomePath);

  const activePersona = useMemo(
    () => personas.find((p) => p.id === activePersonaId) ?? personas[0],
    [personas, activePersonaId],
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!env.ALLOW_DEMO_PERSONA) return null;

  const switchPersona = (personaId: string) => {
    setActivePersona(personaId);
    const persona = personas.find((p) => p.id === personaId);
    setOpen(false);
    navigate(persona?.homePath ?? getHomePath());
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 max-w-[11rem] items-center gap-2 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2.5 text-[color:var(--color-foreground)] shadow-sm transition-colors duration-[var(--motion-hover)] hover:border-[color:var(--color-brand)]/30 sm:max-w-[14rem]"
        aria-expanded={open}
        aria-haspopup="listbox"
        title="سوییچر نقش دمو"
      >
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand)] text-white">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 text-right">
          <span className="block truncate text-[10px] leading-3 text-[color:var(--color-muted)]">نقش دمو</span>
          <span className="block truncate text-xs font-semibold leading-4">{activePersona.label}</span>
        </span>
        <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="absolute left-0 top-12 z-50 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-[var(--radius-card)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-foreground)] shadow-[var(--elevation-card-shadow-hover)]">
          <div className="border-b border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 py-2">
            <p className="text-xs font-semibold">سوییچر نقش دمو</p>
            <p className="text-[11px] text-[color:var(--color-muted)]">تغییر شخصیت نمایشی برای آزمایش سناریوها</p>
          </div>

          <div className="max-h-72 space-y-1 overflow-y-auto p-2 scrollbar-thin">
            {personas.map((persona) => {
              const active = persona.id === activePersonaId;
              return (
                <button
                  key={persona.id}
                  type="button"
                  onClick={() => switchPersona(persona.id)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-[var(--radius-control)] px-3 py-2 text-right transition-colors",
                    active
                      ? "bg-[color:var(--color-brand)] text-white"
                      : "hover:bg-[color:var(--color-brand-soft)]",
                  )}
                >
                  <UserRound className="mt-0.5 h-4 w-4 shrink-0 opacity-80" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{persona.label}</span>
                    <span
                      className={cn(
                        "block text-[11px]",
                        active ? "text-white/80" : "text-[color:var(--color-muted)]",
                      )}
                    >
                      {persona.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {currentUser.role === "ROLE_USER" ? (
            <div className="border-t border-[color:var(--color-border)] p-2">
              <p className="mb-2 px-1 text-[11px] text-[color:var(--color-muted)]">زیرنقش متقاضی</p>
              <div className="grid grid-cols-2 gap-1.5">
                {APPLICANT_SUBTOGGLES.map((item) => {
                  const active = currentUser.applicant_type === item.type;
                  return (
                    <Button
                      key={item.type}
                      size="sm"
                      variant={active ? "default" : "secondary"}
                      className="h-8 justify-center text-[11px]"
                      onClick={() => setApplicantType(item.type)}
                    >
                      {item.label}
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="border-t border-[color:var(--color-border)] bg-[color:var(--color-background)] px-3 py-2 text-[11px] leading-5 text-[color:var(--color-muted)]">
            نشست فعال: {currentUser.full_name} — {ROLE_LABELS[currentUser.role]}
            {currentUser.applicant_type
              ? ` / ${APPLICANT_TYPE_LABELS[currentUser.applicant_type]}`
              : ""}
          </div>
        </div>
      ) : null}
    </div>
  );
}
