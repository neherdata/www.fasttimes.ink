# Offline dependency checks

Run `npm ci --ignore-scripts`, then `CI=true npm test -- --watchAll=false
--runInBand` and `CI=true npm run build`.

The password tests load the native bcrypt package and the actual Artist module.
They cover Unicode, synchronous and asynchronous hashing, compatible hash
prefixes, rejected passwords, password-save hooks, signed login tokens and admin
authorization. Only the database connection is replaced: no Postgres service,
production credentials or user records are required.

The v3 lockfile preserves all 1,765 existing package versions. Missing registry
URLs and integrity hashes were retrieved from public npm metadata for those
exact versions; dependency installation hooks remain disabled.

Ship It onboarding uses the existing `cra` project and `profile:cra-npm-v1`:
the fixed dependency phase accepts only registry packages with integrity hashes,
and the fixed offline phase requires Jest and a production build. Both Dispatch
and incoming-PR watching use the same profile. Services and Platform changes
must be reviewed, landed and activated through their existing managed owner
before this is live. This repository change alone does not grant admission.

This is test/build qualification, not production database, deployment or browser
acceptance. The existing Azure workflow's Node 18 runtime is not upgraded here.
