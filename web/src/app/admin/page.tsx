/**
 * web/src/app/admin/page.tsx
 *
 * Redirect: /admin → /admin/actors
 */

import { redirect } from "next/navigation";

export default function AdminPage() {
  redirect("/admin/actors");
}
