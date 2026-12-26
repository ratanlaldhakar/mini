const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://ocvqrhcmvsjqiehpklcb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9jdnFyaGNtdnNqcWllaHBrbGNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA1NDQxOTAsImV4cCI6MjA5NjEyMDE5MH0.hhAfVc8q8s1ckwJBOT-HDf-1KamIaAgHbAEBgFIpURw'
);

async function addColumns() {
  // Test if columns already exist by trying a select
  const { data, error } = await supabase
    .from('memories')
    .select('cover_mode, cover_position')
    .limit(1);

  if (!error) {
    console.log('✅ Columns cover_mode and cover_position already exist!');
    console.log('Sample data:', data);
    return;
  }

  console.log('❌ Columns do not exist yet. Error:', error.message);
  console.log('Error code:', error.code);
  console.log('');
  console.log('Please run this SQL in your Supabase SQL Editor (Dashboard > SQL Editor):');
  console.log('');
  console.log(`
ALTER TABLE memories ADD COLUMN IF NOT EXISTS cover_mode TEXT DEFAULT 'smart_crop';
ALTER TABLE memories ADD COLUMN IF NOT EXISTS cover_position JSONB DEFAULT '{"x": 50, "y": 50}';
  `);
}

addColumns();
