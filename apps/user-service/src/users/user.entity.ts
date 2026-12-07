import {
  Check,
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { AvatarEntity } from '../avatars/avatar.entity.js';
import {
  DESCRIPTION_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  LOGIN_MAX_LENGTH,
} from './users.constants.js';

@Entity()
@Index('UQ_user_entity_login_active', ['login'], {
  unique: true,
  where: '"deletedAt" IS NULL',
})
export class UserEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: LOGIN_MAX_LENGTH })
  login: string;

  @Column()
  age: number;

  @Column({ length: DESCRIPTION_MAX_LENGTH })
  description: string;

  @Column({ length: EMAIL_MAX_LENGTH })
  email: string;

  @Column()
  password: string;

  @Column({ type: 'varchar', nullable: true })
  refreshTokenHash: string | null;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;

  @OneToMany(() => AvatarEntity, (avatar: AvatarEntity) => avatar.user)
  avatars: Relation<AvatarEntity>[];

  @Check('balance >= 0')
  @Column({
    name: 'balance',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
  })
  balance: string;
}
