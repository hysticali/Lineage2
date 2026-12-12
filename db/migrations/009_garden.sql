ALTER TABLE tree_memberships DROP CONSTRAINT tree_memberships_role_check,
 ADD CHECK (role IN ('OWNER','EDITOR','CONTRIBUTOR','VIEWER'));
ALTER TABLE tree_invitations DROP CONSTRAINT tree_invitations_role_check,
 ADD CHECK (role IN ('EDITOR','CONTRIBUTOR','VIEWER'));

CREATE TABLE garden_grants (
 tree_id uuid NOT NULL, user_id uuid NOT NULL,
 person_id uuid REFERENCES persons(id) ON DELETE CASCADE,
 FOREIGN KEY (tree_id,user_id) REFERENCES tree_memberships(tree_id,user_id) ON DELETE CASCADE,
 PRIMARY KEY(tree_id,user_id,person_id)
);
CREATE TABLE garden_visits (
 tree_id uuid NOT NULL, user_id uuid NOT NULL,
 person_id uuid REFERENCES persons(id) ON DELETE CASCADE,
 FOREIGN KEY (tree_id,user_id) REFERENCES tree_memberships(tree_id,user_id) ON DELETE CASCADE,
 PRIMARY KEY(tree_id,user_id,person_id)
);
CREATE TABLE garden_memories (
 id uuid PRIMARY KEY, person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
 author text NOT NULL, story text NOT NULL, happened text, place text,
 photo bytea, preview bytea, portrait boolean NOT NULL DEFAULT false,
 status text NOT NULL CHECK(status IN ('pending','approved','declined','withdrawn')),
 planted timestamptz NOT NULL DEFAULT now(), promoted boolean NOT NULL DEFAULT false
);
CREATE INDEX garden_by_person ON garden_memories(person_id);
