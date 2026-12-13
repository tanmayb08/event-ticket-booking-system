// Loaded via jest `setupFiles` so every test sees the same, predictable config.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'c2nIdznJzwbY33NPLWalZ0K0MYzhjQJD';
process.env.JWT_EXPIRES_IN = '1h';
process.env.DATABASE_URL = 'postgresql://ticket_booking:ticket_booking@localhost:5432/ticket_booking_test?schema=public';
