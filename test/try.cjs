// const path = require('node:path');
const Twoday = require('../dist/index.cjs');
require('dotenv-safe').config();

(async function () {
  const td = new Twoday('dev');
  await td.login();
//  const images = await td.listImages('neonwilderness');
//  await td.downloadItems(images, path.resolve(process.cwd(), './test/downloads'));
  const alias = 'neonwilderness';
  const memberships = await td.getMemberships();
  console.log(JSON.stringify(memberships, null, 2));
  console.log(`There are ${memberships.length} members for ${alias}.`);
  await td.logout();
})();
