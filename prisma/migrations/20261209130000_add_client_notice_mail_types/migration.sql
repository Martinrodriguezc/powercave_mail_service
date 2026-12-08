-- AlterEnum
ALTER TYPE "MailType" ADD VALUE IF NOT EXISTS 'client_expiring';
ALTER TYPE "MailType" ADD VALUE IF NOT EXISTS 'client_expired';
ALTER TYPE "MailType" ADD VALUE IF NOT EXISTS 'client_inactive';
