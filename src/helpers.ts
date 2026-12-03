/**
 * Helpers: delays, URLs, hoptypes, diffs and generic resource items (shared by files and images)
 */
import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import chalk from 'chalk';
import * as cheerio from 'cheerio';
import type { CheerioAPI } from 'cheerio';
import { convertChangesToXML, diffLines } from 'diff';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, fetchItems, getSecretKey, handleError } from './internal.js';
import type { tDiffResult, tIsValidHoptype, tResourceInfo } from './types.js';

const diffPrefix = {
  red: '- ',
  green: '+ ',
  grey: '  '
};

export function delayNextPromise(this: Twoday): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, this.delay));
}

export async function delayed<T>(this: Twoday, gotPromise: Promise<T>): Promise<T> {
  const result = await Promise.all([gotPromise, this.delayNextPromise()]);
  return result[0];
}

export function getAliasDomain(this: Twoday, alias: string): string {
  if (!alias) throw new Error('Alias must not be empty!');
  if (alias === 'sysmgr')
    return this.baseUrl;
  else
    return `https://${alias}.${this.fullDomain}`;
}

export async function getStaticUrl(this: Twoday, alias: string, resType?: string): Promise<string | null> {
  try {
    if (alias !== this.static.alias || resType !== this.static.resType) {
      const iconUrl = `${this.getAliasDomain(alias)}/images/icon`;
      const res = await this.delayed(this.got.get(iconUrl));
      const staticURL = `${res.url.split('/').splice(0, 4).join('/')}/`;
      this.static.alias = alias;
      this.static.resType = resType;
      this.static.url = resType ? `${staticURL}${resType}/` : staticURL;
    }
    return this.static.url;
  } catch (err) {
    return null;
  }
}

export function fixURL(this: Twoday, url: string): string {
  return url.startsWith('//') ? `https:${url}` : url;
}

export async function getValidHoptypes(this: Twoday): Promise<string[]> {
  if (this.validHoptypes) return this.validHoptypes;
  try {
    const codeUrl = 'https://gitlab.com/api/v4/projects/8966097/repository/tree?path=code&per_page=100';
    const body = await this.got.get(codeUrl).json<{ name: string; type: string }[]>();
    this.validHoptypes = body.reduce((all: string[], item) => {
      if (item.type === 'tree') all.push(item.name);
      return all;
    }, []);
    return this.validHoptypes;
  } catch (err) {
    handleError('getValidHoptypes failed', err, cThrowAndExit);
  }
}

export async function isValidHoptype(this: Twoday, skinName: string): Promise<tIsValidHoptype> {
  const hoptypes = await this.getValidHoptypes();
  const skinHoptype = skinName.split('.')[0].toLowerCase();
  const index = hoptypes.findIndex(hoptype => hoptype.toLowerCase() === skinHoptype);
  return {
    valid: index >= 0,
    prototype: index >= 0 ? hoptypes[index] : skinHoptype,
    name: skinName.slice(skinHoptype.length + 1)
  };
}

/**
 * Diffs 2 strings per line and displays the variations: red=deleted, green=added, grey=unchanged
 * @param {String} h header: e.g. title | description | skin
 * @param {String} s1 old value
 * @param {String} s2 new value
 * @returns {tDiffResult}
 */
export function evalDiff(this: Twoday, h: string, s1: string, s2: string): tDiffResult {
  const header = `[${h}]`;
  const differ = diffLines(s1, s2);
  const itemChanged = differ.filter(part => part.added || part.removed).length;
  let text;

  if (itemChanged) {
    text = `${header} length was=${s1.length}, ${s1.length === s2.length ? 'now same' : 'now=' + s2.length}:`;
    process.stdout.write(chalk.cyan(text));
    process.stdout.write('\n');
    differ.forEach(part => {
      const color = part.added ? 'green' : part.removed ? 'red' : 'grey';
      process.stdout.write(chalk[color](diffPrefix[color]));
      process.stdout.write(chalk[color](part.value));
      process.stdout.write('\n');
    });
  } else {
    text = `${header} is unchanged.`;
    process.stdout.write(chalk.grey(text));
    process.stdout.write('\n');
  }
  return { itemChanged, text, diffs: convertChangesToXML(differ) };
}

