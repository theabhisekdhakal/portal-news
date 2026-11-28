import { redirect } from 'next/navigation';
import { promoteEditionSuperadminSession } from '@/features/accounts/admin-handoff';

// Entry point to the superadmin dashboard: turns a superadmin's edition
// session (from /en/login or /np/login) into the admin session the dashboard
// reads, then sends them on; anyone else goes to /admin/login.
export async function GET() {
  const ok = await promoteEditionSuperadminSession();
  redirect(ok ? '/dashboard/superadmin' : '/admin/login');
}
