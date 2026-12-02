CREATE TABLE universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug varchar(80) NOT NULL UNIQUE,
  name varchar(180) NOT NULL,
  acronym varchar(32) NOT NULL,
  region varchar(80) NOT NULL,
  campus varchar(120) NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
INSERT INTO universities (id, slug, name, acronym, region, campus, sort_order) VALUES
('10000000-0000-4000-8000-000000000001','mocu-moshi','Moshi Cooperative University','MoCU','Kilimanjaro','Moshi',1),
('10000000-0000-4000-8000-000000000002','mwecau-moshi','Mwenge Catholic University','MWECAU','Kilimanjaro','Moshi',2),
('10000000-0000-4000-8000-000000000003','nm-aist-arusha','Nelson Mandela African Institution of Science and Technology','NM-AIST','Arusha','Arusha',3),
('10000000-0000-4000-8000-000000000004','ardhi-dar','Ardhi University','ARU','Dar es Salaam','Dar es Salaam',4),
('10000000-0000-4000-8000-000000000005','iaa-dar','Institute of Accountancy Arusha — Dar es Salaam Campus','IAA','Dar es Salaam','Dar es Salaam Campus',5),
('10000000-0000-4000-8000-000000000006','udsm-dar','University of Dar es Salaam','UDSM','Dar es Salaam','Dar es Salaam',6),
('10000000-0000-4000-8000-000000000007','udom-dodoma','University of Dodoma','UDOM','Dodoma','Dodoma',7),
('10000000-0000-4000-8000-000000000008','sua-morogoro','Sokoine University of Agriculture','SUA','Morogoro','Morogoro',8),
('10000000-0000-4000-8000-000000000009','saut-mwanza','St. Augustine University of Tanzania','SAUT','Mwanza','Mwanza',9),
('10000000-0000-4000-8000-000000000010','must-mbeya','Mbeya University of Science and Technology','MUST','Mbeya','Mbeya',10),
('10000000-0000-4000-8000-000000000011','uoi-iringa','University of Iringa','UoI','Iringa','Iringa',11),
('10000000-0000-4000-8000-000000000012','suza-zanzibar','State University of Zanzibar','SUZA','Zanzibar','Zanzibar',12)
ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN university_id uuid REFERENCES universities(id) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN university_id uuid REFERENCES universities(id) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX users_university_idx ON users(university_id);
--> statement-breakpoint
CREATE INDEX listings_university_status_idx ON listings(university_id, status);
