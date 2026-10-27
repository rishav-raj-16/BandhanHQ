# Guest module external setup

No AWS infrastructure, purchases, billing changes, Vercel settings or Resend webhook resources were provisioned during implementation. Configure secrets privately in local environment files / Vercel environment settings, never in chat or Git. Guest invitations and RSVP work without card storage or callbacks; email delivery telemetry remains unconfirmed until callbacks operate.

## Resend

1. Retain existing `RESEND_API_KEY`, verified `RESEND_FROM_EMAIL=BandhanHQ <invitations@bandhanhq.online>` and canonical `AUTH_ORIGIN`. Verify the domain's Sending status in Resend before enabling live guest email. The last read-only account check on 2026-10-27 showed the domain verified, sending enabled, DKIM/SPF verified; this is not a fresh inbox-delivery claim.
2. Guest invitation sending has no application test-mode or recipient allowlist. An ACTIVE organizer explicitly issues/sends an invitation to any valid email address using the configured Resend sender. GUEST_EMAIL_MODE and GUEST_TEST_RECIPIENTS are no longer read and may be removed from private environment settings when convenient; no settings change is needed to override old values. Automated tests mock provider requests and never send live email.
3. After an explicitly authorized deployment, create a Resend webhook for `https://<canonical-host>/api/v1/webhooks/resend`. Subscribe to email.sent, email.delivered, email.delivery_delayed, email.bounced, email.complained, email.failed, email.opened. Save its `whsec_...` signing secret as `RESEND_WEBHOOK_SECRET` privately. The endpoint rejects unsigned/stale/changed payloads. Request body must remain raw at verification.
4. Controlled verification: explicitly authorize a mailbox, create one QA invitation, send once, inspect ACCEPTED versus delivery status. Confirm receipt manually (including Spam). Replay a signed callback to verify idempotency. Do not resend an UNKNOWN send simply because the browser timed out. Check the provider record's `bandhan_guest_send` tag and replay its callback to reconcile; if recovery is impossible, explicitly reissue after reviewing the warning that old access ends.
5. Local callbacks need a reachable HTTPS test endpoint/tunnel with the same strict signature verification; a local mocked signature test does not prove hosted delivery. A copied invitation link works independently of email.

Official references: [Resend webhook verification](https://resend.com/docs/webhooks/verify-webhooks-requests), [idempotency window](https://resend.com/docs/dashboard/emails/idempotency-keys).

## Private AWS S3 (requires owner approval before resource creation)

1. Choose an AWS region near deployment/users (e.g. ap-south-1), create a dedicated S3 bucket with a globally unique name. Keep **all four Block Public Access settings ON**, Object Ownership **Bucket owner enforced** (ACLs disabled), default encryption **SSE-S3**, and enable **Versioning**. Do not enable static website hosting or public bucket policies. No CDN or Lambda is necessary for cards.
2. Add a bucket policy denying insecure transport for this bucket and its objects (`Effect:Deny`, `Principal:*`, `Action:s3:*`, `Resource:[arn:aws:s3:::BUCKET,arn:aws:s3:::BUCKET/*]`, `Condition:{Bool:{aws:SecureTransport:false}}`). Do not add public Allow statements.
3. Create a narrowly scoped server identity or use approved Vercel/AWS workload federation. The following IAM policy is the required application data access; substitute the exact bucket name. Avoid root/admin credentials and never expose keys through `NEXT_PUBLIC_` variables:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:PutObject", "s3:GetObject", "s3:GetObjectVersion"],
    "Resource": "arn:aws:s3:::BUCKET/weddings/*/cards/*"
  }]
}
```

`HeadObject` uses object read authorization. Browser POST is delegated through a signed exact-key policy, not general browser credentials. Listing/deleting buckets, ACL changes, public access changes and object deletion are not application permissions. Access to this identity can read wedding cards across this application's bucket; protect it as a server secret.

4. Configure bucket CORS with **exact** active app origins. Include localhost only for deliberate development testing, never wildcard origins with credentials. No AWS credential is sent by the browser.

```json
[
  {
    "AllowedOrigins": ["https://bandhanhq.online", "http://localhost:3001"],
    "AllowedMethods": ["POST"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 300
  }
]
```

5. Set server-only `S3_CARD_BUCKET`, `AWS_REGION`, and the chosen AWS SDK credential-provider settings. For an access-key identity this is `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_SESSION_TOKEN` when temporary credentials are used. Set privately in Vercel and local ignored environment files; redeploy only with owner authorization. Keep credentials limited to this bucket prefix.
6. Run a real controlled upload: correct JPG/PNG/PDF ≤10 MiB; confirm public object URL denied; authorized signed attachment works; guest/no-account upload cannot obtain a grant; invalid oversized/mismatched content fails; replace only after completion; old card remains on failure; remove makes new download grants unavailable. Confirm the signed read is bound to an S3 VersionId and expires after 60 seconds. Real cloud behavior, IAM, CORS and billing remain unverified until this setup/test succeeds.
7. Versioning stores multiple versions and unfinished/failed/replaced objects remain. Inspect storage periodically. Configure abort-incomplete-multipart lifecycle if needed, but do not set blanket expiration of current card objects. Any permanent orphan/history cleanup requires a reviewed retention plan and appropriate deletion authorization.

Costs: S3 storage, requests, version retention and internet transfer are usage-based. Small test cards should have low usage, but no free-tier eligibility or zero bill is guaranteed. Set a personal AWS budget alert if desired; do not purchase a subscription for this integration. See [AWS S3 pricing](https://aws.amazon.com/s3/pricing/).

## Database indexes

Use the repository's existing Node/tsx environment:

```powershell
node --conditions=react-server --import tsx scripts/manage-guest-indexes.ts
node --conditions=react-server --import tsx scripts/manage-guest-indexes.ts --apply
node --conditions=react-server --import tsx scripts/manage-guest-indexes.ts --test --apply
```

The first command only displays the plan. Apply is additive and verifies each named index; it never drops a collection/index or repairs duplicate data automatically. Development and test indexes were applied/verified during implementation. Run tests only against the isolated test database. Preserve the existing hosted database exception; do not silently repoint databases for this module.
