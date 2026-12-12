import sqlite3

from pathlib import Path

database_path = Path("data/system_health.db")

connection = sqlite3.connect(database_path)

connection.row_factory = sqlite3.Row

cursor = connection.cursor()

cursor.execute("""
    SELECT *
    FROM network_connectivity_history
    ORDER BY timestamp DESC;
""")

records = cursor.fetchall()

for record in records:

    print(dict(record))

connection.close()
