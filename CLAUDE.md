# CLAUDE.md — penunjuk untuk agent berbasis Claude

Sebelum mengerjakan apa pun di repo ini, baca dan turuti:

1. `AGENTS.md` — aturan keras (destruktif, rahasia, verifikasi).
2. `docs/AGENT_RULES.md` — **aturan kanonik semua agent**: wajib tahan update & patuh docs.
3. `docs/RULES.md` — apa yang boleh dan tidak boleh dilakukan.
4. `docs/PATCH_ARCHITECTURE.md` — layer mana yang tahan update.
5. `docs/UPDATE_RUNBOOK.md` — prosedur update & rollback.
6. `CHANGELOG_FIXES.md` — cari berdasarkan gejala, jangan baca seluruhnya.

Bahasa dokumentasi dan komunikasi: **Bahasa Indonesia**.

Ringkasan: perbaikan permanen tidak boleh hanya berupa edit file vendor di container.
Taruh di `incl_custom` + `ops/frappe-patches/`, verifikasi dengan preflight/post-update-verify,
lalu tulis changelog setelah terverifikasi.
