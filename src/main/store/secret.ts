import { safeStorage } from 'electron';

export function encryptString(value: string): string {
  if (!value) {
    return '';
  }

  if (!safeStorage.isEncryptionAvailable()) {
    return Buffer.from(value, 'utf8').toString('base64');
  }

  return safeStorage.encryptString(value).toString('base64');
}

export function decryptString(value: string): string {
  if (!value) {
    return '';
  }

  if (!safeStorage.isEncryptionAvailable()) {
    return Buffer.from(value, 'base64').toString('utf8');
  }

  return safeStorage.decryptString(Buffer.from(value, 'base64'));
}
