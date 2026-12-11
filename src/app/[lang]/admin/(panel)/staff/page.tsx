import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { isAdminRole } from "@/lib/permissions";
import { getDictionary } from "@/i18n/server";
import { AccessButton, AddStaffForm, ResetPasswordForm } from "@/components/admin/staff-forms";
import { Badge, Card, TableSkeleton } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage() {
  const t = await getDictionary();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t.admin.staff.title}</h1>
      <p className="text-sm text-muted">{t.admin.staff.help}</p>
      <Suspense fallback={<TableSkeleton rows={3} />}>
        <StaffList />
      </Suspense>
    </div>
  );
}

async function StaffList() {
  const [me, t] = await Promise.all([requireAdmin({ user: ["list"] }), getDictionary()]);
  const ts = t.admin.staff;
  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, twoFactorEnabled: true, banned: true },
  });

  return (
    <>
      <Card>
        <ul className="flex flex-col divide-y divide-line">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-48 flex-1">
                <p className="font-semibold">
                  {u.name} {u.id === me.id && <span className="text-sm font-normal text-muted">{ts.you}</span>}
                </p>
                <p dir="ltr" className="text-start text-sm text-muted">
                  {u.email}
                </p>
              </div>
              <Badge value={u.role === "owner" ? "CONFIRMED" : "NEW"} label={isAdminRole(u.role) ? t.admin.roles[u.role] : String(u.role)} />
              <span className="text-sm">
                {ts.twoFactor}: <Badge value={u.twoFactorEnabled ? "PAID" : "PENDING"} label={u.twoFactorEnabled ? ts.on : ts.off} />
              </span>
              <Badge value={u.banned ? "CANCELLED" : "DELIVERED"} label={u.banned ? ts.removed : ts.active} />
              {u.role === "staff" && u.id !== me.id && <AccessButton userId={u.id} banned={!!u.banned} t={ts} />}
              {u.role === "staff" && u.id !== me.id && !u.banned && <ResetPasswordForm userId={u.id} t={ts} />}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-3 font-bold">{ts.addTitle}</h2>
        <AddStaffForm t={ts} />
      </Card>
    </>
  );
}
