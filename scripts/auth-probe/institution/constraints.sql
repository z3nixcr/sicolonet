-- Candidate checks for the disposable transaction only.
ALTER TABLE "Membership"
  ADD CONSTRAINT "Membership_status_dates_check" CHECK (
    ("status" = 'ACTIVE' AND "suspendedAt" IS NULL AND "revokedAt" IS NULL)
    OR ("status" = 'SUSPENDED' AND "suspendedAt" IS NOT NULL AND "revokedAt" IS NULL)
    OR ("status" = 'REVOKED' AND "revokedAt" IS NOT NULL AND "suspendedAt" IS NULL)
  ),
  ADD CONSTRAINT "Membership_chronology_check" CHECK (
    "createdAt" <= "updatedAt"
    AND ("suspendedAt" IS NULL OR "suspendedAt" BETWEEN "createdAt" AND "updatedAt")
    AND ("revokedAt" IS NULL OR "revokedAt" BETWEEN "createdAt" AND "updatedAt")
  );
