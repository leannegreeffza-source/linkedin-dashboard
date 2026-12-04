import { redirect } from 'next/navigation';
import { getCurrentUser, publicUser } from '@/lib/auth';
import { StorageNotConfigured } from '@/lib/store';
import Shell from '@/components/Shell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  let user;
  try {
    user = await getCurrentUser();
  } catch (e) {
    return (
      <div className="mx-auto mt-24 max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        <div className="mb-1 font-semibold">Setup needed</div>
        {e instanceof StorageNotConfigured ? e.message : e.message}
      </div>
    );
  }
  if (!user) redirect('/login');
  return <Shell user={publicUser(user)}>{children}</Shell>;
}
