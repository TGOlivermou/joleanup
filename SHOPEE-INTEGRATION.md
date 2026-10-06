# JoleanUP Shopee backend — phase 1

Implemented: authenticated server status, same-origin authorization POST, 10-minute single-use hashed OAuth state bound to authenticated user, Sandbox authorization redirect, server token exchange with HMAC-SHA256, AES-256-GCM token encryption with owner/environment/shop authenticated context, normalized D1 connections, no token responses or application logs.

Callback: https://joleanup.tgolivermou.chatgpt.site/api/integrations/shopee/callback
Redirect domain: joleanup.tgolivermou.chatgpt.site

Runtime secrets: SHOPEE_PARTNER_KEY (Test Partner Key), SHOPEE_TOKEN_ENCRYPTION_KEY (64 hex characters; retain securely for decryption). Partner ID defaults to 1246904. No secret belongs in source, browser local storage, or chat. Changing the encryption key requires a token migration or reauthorization.

Status: cryptography tested locally; build verification recorded in deployment workflow. Shopee authorization/token exchange has NOT been verified: partner key absent. Official API reference could not be fetched (403); validate current authorization URL and API host in the registered app console before first connection. Implemented endpoints follow Shopee v2 public token protocol and seller authorization flow.

Private Site authentication remains enforced. Callback must return to the same logged-in browser. Validate that the platform gate preserves callback query parameters. No public webhook endpoint is enabled. Never make the entire ERP public to bypass this restriction.

Go-Live prerequisites: compatible public callback/webhook ingress where required, stable outbound IP for Shopee whitelist, credential setup, Sandbox end-to-end validation. Workers hosting does not provide this project a dedicated egress IP. A separate backend or private HTTP service with fixed egress may be needed.

Not implemented in this phase: refresh scheduler, shop/order/product sync, webhook processing, labels, fiscal integration, production authorization. Migration files are immutable after deployment. No claims of Shopee approval, penetration testing, or project-level cloud certification are made.
