"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { clearSession, readUser, saveSession } from "@/lib/api";

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: string;
  scope: "NATIONAL" | "PROVINCE";
  province: string | null;
  orgUnit: string | null;
  unread?: number;
}

const Ctx = createContext<{
  user: SessionUser | null;
  ready: boolean;
  setUser: (user: SessionUser | null, token?: string) => void;
  logout: () => void;
} | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUserState(readUser<SessionUser>());
    setReady(true);
  }, []);

  function setUser(next: SessionUser | null, token?: string) {
    if (next && token) saveSession(token, next);
    if (!next) clearSession();
    setUserState(next);
  }

  return <Ctx.Provider value={{ user, ready, setUser, logout: () => setUser(null) }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("auth");
  return ctx;
}

export const ROLE_FA: Record<string, string> = {
  ADMIN: "مدیر سیستم",
  DIRECTOR_GENERAL: "مدیرکل حقوقی",
  LEGAL_EXPERT: "کارشناس حقوقی ستاد",
  TEACHER: "فرهنگی",
  STUDENT: "دانش‌آموز",
  PUBLIC: "عموم",
  AUDITOR: "واحد نظارتی",
};

export function inquiryPath(role: string, id: string) {
  if (role === "DIRECTOR_GENERAL") return `/manager/inquiries/${id}`;
  if (role === "LEGAL_EXPERT") return `/expert/inquiries/${id}`;
  if (role === "ADMIN" || role === "AUDITOR") return `/my/inquiries/${id}`;
  return `/my/inquiries/${id}`;
}
