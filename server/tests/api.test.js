import request from 'supertest';
import app from '../src/app.js';
import { normalizeEmailText, stripHtml } from '../src/ml/textPreprocessor.js';
import { evaluatePredictions } from '../src/ml/evaluateModel.js';

describe('Phase 10 Verification Suite', () => {
  test('GET /api/v1/health responds with service status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('smart-inbox-ai-api');
  });

  test('Protected route /api/v1/emails rejects missing token with 401', async () => {
    const res = await request(app).get('/api/v1/emails');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('Text preprocessor strips HTML and normalizes URLs/numbers', () => {
    expect(stripHtml('<p>Hello <b>World</b></p>')).toBe('Hello World');
    const norm = normalizeEmailText({
      subject: 'Invoice #1024',
      bodyText: 'Visit https://example.com/pay now',
    });
    expect(norm).toContain('num_token');
    expect(norm).toContain('url_token');
  });

  test('Evaluation helper calculates accuracy, precision, recall, and F1', () => {
    const labels = ['Work', 'Spam'];
    const metrics = evaluatePredictions([0, 1, 0, 1], [0, 1, 1, 1], labels);
    expect(metrics.totalSamples).toBe(4);
    expect(metrics.accuracy).toBe(0.75);
    expect(metrics.perClass).toHaveLength(2);
  });
});