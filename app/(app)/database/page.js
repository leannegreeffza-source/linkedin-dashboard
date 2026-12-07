import { Suspense } from 'react';
import DatabaseHub from '@/components/DatabaseHub';
export default function Page() {
  return <Suspense fallback={null}><DatabaseHub /></Suspense>;
}
