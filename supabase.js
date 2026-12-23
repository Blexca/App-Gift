const SUPABASE_URL = 'https://jygpcaseojmtbcpgtsnb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_EevdLkdmMgI4azmgf_OqOw_7sc8i_2G';

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
console.log('Cliente creado:', db);