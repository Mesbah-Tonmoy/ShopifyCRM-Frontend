import { toast } from '@/utils/toast';

/** Copy text and say so; `what` names it in the toast ("Client ID copied"). */
export async function copyText(value: string, what: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${what} copied`);
  } catch {
    toast.error('Copy failed — select the text manually');
  }
}
