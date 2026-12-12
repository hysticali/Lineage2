const { randomUUID } = require("node:crypto");
const { InputError } = require("../services/edit-tree");
const { publicArchive } = require("../services/privacy");
const { editRecord } = require("../services/person-records");
const sharp = require("sharp");
const check = (ok, message = "Access denied", status = 403) => {
  if (!ok) throw new InputError(message, status);
};
async function image(value) {
  if (!value) return {};
  try {
    const bytes = Buffer.from(value, "base64");
    const img = sharp(bytes, { limitInputPixels: 50000000 }).rotate();
    if (
      bytes.length > 10485760 ||
      !["jpeg", "webp", "png"].includes((await img.metadata()).format)
    )
      throw Error();
    const resize = (size) =>
      img
        .clone()
        .resize(size, size, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
    return { photo: await resize(1800), preview: await resize(300) };
  } catch {
    throw new InputError(
      "Use a JPEG, PNG or WebP up to 10 MB and 50 megapixels",
    );
  }
}

module.exports = function garden(app, pool, mutate) {
  const base = "/api/trees/:treeId/garden";
  // Serialize contributions against restores, permission changes and merges.
  function scoped(fn) {
    return async (req, res) => {
      const tree = req.params.treeId,
        user = req.actor.id,
        client = await pool.connect();
      try {
        await client.query("BEGIN");
        const rows = async (sql, ...values) =>
          (await client.query(sql, values)).rows;
        await rows(
          "SELECT id FROM trees WHERE id=$1 FOR " +
            (req.method === "GET" ? "SHARE" : "UPDATE"),
          tree,
        );
        const role = user
          ? (
              await rows(
                "SELECT role FROM tree_memberships WHERE tree_id=$1 AND user_id=$2 FOR SHARE",
                tree,
                user,
              )
            )[0]?.role
          : "OWNER";
        check(["CONTRIBUTOR", "OWNER", "EDITOR"].includes(role));
        const visible =
          role === "CONTRIBUTOR"
            ? Object.values(
                (await publicArchive(pool, tree, null, user, client)).family,
              )
                .map((p) => p.uuid)
                .filter(Boolean)
            : null;
        const result = await fn({
          tree,
          user,
          role,
          owner: role === "OWNER",
          rows,
          visible,
          req,
        });
        await client.query("COMMIT");
        if (Buffer.isBuffer(result)) res.type("image/jpeg").send(result);
        else res.json(result);
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    };
  }
  app.get(
    base,
    scoped(async ({ tree, user, owner, rows, visible }) => {
      const memories = await rows(
        `SELECT m.id,m.person_id,m.author,m.story,m.happened,m.place,m.planted,m.status,m.portrait,m.promoted,m.photo IS NOT NULL AS photo
 FROM garden_memories m JOIN entities e ON e.id=m.person_id WHERE e.tree_id=$1 AND ($2::uuid[] IS NULL OR m.person_id=ANY($2))
 AND (m.status='approved' OR ($3 AND m.status='pending')) ORDER BY m.planted DESC`,
        tree,
        visible,
        owner,
      );
      const members = owner
        ? await rows(
            `SELECT u.id,u.username,array_remove(array_agg(g.person_id),NULL) AS grants FROM tree_memberships m JOIN app_users u ON u.id=m.user_id LEFT JOIN garden_grants g USING(tree_id,user_id) WHERE m.tree_id=$1 AND m.role='CONTRIBUTOR' GROUP BY u.id`,
            tree,
          )
        : [];
      const visited = (
        await rows(
          "SELECT person_id FROM garden_visits WHERE tree_id=$1 AND user_id=$2 AND ($3::uuid[] IS NULL OR person_id=ANY($3))",
          tree,
          user,
          visible,
        )
      ).map((r) => r.person_id);
      return { memories, members, visited };
    }),
  );
  app.get(
    base + "/photo/:id",
    scoped(async ({ req, rows, tree, visible, owner }) => {
      const result = await rows(
        `SELECT CASE WHEN $5 THEN m.preview ELSE m.photo END AS photo FROM garden_memories m JOIN entities e ON e.id=m.person_id
 WHERE e.tree_id=$1 AND m.id::text=$2 AND ($3::uuid[] IS NULL OR m.person_id=ANY($3)) AND (m.status='approved' OR ($4 AND m.status='pending'))`,
        tree,
        req.params.id,
        visible,
        owner,
        req.query.small === "1",
      );
      check(result[0]?.photo, "Photo unavailable", 404);
      return result[0].photo;
    }),
  );
  app.post(
    base,
    scoped(async ({ req, rows, tree, user, owner, visible }) => {
      const {
        person,
        action,
        story,
        happened = "",
        place = "",
        photo,
        portrait,
        memory,
        member,
      } = req.body || {};
      if (["approve", "decline", "withdraw"].includes(action)) {
        check(owner);
        const status = {
          approve: "approved",
          decline: "declined",
          withdraw: "withdrawn",
        }[action];
        const changed = await rows(
          `UPDATE garden_memories m SET status=$3 FROM entities e WHERE m.person_id=e.id AND e.tree_id=$1 AND m.id::text=$2 AND m.status=$4 RETURNING m.id`,
          tree,
          memory,
          status,
          action === "withdraw" ? "approved" : "pending",
        );
        check(changed.length, "Memory changed. Refresh and try again.", 409);
        return { status };
      }
      const [p] = await rows(
        "SELECT p.id,p.living_status FROM persons p JOIN entities e ON e.id=p.id WHERE e.tree_id=$1 AND p.id::text=$2",
        tree,
        person,
      );
      check(p && (!visible || visible.includes(p.id)));
      if (action === "visit") {
        if (user)
          await rows(
            "INSERT INTO garden_visits VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            tree,
            user,
            p.id,
          );
      } else if (action === "grant" || action === "revoke") {
        check(owner);
        if (action === "grant") {
          check(
            p.living_status === "LIVING" &&
              (
                await rows(
                  "SELECT 1 FROM tree_memberships WHERE tree_id=$1 AND user_id::text=$2 AND role='CONTRIBUTOR'",
                  tree,
                  member,
                )
              ).length,
          );
          await rows(
            "INSERT INTO garden_grants VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            tree,
            member,
            p.id,
          );
        } else
          await rows(
            "DELETE FROM garden_grants WHERE tree_id=$1 AND user_id::text=$2 AND person_id=$3",
            tree,
            member,
            p.id,
          );
      } else {
        check(
          action === "plant" &&
            typeof story === "string" &&
            story.trim() &&
            story.length <= 5000 &&
            [place, happened].every(
              (v) => typeof v === "string" && v.length <= 200,
            ),
          "Enter a story or photo caption",
          400,
        );
        const img = await image(photo);
        await rows(
          "INSERT INTO garden_memories(id,person_id,author,story,happened,place,photo,preview,portrait,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
          randomUUID(),
          p.id,
          req.actor.username,
          story.trim(),
          happened,
          place,
          img.photo,
          img.preview,
          !!img.photo && portrait === true,
          owner ? "approved" : "pending",
        );
      }
      return { ok: true };
    }),
  );
  app.post(base + "/promote", async (req, res) => {
    check(req.treeRole === "OWNER");
    res.json(await mutate(req, req.params.treeId, req.body, "plant-record"));
  });
};
module.exports.promote = async (client, tree, memory) => {
  const [m] = (
    await client.query(
      `UPDATE garden_memories m SET promoted=true FROM entities e WHERE m.person_id=e.id AND e.tree_id=$1 AND m.id::text=$2 AND m.status='approved' AND NOT m.promoted RETURNING m.*`,
      [tree, memory],
    )
  ).rows;
  check(m, "Memory unavailable or already added", 409);
  const personId = m.person_id;
  const text_value = [m.story, m.happened, m.place, "Memory by " + m.author]
    .filter(Boolean)
    .join("\n");
  await editRecord(client, tree, {
    personId,
    kind: "note",
    fields: { owner_id: personId, text_value },
  });
  if (m.photo)
    await editRecord(client, tree, {
      personId,
      kind: "media",
      fields: {
        target_entity_id: personId,
        title: m.story.slice(0, 500),
        filename: m.id + ".jpg",
        mime_type: "image/jpeg",
        data_base64: m.photo.toString("base64"),
      },
    });
  return personId;
};
