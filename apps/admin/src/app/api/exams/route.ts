import { proxyApi } from '@/lib/api';

export function GET() {
  return proxyApi('exams');
}
