import { notices } from '../../scripts/notices.mjs';

export function GET() {
  return new Response(notices(process.cwd()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
