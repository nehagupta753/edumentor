ALTER TABLE quiz_results
  ADD COLUMN attempt_id BIGINT NULL;

ALTER TABLE quiz_results
  ADD COLUMN answer_evidence JSON NULL;

ALTER TABLE quiz_results
  ADD COLUMN duration_seconds BIGINT NULL;

ALTER TABLE quiz_results
  ADD CONSTRAINT uq_quiz_result_attempt UNIQUE (attempt_id);

ALTER TABLE quiz_results
  ADD CONSTRAINT fk_quiz_result_attempt
  FOREIGN KEY (attempt_id)
  REFERENCES quiz_attempts(id) ON DELETE SET NULL;
