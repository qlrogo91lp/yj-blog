import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

/** 관리자인지 정하는 규칙. 화면, server action, proxy가 모두 이 규칙을 쓴다. */
export function isAdminUser(userId: string | null | undefined): boolean {
  return Boolean(userId);
}

/**
 * 지금 요청이 관리자의 것인지 확인한다.
 * 관리자용 server action과 API는 일을 시작하기 전에 부르고, 아니면 거절한다.
 */
export async function isAdmin(): Promise<boolean> {
  const { userId } = await auth();
  return isAdminUser(userId);
}

/**
 * 관리자가 아니면 홈으로 보낸다. 로그인 버튼이 홈에 있다.
 * `/admin`의 레이아웃과 모든 page가 데이터를 읽기 전에 저마다 부른다.
 */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect('/');
}
