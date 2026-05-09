const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://xebrcyqqlcwgxgmpdlme.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhlYnJjeXFxbGN3Z3hnbXBkbG1lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY4NDg1MjksImV4cCI6MjA5MjQyNDUyOX0.N-_h1IPfQJMYrmxX5s_NN4kdhUqlp_RTrsE8h0Ghc_Q';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function dumpSchema() {
  // We can't use information_schema with anon key usually.
  // We'll try to get one row from each table and dump keys.
  const tables = ['meals', 'meal_schedule', 'plan_meals', 'meal_logs', 'users_profile'];
  
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('*').limit(1);
    if (error) {
      console.log(`Table ${table} error:`, error.message);
    } else if (data && data.length > 0) {
      console.log(`Table ${table} columns:`, Object.keys(data[0]));
    } else {
      console.log(`Table ${table} is empty.`);
    }
  }
}

dumpSchema();
