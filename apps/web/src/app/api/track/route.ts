import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { format } from 'date-fns';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { updatePostViews } from '@/db/queries/post-views';
import { dailyStats, referrers } from '@/db/schema';
import { toPostLocale } from '@/lib/post-locale';

export async function POST(request: NextRequest) {
  const { userId } = await auth();
  if (userId) {
    return NextResponse.json({ ok: true });
  }

  const body = await request.json().catch(() => ({}));
  const { referrer, slug } = body as { referrer?: string; slug?: string };
  const locale = toPostLocale(body?.locale);

  const today = format(new Date(), 'yyyy-MM-dd');
  const cookieStore = await cookies();
  const visitorCookie = cookieStore.get('_blog_vid');

  const isNewVisitor = !visitorCookie || visitorCookie.value !== today;

  // upsert: 오늘 날짜 row가 있으면 views +1, 없으면 새로 생성
  await db
    .insert(dailyStats)
    .values({
      date: today,
      views: 1,
      visitors: isNewVisitor ? 1 : 0,
    })
    .onConflictDoUpdate({
      target: dailyStats.date,
      set: {
        views: sql`${dailyStats.views} + 1`,
        visitors: isNewVisitor
          ? sql`${dailyStats.visitors} + 1`
          : sql`${dailyStats.visitors}`,
      },
    });

  // 글 조회수는 언어판마다 따로, 위의 하루 합계는 합쳐 센다
  const postId = slug ? await updatePostViews(slug, locale) : null;

  await db.insert(referrers).values({
    postId,
    locale,
    referrer: referrer ?? '',
  });

  const response = NextResponse.json({ ok: true });

  if (isNewVisitor) {
    response.cookies.set('_blog_vid', today, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24, // 1일
    });
  }

  return response;
}
