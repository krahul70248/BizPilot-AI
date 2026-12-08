# Release 3.0.0

- Added scenario planning, reviewed multimodal invoice import, browser voice tools, computed smart alerts, and private profile workspaces.
- Server-side access checks and isolated storage replace the old shared demo dataset. Existing legacy data is not deleted or copied to other accounts.
- Uses Gemini 3.5 Flash-Lite via server-held credentials. No secret is distributed in source.
- Local development is dependency-free. Hosted access remains owner-private.
- Known constraints: no automatic notifications, no online payments, no billing, no guaranteed speech API availability.
