# Smart Inbox AI — System Architecture

## Overview
- **Frontend (`client/`):** React, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React.
- **Backend (`server/`):** Node.js, Express.js, Zod validation, JWT auth, AES-256-GCM token encryption, `@tensorflow/tfjs` inference, and `googleapis` Gmail sync/send.
- **Database (`MongoDB Atlas`):** Mongoose models for `User`, `ConnectedEmailAccount`, `Email`, `Category`, `Label`, `EmailFeedback`, `ClassificationResult`, `EmailAnalytics`, and `UserPreference`.

## Security & Privacy Boundaries
- OAuth `access_token` and `refresh_token` are encrypted at rest with AES-256-GCM and excluded from default queries (`select: false`).
- Outbound email sending requires explicit `confirmed: true` from the user.
- User classification feedback is stored in `EmailFeedback` for offline/scheduled retraining rather than mutating live weights silently per click.