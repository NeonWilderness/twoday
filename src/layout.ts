/**
 * Layout: read and switch the blog's layouts, download a layout as zip
 */
import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import * as cheerio from 'cheerio';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, getSecretKey, handleError } from './internal.js';
import type { tLayoutData, tLayoutInfo } from './types.js';

async function getLayoutData(td: Twoday, alias: string): Promise<tLayoutData> {
  checkLoggedIn(td);

  const response = await td.delayed(
    td.got.get('layouts/main', {
      prefixUrl: `${td.getAliasDomain(alias)}`
    })
  );

  const $ = cheerio.load(response.body);
  const layoutLinks = $('a[href*="download"]');
  const url = $('.level2 a.active').eq(0).attr('href')!;
  const activeLayoutUrl = td.fixURL(url.split('/').slice(0, -1).join('/'));
  const activeLayoutName = alias === 'sysmgr' ? '' : activeLayoutUrl.split('/').pop()!;

  td.layout[alias] = {
    activeLayoutUrl,
    activeLayoutName,
    layoutNames: Array.from(layoutLinks).map(a => a.attribs.href.match(/layouts\/([\w-]*)\//)![1])
  };
  return td.layout[alias];
}

export async function getLayout(this: Twoday, alias: string, refresh = false): Promise<tLayoutData> {
  if (this.layout[alias] && !refresh) return this.layout[alias];
  try {
    return await getLayoutData(this, alias);
  } catch (err) {
    handleError(`getLayout from "${alias}" failed`, err, cThrowAndExit);
  }
}

export async function getActiveLayoutUrl(this: Twoday, alias: string): Promise<string> {
  const { activeLayoutUrl } = await this.getLayout(alias);
  return activeLayoutUrl;
}

export async function getActiveLayoutName(this: Twoday, alias: string): Promise<string> {
  const { activeLayoutName } = await this.getLayout(alias);
  return activeLayoutName;
}

export async function getLayoutNames(this: Twoday, alias: string): Promise<string[]> {
  const { layoutNames } = await this.getLayout(alias);
  return layoutNames;
}

export async function useLayout(this: Twoday, alias: string, layoutName = ''): Promise<tLayoutData> {
  try {
    assert.ok(typeof layoutName === 'string' && layoutName.length, new Error('Missing layout name!'));
    layoutName = layoutName.toLowerCase();

    const layout = await this.getLayout(alias);
    assert.ok(layout.layoutNames.includes(layoutName), new Error(`Layout "${alias}/${layoutName}" does not exist!`));

    if (alias === 'sysmgr') {
      layout.activeLayoutUrl = `${this.baseUrl}/layouts/${layoutName}`;
      layout.activeLayoutName = layoutName;
    } else if (layout.activeLayoutName !== layoutName) {
      let parts = layout.activeLayoutUrl.split('/');
      parts.splice(-1, 1, layoutName);
      layout.activeLayoutUrl = parts.join('/');
      layout.activeLayoutName = layoutName;
    }

    return layout;
  } catch (err) {
    handleError(`useLayout "${alias}/${layoutName || '?'}" failed`, err, cThrowAndExit);
  }
}

export async function downloadLayout(this: Twoday, alias: string, layout: tLayoutInfo): Promise<boolean> {
  try {
    checkLoggedIn(this);

    const downloadUrl = `${this.getAliasDomain(alias)}/layouts/${layout.name}/download`;
    let response = await this.delayed(this.got.get(downloadUrl));

    response = await this.delayed(
      this.got.post(downloadUrl, {
        form: {
          secretKey: getSecretKey(response.body),
          changesonly: true
        }
      })
    );

    const zip = fs.createWriteStream(layout.path);
    zip.write(response.rawBody);
    zip.end();

    if (!this.silent) console.log(`Layout "${alias}/${layout.name}" successfully downloaded.`);
    return true;
  } catch (err) {
    handleError(`Error while downloading layout "${alias}/${layout.name}"`, err, cThrowAndExit);
  }
}
