import { createFileRoute } from "@tanstack/react-router";
import { LoginScreen } from "@/components/login-screen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Masuk — AKL Accounting System" },
      { name: "description", content: "Masuk ke AKL Accounting System, aplikasi pembelajaran dan pengelolaan akuntansi SMK Jurusan AKL." },
      { property: "og:title", content: "Masuk — AKL Accounting System" },
      { property: "og:description", content: "Masuk ke AKL Accounting System, aplikasi pembelajaran dan pengelolaan akuntansi SMK Jurusan AKL." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginScreen,
});
