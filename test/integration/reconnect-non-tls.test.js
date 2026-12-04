/*****
 License
 --------------
 Copyright © 2020-2026 Mojaloop Foundation
 The Mojaloop files are made available by the Mojaloop Foundation under the Apache License, Version 2.0 (the "License") and you may not use these files except in compliance with the License. You may obtain a copy of the License at

 http://www.apache.org/licenses/LICENSE-2.0

 Unless required by applicable law or agreed to in writing, the Mojaloop files are distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

 Contributors
 --------------
 This is the official list of the Mojaloop project contributors for this file.
 Names of the original copyright holders (individuals or organizations)
 should be listed with a '*' in the first column. People who have
 contributed from an organization can be listed under the organization
 that actually holds the copyright for their contributions (see the
 Mojaloop Foundation for an example). Those individuals should have
 their names indented and be marked with a '-'. Email address can be added
 optionally within square brackets <email>.

 * Mojaloop Foundation
 - Name Surname <name.surname@mojaloop.io>

*****/

/* global describe, afterAll, test, expect */
const { execFileSync } = require('child_process')
const path = require('path')
const Database = require('../../src/database')

// Regression guard for https://github.com/mojaloop/database-lib/pull/205.
// mysql2 >= 3.26.0 no longer fetches the server's RSA public key over a non-TLS connection unless
// `allowPublicKeyRetrieval` is set. With caching_sha2_password and a cold server auth cache (as after
// a MySQL restart) every new connection then fails with PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED and the knex
// pool never recovers. This test uses the connection config consumers have today (no `ssl`, no
// `allowPublicKeyRetrieval`). It is expected to fail on mysql2 >= 3.26.0; when the mysql2 hold in
// .ncurc.js is lifted, consumers and this config must set `allowPublicKeyRetrieval` (or TLS) first.

const repoRoot = path.join(__dirname, '../..')
const SERVICE = 'mysql-plain'
const RECOVERY_TIMEOUT_MS = 90000

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

const restartMysql = () => {
  execFileSync('docker', ['compose', 'restart', SERVICE], { cwd: repoRoot, stdio: 'inherit' })
}

const queryUntilRecovered = async (knex) => {
  const deadline = Date.now() + RECOVERY_TIMEOUT_MS
  let lastError
  while (Date.now() < deadline) {
    try {
      return await knex.raw('SELECT 1 AS ok')
    } catch (err) {
      lastError = err
      await sleep(1000)
    }
  }
  throw new Error(`Pool did not recover within ${RECOVERY_TIMEOUT_MS}ms after a MySQL restart. Last error: ${lastError && (lastError.code || '')} ${lastError && lastError.message}`)
}

describe('Database Integration Tests without TLS', () => {
  const db = new Database()

  afterAll(async () => {
    await db.disconnect()
  })

  test('mysql2 pool reconnects after a MySQL restart over a non-TLS connection', async () => {
    await db.connect({
      client: 'mysql2',
      connection: {
        host: '127.0.0.1',
        port: 3307,
        user: 'example_user',
        password: 'example_password',
        database: 'example_db'
      },
      pool: { min: 0, max: 2, acquireTimeoutMillis: 10000, createTimeoutMillis: 5000 }
    })

    const before = await db._knex.raw('SELECT 1 AS ok')
    expect(before[0][0].ok).toBe(1)

    // Restarting empties the server's caching_sha2_password cache, so the next login over plain TCP
    // needs the full RSA handshake.
    restartMysql()

    const result = await queryUntilRecovered(db._knex)
    expect(result[0][0].ok).toBe(1)
  }, RECOVERY_TIMEOUT_MS + 60000)
})
