import { MigrationInterface, QueryRunner } from 'typeorm';

export class PartialUniqueIndexesOnUser1796681200000 implements MigrationInterface {
  name = 'PartialUniqueIndexesOnUser1796681200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      DROP CONSTRAINT IF EXISTS "UQ_e74b542753b5bf00d728607f81a"
    `);
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      DROP CONSTRAINT IF EXISTS "UQ_415c35b9b3b6fe45a3b065030f5"
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_user_entity_login_active"
      ON "user_entity" ("login")
      WHERE "deletedAt" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_user_entity_email_active"
      ON "user_entity" ("email")
      WHERE "deletedAt" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_user_entity_login_active"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_user_entity_email_active"`,
    );
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ADD CONSTRAINT "UQ_e74b542753b5bf00d728607f81a" UNIQUE ("login")
    `);
    await queryRunner.query(`
      ALTER TABLE "user_entity"
      ADD CONSTRAINT "UQ_415c35b9b3b6fe45a3b065030f5" UNIQUE ("email")
    `);
  }
}
