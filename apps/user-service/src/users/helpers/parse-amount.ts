import { BadRequestException } from '@nestjs/common';
import { Decimal } from 'decimal.js';
import { INVALID_AMOUNT_MESSAGE } from '../users.messages.js';

export function parseAmount(amount: string): string {
  let value: Decimal;
  try {
    value = new Decimal(amount);
  } catch {
    throw new BadRequestException(INVALID_AMOUNT_MESSAGE);
  }

  if (!value.isFinite() || value.lte(0) || value.decimalPlaces() > 2) {
    throw new BadRequestException(INVALID_AMOUNT_MESSAGE);
  }

  return value.toFixed(2);
}
