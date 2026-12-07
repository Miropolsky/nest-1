import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserColumnLengthsAndLowerEmailUnique1796681400000 implements MigrationInterface {
  name = 'UserColumnLengthsAndLowerEmailUnique1796681400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "user_entity"
      SET "email" = LOWER("email")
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
      DROP INDEX IF EXISTS "UQ_user_entity_email_active"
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
