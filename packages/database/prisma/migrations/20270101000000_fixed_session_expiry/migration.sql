-- Cap sessions renewed under the previous sliding expiration policy.
UPDATE "session"
SET "expiresAt" = "createdAt" + INTERVAL '7 days'
WHERE "expiresAt" > "createdAt" + INTERVAL '7 days';
