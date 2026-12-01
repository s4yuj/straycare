# StrayCare

When several volunteers look after the same stray cat, the person who sees it today may have no idea who fed it yesterday. StrayCare gives volunteers a shared history of feedings and vaccinations for each animal in their community.

We built the app around an Oracle database. A feeding is a record of a volunteer’s visit, and a separate table links that visit to the animals fed. That lets the database represent one feeding involving several animals while keeping each animal’s history easy to look up.

Submitted for UBC’s CPSC 304 (Introduction to Relational Databases). [Database schema](app/init_db.sql) · [Project submission](milestone3_submission.pdf)