export async function listItems(this: Twoday, alias: string, resType: string): Promise<tResourceInfo[]> {
  const returnMainResources = ($$: CheerioAPI) =>
    $$('.leftCol')
      .map((_i, el) => {
        const $$el = $$(el);
        const parts = $$el.text().split('/');
        const name = parts[0].match(/name="(.*?)"/)![1];
        const mime = parts[1].split(', ')[0].split('-').pop()!.trim();
        const url = this.fixURL($$el.next().find('a').eq(0).attr('href')!);
        return { name, mime, url };
      })
      .get();

  const returnLayoutImages = ($$: CheerioAPI) =>
    $$('.listItemLeft')
      .map((_i, el) => {
        const $$el = $$(el);
        const name = $$el.find('h4').text();
        const mime = $$el.text().split('/')[1].split(', ')[0].split('-').pop()!.trim();
        const url = this.fixURL($$el.find('p>a').attr('href')!.slice(0, -5));
        return { name, mime, url };
      })
      .get();

  try {
    const resParts = resType.split('/');
    const resValid =
      (resParts.length === 1 && ['files', 'images'].includes(resType)) ||
      (resParts.length === 4 && resParts[0] === 'layouts' && resParts[2] === 'images');
    if (!resValid) throw new Error('Param "resType" must be "files" or "images".');
    const cb = resParts[0] === 'layouts' ? returnLayoutImages : returnMainResources;
    return await fetchItems(this, alias, resType, cb);
  } catch (err) {
    handleError(`Error while getting the list of "${resType}" for "${alias}"`, err, cThrowAndExit);
  }
}

export async function hasItem(this: Twoday, alias: string, resType: string, resName: string): Promise<boolean> {
  try {
    checkLoggedIn(this);

    const resUrl = `${this.getAliasDomain(alias)}/${resType}/${resName}`;
    await this.delayed(this.got.get(resUrl));
    return true;
  } catch (err) {
    return false;
  }
}

export async function downloadItems(this: Twoday, listItems: { name: string; url: string }[], path: string) {
  try {
    assert.ok(Array.isArray(listItems), new Error('listItems param must be an array!'));
    if (!listItems.length) {
      if (!this.silent) console.log('Empty listItems: got nothing to download.');
      return;
    }
    assert.ok(typeof listItems[0] === 'object', new Error('listItems array must be contain objects!'));
    const keys = Object.keys(listItems[0]);
    assert.ok(
      keys.includes('name') && keys.includes('url'),
      new Error('listItems objects must have properties "name" and "url"!')
    );

    for (const item of listItems) {
      const downloadPath = `${path}${item.url.slice(item.url.lastIndexOf('/'))}`;
      const fileStream = fs.createWriteStream(downloadPath);
      const downloadItemAsBuffer = await this.delayed(this.got.get(item.url).buffer());
      fileStream.write(downloadItemAsBuffer);
      fileStream.end();
      if (!this.silent) console.log(`Download of "${item.name}" completed.`);
    }
    if (!this.silent) console.log(`Finished downloading ${listItems.length} items.`);
  } catch (err) {
    handleError('Error while downloading items', err, cThrowAndExit);
  }
}

export async function deleteItem(this: Twoday, alias: string, resType: string, resName: string) {
  try {
    checkLoggedIn(this);

    const deleteUrl = `${this.getAliasDomain(alias)}/${resType}/${resName}/delete`;
    let response = await this.delayed(this.got.get(deleteUrl));

    response = await this.delayed(
      this.got.post(deleteUrl, {
        form: {
          secretKey: getSecretKey(response.body),
          remove: 'Löschen'
        }
      })
    );
    if (!this.silent) {
      const layout = resType.startsWith('layouts') ? ` from layout "${resType.split('/')[1]}"` : '';
      console.log(`File "${alias}/${resName}" successfully deleted ${layout} (statusCode=${response.statusCode}).`);
    }
    return response;
  } catch (err) {
    handleError(`Error while deleting ${resType.slice(0, -1)} "${alias}/${resName}"`, err, cThrowAndExit);
  }
}
