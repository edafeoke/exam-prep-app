import { PayForm } from '@/components/pay/pay-form';
import { publicApiBase } from './api-base';

export const dynamic = 'force-dynamic';

export default function PayPage() {
  return <PayForm apiBase={publicApiBase()} />;
}
