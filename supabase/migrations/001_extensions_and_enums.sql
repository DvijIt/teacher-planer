CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

CREATE TYPE subscription_plan AS ENUM ('monthly', 'yearly');
CREATE TYPE subscription_status AS ENUM ('active', 'expired', 'canceled');
CREATE TYPE subscription_payment_status AS ENUM ('pending', 'completed', 'failed');

CREATE TYPE lesson_recurrence AS ENUM ('none', 'daily', 'weekly', 'biweekly', 'monthly');

CREATE TYPE homework_status AS ENUM ('not_done', 'in_progress', 'done', 'needs_review');
