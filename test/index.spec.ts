import { env, createExecutionContext, waitOnExecutionContext, SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker from '../src/index';

// For now, you'll need to do something like this to get a correctly-typed
// `Request` to pass to `worker.fetch()`.
const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe('Chess Discord Bot Worker', () => {
	describe('Health Check Endpoint', () => {
		it('responds with health status on GET / (unit style)', async () => {
			const request = new IncomingRequest('http://example.com/');
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const body = await response.json() as { status: string; platform: string };
			expect(body.status).toBe('ok');
			expect(body.platform).toBe('discord');
		});

		it('responds with health status on GET /health (unit style)', async () => {
			const request = new IncomingRequest('http://example.com/health');
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(200);
			const body = await response.json() as { status: string; platform: string; timestamp: string };
			expect(body.status).toBe('ok');
			expect(body.platform).toBe('discord');
			expect(body.timestamp).toBeDefined();
		});

		it('responds with health status (integration style)', async () => {
			const response = await SELF.fetch('https://example.com/health');
			expect(response.status).toBe(200);
			const body = await response.json() as { status: string };
			expect(body.status).toBe('ok');
		});
	});

	describe('404 Handling', () => {
		it('returns 404 for unknown GET routes', async () => {
			const request = new IncomingRequest('http://example.com/unknown-route');
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(404);
			expect(await response.text()).toBe('Not found');
		});
	});

	describe('Discord Interaction Endpoint', () => {
		it('returns 401 for invalid POST request signature', async () => {
			const request = new IncomingRequest('http://example.com/', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-Signature-Ed25519': 'invalid',
					'X-Signature-Timestamp': '123456789',
				},
				body: JSON.stringify({ type: 1 }),
			});
			const ctx = createExecutionContext();
			const response = await worker.fetch(request, env, ctx);
			await waitOnExecutionContext(ctx);

			expect(response.status).toBe(401);
			expect(await response.text()).toBe('Invalid request signature');
		});
	});
});
