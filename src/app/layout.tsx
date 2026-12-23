import type { Metadata } from "next";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { AppProviders } from "@/components/AppProviders";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Comuna — Red Social Comunitaria",
  description:
    "Conecta con amigos, comunidades y publicaciones en tiempo real con privacidad granular y seguridad OWASP.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-screen pb-16 md:pb-6">
        <AppProviders
          initialUser={
            user
              ? {
                  ...user,
                  createdAt: user.createdAt.toISOString(),
                }
              : null
          }
        >
          <Navbar />
          <main>{children}</main>
        </AppProviders>
      </body>
    </html>
  );
}
