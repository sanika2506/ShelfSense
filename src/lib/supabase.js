import { createClient } from '@supabase/supabase-js';

export const supabase = __SUPABASE_URL__ && __SUPABASE_KEY__
  ? createClient(__SUPABASE_URL__, __SUPABASE_KEY__)
  : null;
