import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import ActivityReport from '@/components/ActivityReport';
export default async function Page() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') redirect('/');
  return <ActivityReport />;
}
