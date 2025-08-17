-- Add first_commit_date and last_commit_date columns to contributors table
ALTER TABLE contributors 
ADD COLUMN first_commit_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN last_commit_date TIMESTAMP WITH TIME ZONE;

-- Create index for better query performance
CREATE INDEX idx_contributors_first_commit_date ON contributors(first_commit_date);
CREATE INDEX idx_contributors_last_commit_date ON contributors(last_commit_date);

-- Grant permissions to anon and authenticated roles
GRANT SELECT ON contributors TO anon;
GRANT ALL PRIVILEGES ON contributors TO authenticated;