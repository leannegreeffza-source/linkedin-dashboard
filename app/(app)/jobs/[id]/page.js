import JobDetail from '@/components/JobDetail';
export default async function Page({ params }) {
  const { id } = await params;
  return <JobDetail id={id} />;
}
