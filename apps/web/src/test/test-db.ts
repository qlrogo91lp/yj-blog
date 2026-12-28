import { PGlite } from '@electric-sql/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from '@/db/schema';

/**
 * 테스트용 메모리 Postgres. schema.ts로 테이블을 만들어 실제 SQL을 실행한다.
 * 운영 DB와 연결되지 않으며 프로세스가 끝나면 사라진다.
 *
 * vi.mock('@/db', async () => ({ db: await createTestDb() })) 형태로 쓴다.
 */
export async function createTestDb() {
  const client = new PGlite();
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema)
  );
  await client.exec(statements.join('\n'));

  return drizzle(client, { schema });
}
