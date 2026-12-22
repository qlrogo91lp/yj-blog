import type { Metadata } from 'next';
import { ContentContainer } from '@/components/layout/content-container';
import { SITE_NAME } from '@/lib/constants';
import { AppListItem } from './_components/app-list-item';
import { apps } from './_utils/apps-data';

export const metadata: Metadata = {
  title: `Apps | ${SITE_NAME}`,
  description: '개발한 웹앱과 앱스토어 앱 목록',
};

export default function AppsPage() {
  return (
    <ContentContainer className="py-10">
      <h1 className="text-2xl font-bold">Apps</h1>
      <p className="mt-2 text-muted-foreground">
        개발한 웹앱과 앱스토어 앱을 소개합니다.
      </p>
      <div className="mt-7.5 grid gap-4 md:grid-cols-2 lg:gap-5">
        {apps.map((app) => (
          <AppListItem key={app.slug} app={app} />
        ))}
      </div>
    </ContentContainer>
  );
}
