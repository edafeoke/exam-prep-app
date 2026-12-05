import { cookies } from 'next/headers';
import { proxyApi, sessionCookie } from '@/lib/api';

async function handle(
  request: Request,
  { params }: { params: Promise<{ segments?: string[] }> },
) {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) {
    return Response.json(
      { error: { message: 'Sign in required' } },
      { status: 401 },
    );
  }
  const { segments = [] } = await params;
  const [first, second] = segments;
  const uuid =
    first && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(first);
  const method = request.method;
  const listOrCreate =
    segments.length === 0 && (method === 'GET' || method === 'POST');
  const edit = segments.length === 1 && uuid && method === 'PUT';
  const review =
    segments.length === 2 && uuid && second === 'review' && method === 'POST';
  const publish =
    segments.length === 1 && first === 'publish' && method === 'POST';
  if (!listOrCreate && !edit && !review && !publish) {
    return Response.json(
      { error: { message: 'Question action not found' } },
      { status: 404 },
    );
  }
  const hasBody = method !== 'GET';
  if (
    hasBody &&
    request.headers.get('content-type')?.split(';')[0] !== 'application/json'
  ) {
    return Response.json(
      { error: { message: 'Expected a JSON request' } },
      { status: 415 },
    );
  }
  return proxyApi(['admin/questions', ...segments].join('/'), {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    },
    body: hasBody ? await request.text() : undefined,
  });
}

export { handle as GET, handle as POST, handle as PUT };
