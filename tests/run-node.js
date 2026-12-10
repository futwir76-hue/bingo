import { runTests } from './tests.js';

const fails = await runTests();
process.exit(fails ? 1 : 0);
