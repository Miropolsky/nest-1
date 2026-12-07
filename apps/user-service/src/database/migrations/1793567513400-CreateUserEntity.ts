import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUserEntity1793567513400 implements MigrationInterface {
  name = 'CreateUserEntity1793567513400';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_entity" (
        "id" SERIAL NOT NULL,
        "login" character varying NOT NULL,
        "age" integer NOT NULL,
        "description" character varying NOT NULL,
        "email" character varying NOT NULL,
        "password" character varying NOT NULL,
        "deletedAt" TIMESTAMPTZ,
        CONSTRAINT "PK_b54f8ea623b17094db7667d8206" PRIMARY KEY ("id")
      )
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
    await queryRunner.query(`DROP TABLE "user_entity"`);
  }
}
