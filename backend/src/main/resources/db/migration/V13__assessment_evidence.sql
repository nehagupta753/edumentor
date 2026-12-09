ALTER TABLE quiz_results
  ADD COLUMN attempt_id BIGINT NULL,
  ADD COLUMN answer_evidence JSON NULL,
  ADD COLUMN duration_seconds BIGINT NULL,
  ADD CONSTRAINT uq_quiz_result_attempt UNIQUE (attempt_id),
  ADD CONSTRAINT fk_quiz_result_attempt FOREIGN KEY (attempt_id)
    REFERENCES quiz_attempts(id) ON DELETE SET NULL;
