import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/600.css";
import "@fontsource/vazirmatn/700.css";
import "./globals.css";
import { AuthProvider } from "@/components/auth";

export const metadata = {
  title: "نسخه نمایشی · سامانه استعلامات حقوقی",
  description: "محیط نمایشی سامانه استعلامات حقوقی وزارت آموزش و پرورش",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <a className="skip" href="#main">پرش به محتوا</a>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
