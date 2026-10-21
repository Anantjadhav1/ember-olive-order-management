import { execSync } from 'node:child_process';

/**
 * Resets the disposable test database (schema + demo seed) before every run, so each run
 * starts from the same known state. NODE_ENV=test makes the reset target DB_TEST_NAME.
 */
export default function globalSetup() {
  execSync('npm run db:reset -w @ember-olive/api', {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'test' },
  });
}
