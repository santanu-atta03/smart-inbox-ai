# REST API Reference (`/api/v1`)

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /health` | No | Service uptime & MongoDB connection status |
| `POST /auth/register` | No | Register user & create default `UserPreference` |
| `POST /auth/login` | No | Authenticate and receive JWT Bearer token |
| `POST /auth/logout` | JWT | Acknowledge logout |
| `GET /auth/me` | JWT | Fetch authenticated user profile |
| `GET /users/profile` | JWT | Get profile and inbox/AI preferences |
| `PATCH /users/profile` | JWT | Update profile fields and preferences |
| `GET /ai/model-info` | JWT | Inspect loaded TF.js model metadata & metrics |
| `POST /ai/classify` | JWT | Classify category, priority, and spam score |
| `POST /ai/priority-spam` | JWT | Score priority and spam signals |
| `POST /ai/suggest-reply` | JWT | Generate `formal`, `friendly`, and `concise` reply drafts |
| `POST /ai/feedback` | JWT | Persist user corrections to `EmailFeedback` |
| `GET /gmail/auth-url` | JWT | Generate Google OAuth 2.0 consent URL |
| `GET /gmail/callback` | State JWT | Exchange OAuth code, encrypt tokens, redirect to client |
| `GET /gmail/accounts` | JWT | List connected Gmail accounts |
| `POST /gmail/sync` | JWT | Incremental or full Gmail message sync + AI scoring |
| `POST /gmail/send` | JWT | Send email only when `confirmed: true` |
| `DELETE /gmail/accounts/:accountId` | JWT | Disconnect account (supports `?purge=true`) |
| `GET /emails` | JWT | Search, filter, sort, and paginate inbox messages |
| `GET /emails/:emailId` | JWT | Fetch single email details |
| `PATCH /emails/:emailId` | JWT | Update read/star/archive/trash/spam/category/priority/labels |
| `POST /emails/bulk` | JWT | Apply bulk actions (`markRead`, `archive`, `spam`, `delete`, etc.) |
| `DELETE /emails/:emailId` | JWT | Permanently delete a single email |
| `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` | JWT | Manage custom categories alongside defaults |
| `GET /labels`, `POST /labels`, `PATCH /labels/:id`, `DELETE /labels/:id` | JWT | Manage user labels |
| `GET /analytics/overview` | JWT | Summary counts, category/priority distributions & top senders |
| `GET /analytics/trends` | JWT | Daily, weekly, or monthly email volume trends |