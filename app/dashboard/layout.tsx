import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  if (!(await cookies()).get("user-jwt")?.value) redirect("/login");
  return children;
}
