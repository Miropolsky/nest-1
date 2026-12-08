import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcrypt';
import { PASSWORD_SALT_ROUNDS } from '../password.constants.js';

@Injectable()
export class PasswordHasher {
  hash(plain: string): Promise<string> {
    return hash(plain, PASSWORD_SALT_ROUNDS);
  }

  compare(plain: string, hashed: string): Promise<boolean> {
    return compare(plain, hashed);
  }
}
