import type { NextApiRequest, NextApiResponse } from 'next';
import { createServerClient } from '@supabase/ssr';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {} as any);
    const { data, error } = await supabase.from('supplier_invoices').select('*').in('status', ['OPEN','PARTIALLY_PAID']).order('due_date', { ascending: true }).limit(200);
    if (error) throw error;
    res.status(200).json({ data });
  } catch (err) {
    res.status(500).json({ error: (err as any).message });
  }
}
