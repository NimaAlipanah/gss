/** Client-only theme persistence. Does not affect RBAC or routing. */

export type LimsTheme = "light" | "dark";

const STORAGE_KEY = "lims-theme";

export function readStoredTheme(): LimsTheme {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme: LimsTheme): void {
  const root = document.documentElement;
  if (theme === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* ignore quota / private mode */
  }
}

export function toggleTheme(): LimsTheme {
  const next: LimsTheme = document.documentElement.classList.contains("dark") ? "light" : "dark";
  applyTheme(next);
  return next;
}

/** Call once before first paint to avoid flash. */
export function bootstrapTheme(): void {
  applyTheme(readStoredTheme());
}
