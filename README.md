# database-lib
[![Git Commit](https://img.shields.io/github/last-commit/mojaloop/database-lib.svg?style=flat)](https://github.com/mojaloop/database-lib/commits/main)
[![Git Releases](https://img.shields.io/github/release/mojaloop/database-lib.svg?style=flat)](https://github.com/mojaloop/database-lib/releases)
[![Npm Version](https://img.shields.io/npm/v/@mojaloop/database-lib.svg?style=flat)](https://www.npmjs.com/package/@mojaloop/database-lib)
[![NPM Vulnerabilities](https://img.shields.io/snyk/vulnerabilities/npm/@mojaloop/database-lib.svg?style=flat)](https://www.npmjs.com/package/@mojaloop/database-lib)
[![CircleCI](https://circleci.com/gh/mojaloop/database-lib.svg?style=svg)](https://circleci.com/gh/mojaloop/database-lib)

Shared database code for central services

## CI/CD

This repository uses the [mojaloop/build](https://github.com/mojaloop/ci-config-orb-build) CircleCI orb for standardized CI/CD workflows, including automated Grype vulnerability scanning for source code security.

Contents:

- [Usage](#usage)
- [Logging](#logging)
- [Tests](#tests)

## Usage
The library supports both MySQL and Postgres.
To use the library you can use the following configurations:
```javascript 1.8
const connectionConfig = {
    client: 'mysql', //or 'pg' for postgres
    connection: {
      host: 'some-data-uri',
      port: '9999',
      user: 'user',
      password: 'password',
      database: 'databaseSchema'
    },
    pool: {
      // minimum size
      min: 2,
      // maximum size
      max: 10,
      // acquire promises are rejected after this many milliseconds
      // if a resource cannot be acquired
      acquireTimeoutMillis: 30000,
      // create operations are cancelled after this many milliseconds
      // if a resource cannot be acquired
      createTimeoutMillis: 3000,
      // destroy operations are awaited for at most this many milliseconds
      // new resources will be created after this timeout
      destroyTimeoutMillis: 5000,
      // free resouces are destroyed after this many milliseconds
      idleTimeoutMillis: 30000,
      // how often to check for idle resources to destroy
      reapIntervalMillis: 1000,
      // long long to idle after failed create before trying again
      createRetryIntervalMillis: 200
      // ping: function (conn, cb) { conn.query('SELECT 1', cb) }
    },
    debug: false
  }
```

### mysql2 and `caching_sha2_password` without TLS

The `connection` object is passed to knex, and from there to the driver, unchanged, so any driver
option can be set there.

From mysql2 3.26.0, a connection that is not over TLS (no `ssl` option) and not over a Unix socket
no longer fetches the server's RSA public key by default. With MySQL 8.x/9.x and the default
`caching_sha2_password` plugin, the server asks for a full authentication whenever its auth cache
is cold for that user, for example right after a MySQL restart. That handshake needs the RSA key,
so it fails with `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`. A knex pool then cannot open new connections
and does not recover. A fresh deployment can hide the problem, because any earlier login over TLS
or a socket warms the cache.

Before using mysql2 >= 3.26 against such a server, set one of these in `connection`:

```javascript
// Preferred: connect over TLS. Key retrieval is then never needed.
connection: { /* host, user, ... */ ssl: { ca: fs.readFileSync('/path/to/ca.pem') } }

// Or pin the server's public key (PEM), so it is not fetched over the network.
connection: { /* host, user, ... */ serverPublicKey: fs.readFileSync('/path/to/public_key.pem') }

// Or restore the pre-3.26 behaviour. The key cannot be verified, so a party on the network
// path could substitute its own key and recover the password. Use it only on trusted networks.
connection: { /* host, user, ... */ allowPublicKeyRetrieval: true }
```

mysql2 releases before 3.26.0 do not know `allowPublicKeyRetrieval` or `serverPublicKey`. They
log an "Ignoring invalid configuration option" warning for them and otherwise ignore them, so the
setting can be added before upgrading.

This library's own `mysql2` range stays at `^3.24.6`, and its lockfile stays below 3.26.0, until
consumers have one of these settings in place
([#205](https://github.com/mojaloop/database-lib/pull/205)).

## Environmental variables

Currently all is set into the config.

## Logging

Logs are sent to standard output by default.

## Tests

Running the tests:

    npm run test
    npm run test:unit
    npm run test:xunit
    npm run test:coverage
    npm run test:coverage-check
        
Tests include code coverage via istanbul. See the test/unit/ folder for testing scripts.

## Auditing Dependencies

We use `npm-audit-resolver` along with `npm audit` to check dependencies for vulnerabilities, and keep track of resolved dependencies with an `audit-resolv.json` file.

To start a new resolution process, run:
```bash
npm run audit:resolve
```

You can then check to see if the CI will pass based on the current dependencies with:
```bash
npm run audit:check
```

And commit the changed `audit-resolv.json` to ensure that CircleCI will build correctly.
