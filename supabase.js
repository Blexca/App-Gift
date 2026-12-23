// URL pública del proyecto: identifica el backend al que apunta esta app.
const SUPABASE_URL = 'https://jygpcaseojmtbcpgtsnb.supabase.co';
// La clave publishable/anon es visible en el navegador; RLS debe proteger cada tabla y bucket.
// Nunca sustituirla aquí por la clave secreta service_role.
const SUPABASE_KEY = 'sb_publishable_EevdLkdmMgI4azmgf_OqOw_7sc8i_2G';

// Se crea un único cliente compartido por los módulos clásicos app.js y supabase.js.
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

