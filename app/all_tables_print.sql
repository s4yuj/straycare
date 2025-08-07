SET ECHO OFF
SET PAGESIZE 50000
SET LINESIZE 32767
SET LONG 100000
SPOOL all_tables_print.sql

SELECT
  'PROMPT ===== ' || table_name || ' ====='
  || CHR(10)
  || 'SELECT * FROM ' || table_name || ';'
FROM user_tables
ORDER BY table_name;

SPOOL OFF

