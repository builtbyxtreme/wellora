const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://xebrcyqqlcwgxgmpdlme.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhlYnJjeXFxbGN3Z3hnbXBkbG1lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY4NDg1MjksImV4cCI6MjA5MjQyNDUyOX0.N-_h1IPfQJMYrmxX5s_NN4kdhUqlp_RTrsE8h0Ghc_Q';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function checkTable(tableName) {
  const { data, error } = await supabase
    .from(tableName)
    .select('*')
    .limit(1);

  if (error) {
    console.error(`Error checking ${tableName}:`, error);
    return;
  }

  if (data && data.length > 0) {
    console.log(`Columns in ${tableName}:`, Object.keys(data[0]));
  } else {
    console.log(`Table ${tableName} is empty or has no data to infer columns.`);
  }
}

const tableName = process.argv[2];
if (tableName) {
  checkTable(tableName);
} else {
  console.log('Please provide a table name.');
}
