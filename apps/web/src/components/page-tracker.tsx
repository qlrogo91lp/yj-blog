'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export function PageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    // admin 경로는 트래킹하지 않음
    if (pathname.startsWith('/admin')) return;

    // /posts/[slug]나 /en/posts/[slug]면 slug와 언어판을 함께 보낸다
    const postMatch = pathname.match(/^(\/en)?\/posts\/([^/]+)$/);
    const post = postMatch
      ? { slug: postMatch[2], locale: postMatch[1] ? 'en' : 'ko' }
      : {};

    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ referrer: document.referrer, ...post }),
    }).catch(() => {
      // 트래킹 실패는 무시
    });
  }, [pathname]);

  return null;
}
