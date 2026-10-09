#!/bin/bash
# Runs once, when the MySQL container initialises an empty data directory.
# Creates the disposable database used by the API integration tests and grants the
# application user access to it. The main database is created by MYSQL_DATABASE.
set -euo pipefail

TEST_DB="${MYSQL_TEST_DATABASE:-ember_olive_test}"

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<-EOSQL
  CREATE DATABASE IF NOT EXISTS \`${TEST_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
  GRANT ALL PRIVILEGES ON \`${TEST_DB}\`.* TO '${MYSQL_USER}'@'%';
  FLUSH PRIVILEGES;
EOSQL

echo "Created test database ${TEST_DB} for ${MYSQL_USER}"
