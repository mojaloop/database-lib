module.exports = {
  // Reject only dependencies whose upgrade is empirically broken or deliberately frozen; document why.
  reject: [
    // standard-version is deprecated upstream (final release 9.5.0, May 2022). Hold it so a surprise
    // post-deprecation release is never auto-adopted by ncu; the real fix is migrating the release
    // script to the maintained fork commit-and-tag-version.
    'standard-version',
    // mysql2 3.26.0 makes RSA public-key retrieval opt-in: on a non-TLS connection with
    // caching_sha2_password and a cold server auth cache (e.g. after a MySQL restart) it fails with
    // PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED and a knex pool never recovers. Keep the ^3.24.6 range (lockfile
    // on 3.25.x) until consumers set `allowPublicKeyRetrieval` (or TLS) in their DATABASE connection
    // config, then lift this hold. See https://github.com/mojaloop/database-lib/pull/205
    'mysql2'
  ]
}
