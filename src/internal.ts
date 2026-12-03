/**
 * Shared internals. Not exported from the package and not attached to the class.
 */
import chalk from 'chalk';
import * as cheerio from 'cheerio';
import type { CheerioAPI } from 'cheerio';
import type { Twoday } from './index.js';

export const cThrowAndExit = true as const;

export function handleError(text: string, err?: unknown, throwAndExit?: false): void;
export function handleError(text: string, err: unknown, throwAndExit: true): never;
export function handleError(text: string, err: unknown = null, throwAndExit = false): void {
  const message = `${text}${err ? ' --> ' + String(err) : ''}`;
  console.log(chalk.red(message));
  if (throwAndExit) {
    console.log(chalk.red('Process halted.'));
    process.exit(1);
  }
}

export function checkLoggedIn(td: Twoday): void {
  const cookies = td.cookieJar.serializeSync()!.cookies;
  if (cookies.filter(cookie => cookie.key === 'avLoggedIn' && cookie.value === '1').length === 0)
    handleError('Invalid cookies - Must login before!', null, cThrowAndExit);
}

export function getSecretKey(data: string): string {
  const $ = cheerio.load(data);
  return $('[name="secretKey"]').val() as string;
}

export async function fetchItems<T>(
  td: Twoday,
  alias: string,
  hoptype: string,
  returnItemsOnPage: ($: CheerioAPI) => T[]
): Promise<T[]> {
  try {
    checkLoggedIn(td);

    const domain = alias === 'www' ? td.baseUrl : td.getAliasDomain(alias);
    const resUrl = `${domain}/${hoptype}?page=`;
    let response = await td.delayed(td.got.get(`${resUrl}0`));
    let $ = cheerio.load(response.body);
    let allItems = returnItemsOnPage($);
    let maxPage = 0;
    const $pageNav = $('.pageNavSummary:first'); // e.g. "zeige 1-20 (von 50)"
    if ($pageNav) {
      const totalItems = parseInt($pageNav.text().split(' ').pop()!);
      maxPage = Math.floor(totalItems / 20);
    }

    for (let page = 1; page <= maxPage; page++) {
      response = await td.delayed(td.got.get(`${resUrl}${page}`));
      allItems = allItems.concat(returnItemsOnPage(cheerio.load(response.body)));
    }
    return allItems;
  } catch (err) {
    handleError(`#fetchItems failed for "${alias}" @ "${hoptype}"`, err, cThrowAndExit);
  }
}
