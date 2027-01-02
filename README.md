# cedar-template-editor

[![CI](https://github.com/metadatacenter/cedar-template-editor/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/metadatacenter/cedar-template-editor/actions/workflows/ci.yml)

The legacy combined AngularJS web application for creating and filling in CEDAR metadata templates
(served on port 4200 in local development, alongside the modern split
[`cedar-workspace`](https://github.com/metadatacenter/cedar-workspace) and
[`cedar-template-designer`](https://github.com/metadatacenter/cedar-template-designer) applications).

## Development

Use the Node version pinned in CEDAR's toolchain manifest (currently Node 26.15.1). From a
configured CEDAR workspace, build, check, and run the frontend stack with `cedarcli`:

```bash
cedarcli build frontends
cedarcli test frontends
```

To run this repository's checks directly with the CEDAR develop profile loaded:

```bash
npm ci
npx gulp replace-url replace-version && npm test
node --test test/*.test.cjs
```

`npm test` runs the Karma unit suite in headless Chrome (`CHROME_BIN` is set automatically by
`cedarcli`); `test/*.test.cjs` runs controller and service regression checks in Node. Whole-stack
end-to-end tests live in `cedar-development/ops/e2e` and run through `cedarcli test e2e`.

Setup, build, test, and runtime instructions are maintained in the
[CEDAR frontend runbook](https://github.com/metadatacenter/cedar-development/blob/develop/ops/FRONTEND-RUNBOOK.md)
and [CEDAR backend runbook](https://github.com/metadatacenter/cedar-development/blob/develop/ops/BACKEND-RUNBOOK.md).
General documentation is at [metadatacenter.org](https://metadatacenter.org/) and
[CEDAR Documentation](https://metadatacenter.readthedocs.io/en/latest/).

## Questions

If you have questions about this repository, please subscribe to the [CEDAR Developer Support
mailing list](https://mailman.stanford.edu/mailman/listinfo/cedar-developers).
After subscribing, send messages to cedar-developers at lists.stanford.edu.
