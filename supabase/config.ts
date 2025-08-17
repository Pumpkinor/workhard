import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://xehacyhijfwqdpkiubdl.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhlaGFjeWhpamZ3cWRwa2l1YmRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUyMjMwNzQsImV4cCI6MjA3MDc5OTA3NH0.WVjZnRtGc8zwJEfTtmXnHVksa2qqqJZl2iXo4o2pJ68';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhlaGFjeWhpamZ3cWRwa2l1YmRsIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NTIyMzA3NCwiZXhwIjoyMDcwNzk5MDc0fQ.vSx8-NG9QC9_vqfnb4b0_IaX8FdgZGoPp8LDo2M-et0';

// 前端客户端（使用anon key）
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// 后端客户端（使用service role key）
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

export { supabaseUrl, supabaseAnonKey, supabaseServiceKey };