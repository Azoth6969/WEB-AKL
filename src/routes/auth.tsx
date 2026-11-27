import { createFileRoute } from "@tanstack/react-router";
import { LoginScreen } from "@/components/login-screen";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Login — AKL Accounting System" },
      { name: "description", content: "Halaman login AKL Accounting System untuk siswa dan administrator SMK." },
      { property: "og:title", content: "Login — AKL Accounting System" },
      { property: "og:description", content: "Halaman login AKL Accounting System untuk siswa dan administrator SMK." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginScreen,
});