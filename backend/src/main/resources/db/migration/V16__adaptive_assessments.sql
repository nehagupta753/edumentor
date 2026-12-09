ALTER TABLE questions
  ADD COLUMN difficulty TINYINT NULL,
  ADD COLUMN topic VARCHAR(120) NULL;
ALTER TABLE quiz_attempts
  ADD COLUMN adaptive_state JSON NULL;
