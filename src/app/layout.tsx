import type { Metadata, Viewport } from "next";

import { Header } from "@/components/header";
import { MobileNav } from "@/components/nav";
import { ToastProvider } from "@/components/toast";
import { getCurrentUser } from "@/lib/auth";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FaithGate — read the Bible daily", template: "%s · FaithGate" },
  description:
    "A warm, distraction-free place to read Scripture, follow a reading plan, keep your notes, and grow alongside others.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6ef" },
    { media: "(prefers-color-scheme: dark)", color: "#16120e" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Applies the saved (or system) theme before first paint. Inlined and run
 * synchronously in <head> so there is no flash of the wrong theme.
 */
const THEME_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem("faithgate-theme");
    var dark = saved ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
    var size = localStorage.getItem("faithgate-reader-size");
    if (size) document.documentElement.style.setProperty("--reader-font-size", size);
  } catch (e) {}
})();
`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <ToastProvider>
          <Header />
          {/* Bottom padding clears the mobile tab bar. */}
          <main className="pb-28 md:pb-12">{children}</main>
          <MobileNav signedIn={Boolean(user)} />
        </ToastProvider>
      </body>
    </html>
  );
}
