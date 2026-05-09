const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://xebrcyqqlcwgxgmpdlme.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhlYnJjeXFxbGN3Z3hnbXBkbG1lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY4NDg1MjksImV4cCI6MjA5MjQyNDUyOX0.N-_h1IPfQJMYrmxX5s_NN4kdhUqlp_RTrsE8h0Ghc_Q';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function probeColumns() {
  const table = 'meal_schedule';
  const columns = ['id', 'date', 'meal_id', 'category', 'emoji', 'created_at'];
  
  for (const col of columns) {
    const { error } = await supabase.from(table).select(col).limit(1);
    if (error) {
      console.log(`Column ${col} does NOT exist in ${table}. Error: ${error.message}`);
    } else {
      console.log(`Column ${col} EXISTS in ${table}.`);
    }
  }
}

probeColumns();
