export const prerender = false;

import type { APIRoute } from 'astro';
import { buildTicker } from '../../lib/ticker';

const LONG_CACHE = 'public, s-maxage=1800, stale-while-revalidate=86400';
const SHORT_CACHE = 'public, s-maxage=120, stale-while-revalidate=600';

export const GET: APIRoute = async () => {
  try {
    const payload = await buildTicker();
    const hasItems =
      payload.stocks.length > 0 || payload.prediction.length > 0 || payload.sports.length > 0;

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': hasItems ? LONG_CACHE : SHORT_CACHE,
        'CDN-Cache-Control': hasItems ? LONG_CACHE : SHORT_CACHE,
        'Vercel-CDN-Cache-Control': hasItems ? LONG_CACHE : SHORT_CACHE,
      },
    });
  } catch {
    return new Response(
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        stocks: [],
        prediction: [],
        sports: [],
        sources: {},
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': SHORT_CACHE,
          'CDN-Cache-Control': SHORT_CACHE,
          'Vercel-CDN-Cache-Control': SHORT_CACHE,
        },
      },
    );
  }
};
