import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import UsersAdmin from '@/components/UsersAdmin';
export default async function Page() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') redirect('/');
  return <UsersAdmin />;
}
