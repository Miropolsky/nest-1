import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlterOutboxLastErrorToText1794241001000 implements MigrationInterface {
  name = 'AlterOutboxLastErrorToText1794241001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "outbox_message"
      ALTER COLUMN "lastError" TYPE text
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "outbox_message"
      ALTER COLUMN "lastError" TYPE character varying(512)
      USING LEFT("lastError", 512)
    `);
  }
}
