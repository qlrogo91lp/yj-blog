/** drizzle이 감싼 오류를 따라 내려가 Postgres 오류의 제약 조건 이름을 찾는다. */
export function findConstraint(error: unknown): string | null {
  let current = error;
  while (current instanceof Error) {
    if ('constraint' in current && typeof current.constraint === 'string') {
      return current.constraint;
    }
    current = current.cause;
  }
  return null;
}
