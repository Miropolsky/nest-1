import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserColumnLengthsAndLowerEmailUnique1796681400000 implements MigrationInterface {
  name = 'UserColumnLengthsAndLowerEmailUnique1796681400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      DECLARE
        conflict_groups integer;
      BEGIN
        SELECT COUNT(*)::integer INTO conflict_groups
        FROM (
          SELECT LOWER("email")
          FROM "user_entity"
          WHERE "deletedAt" IS NULL
          GROUP BY LOWER("email")
          HAVING COUNT(*) > 1
        ) AS conflicts;

        IF conflict_groups > 0 THEN
          RAISE NOTICE
            'Resolving % case-insensitive email conflict group(s) before normalization',
            conflict_groups;
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_user_entity_email_active"
    `);

    await queryRunner.query(`
      WITH ranked AS (
        SELECT
          "id",
          ROW_NUMBER() OVER (
            PARTITION BY LOWER("email")
            ORDER BY
              CASE WHEN "email" = LOWER("email") THEN 0 ELSE 1 END,
              "id" ASC
          ) AS rn
        FROM "user_entity"
        WHERE "deletedAt" IS NULL
      ),
      rewrites AS (
        SELECT
          u."id",
          LEFT(
            'conflict-'
              || u."id"::text
              || '-'
              || replace(gen_random_uuid()::text, '-', '')
              || '+'
              || u."email",
            255
          ) AS "email"
        FROM "user_entity" AS u
        INNER JOIN ranked AS r ON r."id" = u."id"
        WHERE r.rn > 1
      )
      UPDATE "user_entity" AS u
      SET "email" = rewrites."email"
      FROM rewrites
      WHERE u."id" = rewrites."id"
    `);

    await queryRunner.query(`
      UPDATE "user_entity"
      SET "email" = LOWER("email")
    `);

    // Logins longer than 50 were valid before this limit; plain ALTER would fail,
    // and naive LEFT(..., 50) can collide with UQ_user_entity_login_active.
    await queryRunner.query(`
      DO $$
      DECLARE
        oversized_count integer;
      BEGIN
        SELECT COUNT(*)::integer INTO oversized_count
        FROM "user_entity"
        WHERE LENGTH("login") > 50;

        IF oversized_count > 0 THEN
          RAISE NOTICE
            'Shortening % login value(s) longer than 50 characters before column narrowing',
            oversized_count;
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      UPDATE "user_entity"
      SET "login" = LEFT(
        LEFT("login", 20)
          || '~'
          || "id"::text
          || '~'
          || replace(gen_random_uuid()::text, '-', ''),
        50
      )
      WHERE LENGTH("login") > 50
    `);

    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ALTER COLUMN "login" TYPE character varying(50)
    `);
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ALTER COLUMN "email" TYPE character varying(255)
    `);
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ALTER COLUMN "description" TYPE character varying(1000)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_user_entity_email_lower_active"
      ON "user_entity" (LOWER("email"))
      WHERE "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_user_entity_email_lower_active"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_user_entity_email_active"
      ON "user_entity" ("email")
      WHERE "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ALTER COLUMN "login" TYPE character varying
    `);
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ALTER COLUMN "email" TYPE character varying
    `);
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ALTER COLUMN "description" TYPE character varying
    `);
  }
}
