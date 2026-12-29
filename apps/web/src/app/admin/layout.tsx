import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { getPendingReplyCount } from '@/db/queries/comments';
import { requireAdmin } from '@/lib/admin-auth';
import { AdminHeaderAction } from './_actions/admin-header.action';
import { AdminSidebarAction } from './_actions/admin-sidebar.action';
import { AdminMainContainerHandler } from './_handlers/admin-main-container.handler';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  const pendingReplyCount = await getPendingReplyCount();

  return (
    <SidebarProvider>
      <AdminSidebarAction pendingReplyCount={pendingReplyCount} />
      <SidebarInset>
        <AdminHeaderAction />
        <main className="flex-1 px-8 py-8">
          <AdminMainContainerHandler>{children}</AdminMainContainerHandler>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
