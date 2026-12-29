import { PGlite } from '@electric-sql/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeAll, describe, expect, it } from 'vitest';
import * as schema from './schema';

type Snapshot = ReturnType<typeof generateDrizzleJson>;

/** 영어판을 더하기 전, 지금 배포된 코드가 쓰는 구조 */
function toSnapshotBeforeEnglish(snapshot: Snapshot): Snapshot {
  const old = structuredClone(snapshot);
  delete old.tables['public.post_translations'];
  delete old.tables['public.post_translation_tags'];
  delete old.tables['public.categories'].columns.name_en;
  delete old.tables['public.referrers'].columns.locale;
  return old;
}

describe('영어판 구조를 지금 DB에 더한다', () => {
  let client: PGlite;
  let statements: string[];

  beforeAll(async () => {
    const next = generateDrizzleJson(schema);
    const before = toSnapshotBeforeEnglish(next);
    client = new PGlite();
    await client.exec(
      (await generateMigration(generateDrizzleJson({}), before)).join('\n')
    );
    await client.exec(`
      insert into categories (name, slug) values ('리뷰', 'review');
      insert into posts (title, slug, category_id, status, views)
        values ('제목', 'post', 1, 'published', 7);
      insert into referrers (post_id, referrer) values (1, 'https://a.com');
    `);

    statements = await generateMigration(before, next);
    await client.exec(statements.join('\n'));
  });

  it('더하기만 하고 지우거나 바꾸지 않는다', () => {
    expect(statements.length).toBeGreaterThan(0);
    for (const statement of statements) {
      expect(statement).toMatch(
        /^\s*(CREATE TABLE|ALTER TABLE "\w+" ADD (COLUMN|CONSTRAINT))/
      );
    }
  });

  it('이미 있는 테이블에는 제약 조건을 더하지 않는다', () => {
    // 데이터가 있는 테이블에 unique를 더하면 drizzle-kit이 테이블을 비울지 묻는다
    const constrained = statements.flatMap(
      (statement) =>
        statement.match(/ALTER TABLE "(\w+)" ADD CONSTRAINT/)?.[1] ?? []
    );
    expect([...new Set(constrained)].sort()).toEqual([
      'post_translation_tags',
      'post_translations',
    ]);
  });

  it('있던 글, 카테고리, 유입 경로가 그대로 남고 유입 경로는 한국어판이 된다', async () => {
    const { rows } = await client.query(`
      select p.title, p.views, c.name, c.name_en, r.referrer, r.locale
      from posts p
      join categories c on c.id = p.category_id
      join referrers r on r.post_id = p.id
    `);
    expect(rows).toEqual([
      {
        title: '제목',
        views: 7,
        name: '리뷰',
        name_en: null,
        referrer: 'https://a.com',
        locale: 'ko',
      },
    ]);
  });

  it('새 열을 모르는 지금 코드의 저장도 그대로 된다', async () => {
    await client.exec(`
      insert into categories (name, slug, description)
        values ('개발', 'dev', null);
      insert into referrers (post_id, referrer) values (null, '');
    `);
    const { rows } = await client.query(
      `select locale from referrers where post_id is null`
    );
    expect(rows).toEqual([{ locale: 'ko' }]);
  });
});
