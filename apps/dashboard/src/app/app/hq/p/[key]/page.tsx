import { ProjectView } from '@/components/hq/project-view';

export const dynamic = 'force-dynamic';

export default function ProjectPage({ params }: { params: { key: string } }) {
  return <ProjectView projectKey={params.key} />;
}
