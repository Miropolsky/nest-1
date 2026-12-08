import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOutboxMessage1794241000000 implements MigrationInterface {
  name = 'CreateOutboxMessage1794241000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "outbox_message" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "eventId" uuid NOT NULL,
        "topic" character varying(128) NOT NULL,
        "payload" jsonb NOT NULL,
        "status" character varying(32) NOT NULL DEFAULT 'pending',
        "attempts" integer NOT NULL DEFAULT 0,
        "availableAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "lastError" character varying(512),
        "publishedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_outbox_message" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_outbox_message_eventId" UNIQUE ("eventId")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_outbox_message_pending_poll"
      ON "outbox_message" ("status", "availableAt", "createdAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_outbox_message_pending_poll"`,
    );
    await queryRunner.query(`DROP TABLE "outbox_message"`);
  }
}
