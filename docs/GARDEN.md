# Garden of Generations

## Exploring Atlas

[Desktop Atlas](atlas-desktop.jpg) · [Phone Atlas](atlas-mobile.jpg)

Choose a name on the wheel, then select **Enter the Garden** to start at that relative. The **Atlas** button in the Garden returns to the wheel with the current flower at its center. **Flower chart** changes the chart within Atlas. You can still use the same search, editing and GEDCOM tools.

Use **Pause motion** in the Atlas header to turn off animated effects in both views. The browser remembers your choice and also respects your device’s reduced motion setting.

In a database workspace, Atlas can show approved Garden portraits in the wheel and person details for people whose memories you have permission to see. Initials appear when a portrait is unavailable.

## Inside the Garden

[Desktop preview](garden-desktop.jpg) · [Phone preview](garden-mobile.jpg)

Enter from Atlas or the flower chart. Drag and pinch to move, or use the zoom and center controls. Each flower is a button. The central flower opens a journal. The outer flowers lead to immediate relatives. Use **More** to cycle large families. **Discover** includes name search and a daily selection. The field journal lists visits and the recent path. Three visits add pollen and six add petals. Reduced motion turns off decorative animation.

The year view uses unqualified Gregorian years. A recorded birth and death bound an interval. An explicit living status can provide the current endpoint. Isolated milestones are shown in their recorded year. Seasonal color is decorative. The butterfly prefers unvisited paths and looks for memories from the same place, stories, shared birthplaces and overlapping years. A shared year does not establish that two people met.

## Sharing

Use **Tree tools → Sharing** to invite a contributor by username. Contributors have viewer-level genealogy access plus submissions and approved memories for the people they can see. Public links and ordinary viewers have no memory access. For a living person, the owner can grant a named contributor access to their basic profile and approved memories in **Greenhouse**. This includes unrestricted dates, birthplace and visible relationships. Record restrictions continue to apply. Revoke access there. Merging identities clears grants on both identities. Restoring the tree clears all individual grants and private visit history.

Select a flower, open its journal and choose **Plant a memory**. Add a story or caption, optional date and place, and optionally one JPEG, PNG or WebP. Mark portraits explicitly. The server rotates, scales and re-encodes images as JPEG without original metadata. Keep original photographs separately. Submissions from editors and contributors await owner review. Owners publish directly. Review stories for private information about others before approving them.

**Add to family records** makes a separate attributed note and attachment. This is the only step that puts a garden story into genealogy exchange. Withdrawal hides the garden copy. Record copies, earlier downloads and backups remain. Private export still requires the explicit private records option. A full database backup includes access settings and visits. Native tree backups include all memory states and processed photos, so treat them as sensitive. Editors with full backup permission can read that data. Restoring a snapshot that contains or replaces memories requires the owner.

## Installation

Use Node 22 and PostgreSQL. Back up the database, install dependencies with `npm ci`, apply `npm run db:migrate` and launch with `npm start`. Local database mode acts as owner. Static hosting provides exploration with browser visit history. Shared submissions require the server. Private account visits live in PostgreSQL. Full database restoration recovers memberships and grants. To roll back the application and data together, use the prior revision and its matching pre-upgrade database backup.
