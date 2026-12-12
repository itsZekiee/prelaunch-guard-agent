#!/usr/bin/env node
'use strict';

const { runCli } = require('../dist/index.js');

runCli(process.argv.slice(2), 'agent')
  .then((exitCode) => {
    process.exit(exitCode);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
