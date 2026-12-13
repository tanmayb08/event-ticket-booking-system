import request from 'supertest';
import { app } from '../src/app';

describe('GET /api/health', () => {
  it('returns a healthy status', async () => {
    await request(app)
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });
});
