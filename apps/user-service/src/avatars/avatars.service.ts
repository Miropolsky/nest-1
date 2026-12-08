import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import { ClsService } from 'nestjs-cls';
import { PinoLogger } from 'nestjs-pino';
import {
  AVATAR_CLEANUP_QUEUE,
  AVATAR_ORPHAN_REMOVE_JOB,
  avatarOrphanRemoveJobOptions,
} from '../avatar-cleanup/avatar-cleanup.constants.js';
import type { AvatarOrphanRemoveJobData } from '../avatar-cleanup/avatar-cleanup.job.js';
import { resolveRequestId } from '../common/cls/run-with-request-id.js';
import { S3Service } from '../providers/s3/s3.service.js';
import {
  AVATAR_DELETE_FORBIDDEN_MESSAGE,
  AVATAR_NOT_FOUND_MESSAGE,
} from './avatars.messages.js';
import { AvatarsRepository } from './avatars.repository.js';

@Injectable()
export class AvatarsService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly avatarsRepository: AvatarsRepository,
    private readonly logger: PinoLogger,
    @InjectQueue(AVATAR_CLEANUP_QUEUE) private readonly cleanupQueue: Queue,
    private readonly cls: ClsService,
  ) {
    this.logger.setContext(AvatarsService.name);
  }

  async uploadAvatar(
    file: Express.Multer.File,
    userId: number,
  ): Promise<string> {
    await this.avatarsRepository.runInTransaction((manager) =>
      this.avatarsRepository.assertSlotAvailable(userId, manager),
    );

    const fileName = await this.s3Service.upload(file);
    try {
      await this.avatarsRepository.runInTransaction(async (manager) => {
        await this.avatarsRepository.assertSlotAvailable(userId, manager);
        await this.avatarsRepository.save({ userId, fileName }, manager);
      });
    } catch (error) {
      await this.removeUploadedFile(fileName, userId);
      if (!(error instanceof BadRequestException)) {
        this.logger.error(
          {
            userId,
            name: error instanceof Error ? error.name : 'UnknownError',
          },
          'Avatar save failed',
        );
      }
      throw error;
    }

    this.logger.info({ userId }, 'Avatar uploaded');
    return fileName;
  }

  async deleteAvatar(id: number, userId: number): Promise<void> {
    const avatar = await this.avatarsRepository.findActiveById(id);
    if (!avatar) {
      throw new NotFoundException(AVATAR_NOT_FOUND_MESSAGE);
    }

    if (avatar.userId !== userId) {
      this.logger.warn(
        { userId, avatarId: id },
        'User tried to delete another user avatar',
      );
      throw new ForbiddenException(AVATAR_DELETE_FORBIDDEN_MESSAGE);
    }

    await this.avatarsRepository.softDelete(id);
    this.logger.info({ userId, avatarId: id }, 'Avatar deleted');
  }

  private async removeUploadedFile(
    fileName: string,
    userId: number,
  ): Promise<void> {
    try {
      await this.s3Service.remove(fileName);
    } catch (error) {
      this.logger.error(
        {
          userId,
          fileName,
          name: error instanceof Error ? error.name : 'UnknownError',
        },
        'Failed to remove uploaded avatar',
      );
      await this.enqueueOrphanRemoval(fileName, userId);
    }
  }

  private async enqueueOrphanRemoval(
    fileName: string,
    userId: number,
  ): Promise<void> {
    const requestId = resolveRequestId(this.cls);

    try {
      const job = await this.cleanupQueue.add(
        AVATAR_ORPHAN_REMOVE_JOB,
        {
          fileName,
          userId,
          requestId,
        } satisfies AvatarOrphanRemoveJobData,
        {
          ...avatarOrphanRemoveJobOptions,
          jobId: `orphan:${fileName}`,
        },
      );

      this.logger.warn(
        { userId, fileName, jobId: job.id, requestId },
        'Orphan avatar removal enqueued',
      );
    } catch (error) {
      this.logger.error(
        {
          userId,
          fileName,
          name: error instanceof Error ? error.name : 'UnknownError',
        },
        'Failed to enqueue orphan avatar removal',
      );
    }
  }
}
