/**
 * Skins: read, diff, create, update and delete skins of the active layout
 */
import { strict as assert } from 'node:assert';
import chalk from 'chalk';
import * as cheerio from 'cheerio';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, getSecretKey, handleError } from './internal.js';
import type { tDiffResult, tDiffResults, tIsModifiedSkin, tModifiedSkin, tSkin, tSkinEnriched, tSkinOptions } from './types.js';

function validateOptions(options: tSkinOptions): void {
  assert.ok(typeof options === 'object', new Error('Options must be an object!'));
  assert.ok(
    Object.keys(options).filter(key => !['name', 'title', 'description', 'skin', 'diff'].includes(key)).length === 0,
    new Error('Invalid option key!')
  );
}

export async function getModifiedSkins(this: Twoday, alias: string): Promise<tModifiedSkin[]> {
  try {
    checkLoggedIn(this);

    const prefixUrl = await this.getActiveLayoutUrl(alias);
    const response = await this.delayed(this.got.get('skins/modified', { prefixUrl }));

    const $ = cheerio.load(response.body);
    const modSkins = $('.skin>a');
    if (!modSkins.length) return [];
    return modSkins
      .map(function (_i, el) {
        const $el = $(el);
        let modified = '';
        let modifier = '';
        const text = $el.next().find('.small').text();
        const m = text.match(/(\d{2}\.\d{2}\.\d{4}\s\d{2}:\d{2}),\s(\w*)/);
        if (m) [, modified, modifier] = m;
        return { name: $el.attr('name')!, url: $el.attr('href')!, modified, modifier };
      })
      .get();
  } catch (err) {
    handleError(`getModifiedSkins from alias "${alias}" failed`, err, cThrowAndExit);
  }
}

export async function isModifiedSkin(this: Twoday, alias: string, skinName: string): Promise<tIsModifiedSkin> {
  try {
    const result = (await this.isValidHoptype(skinName)) as tIsModifiedSkin;
    const resProto = result.prototype.toLowerCase();
    const modifiedSkins = await this.getModifiedSkins(alias);

    const filtered = modifiedSkins.filter(skin => {
      const prototype = skin.name.split('.')[0].toLowerCase();
      const name = skin.name.slice(prototype.length + 1);
      return resProto === prototype && result.name === name;
    });

    result.isModified = !!filtered.length;
    result.url = result.isModified ? filtered[0].url : '';
    return result;
  } catch (err) {
    handleError(`isModifiedSkin "${alias}/${skinName}" failed`, err, cThrowAndExit);
  }
}

export async function getSkin(this: Twoday, skin: tSkin): Promise<tSkinEnriched> {
  try {
    checkLoggedIn(this);

    skin.url = this.fixURL(skin.url);
    const response = await this.delayed(this.got.get(skin.url));

    const $ = cheerio.load(response.body);
    // old editor: <textarea name="skin">; new editor: hidden input (empty) + <code x-ref="skinEditor">
    const $textarea = $('textarea[name="skin"]');
    return Object.assign(skin, {
      secretKey: $('[name="secretKey"]').val() as string,
      action: $('[name="action"]').val() as string,
      key: $('[name="key"]').val() as string,
      skinset: $('[name="skinset"]').val() as string,
      module: $('[name="module"]').val() as string,
      title: $('[name="title"]').val() as string,
      description: $('[name="description"]').val() as string,
      skin: ($textarea.length ? ($textarea.val() as string) : $('[x-ref="skinEditor"]').text()).replace(/\r\n/g, '\n'),
      save: $('[name="save"]').val() as string
    });
  } catch (err) {
    handleError(`getSkin "${skin.name}" failed`, err, cThrowAndExit);
  }
}

export async function postSkin(this: Twoday, skin: tSkinEnriched) {
  try {
    checkLoggedIn(this);

    const data: Partial<tSkinEnriched> = Object.assign({}, skin);
    delete data.name;
    delete data.url;

    return await this.delayed(
      this.got.post(skin.url, {
        form: data
      })
    );
  } catch (err) {
    handleError(`postSkin "${skin.name}" failed`, err, cThrowAndExit);
  }
}

export function diffSkin(this: Twoday, skinName: string, skin1: tSkinOptions, skin2: tSkinOptions): tDiffResults {
  try {
    validateOptions(skin1);
    delete skin1.diff;
    delete skin1.name;
    let diffResults: tDiffResult[] = [];
    for (let field of Object.keys(skin1)) {
      const key = field as 'title' | 'description' | 'skin';
      diffResults.push(this.evalDiff(field, skin1[key]!, skin2[key] || ''));
    }
    return {
      skinName,
      skinChanged: !!diffResults.filter(result => result.itemChanged).length,
      results: diffResults
    };
  } catch (err) {
    handleError(`diffSkin of ${skinName} failed`, err, cThrowAndExit);
  }
}

export async function updateSkin(this: Twoday, alias: string, skinName: string, options: tSkinOptions) {
  try {
    validateOptions(options);

    const { isModified, url } = await this.isModifiedSkin(alias, skinName);
    if (!isModified) return this.createSkin(alias, skinName, options);

    const oldSkin = await this.getSkin({
      name: skinName,
      url
    });

    if (options.diff) {
      delete options.diff;

      let hasChanged = false;
      for (let option of Object.entries(options)) {
        let [field, newValue] = option;
        const oldValue = oldSkin[field as keyof tSkinEnriched];
        if (oldValue != newValue) {
          this.evalDiff(field, oldValue, newValue);
          hasChanged = true;
        }
      }

      if (!hasChanged) {
        if (!this.silent) console.log(chalk.gray(`Skipping update of skin ${skinName} (unchanged).`));
        return;
      }
    }

    let response = await this.postSkin(Object.assign(oldSkin, options));
    if (!this.silent)
      console.log(`Skin "${alias}/${skinName}" successfully updated (statusCode=${response.statusCode}).`);
    return response;
  } catch (err) {
    handleError(`Error while updating skin "${alias}/${skinName}"`, err);
  }
}

export async function deleteSkin(this: Twoday, alias: string, skinName: string) {
  try {
    checkLoggedIn(this);

    const { isModified, prototype, name } = await this.isModifiedSkin(alias, skinName);
    if (!isModified) throw new Error('Skin is not a modified/deletable skin!');

    const layoutUrl = await this.getActiveLayoutUrl(alias);

    const deleteUrl = `${layoutUrl}/skins/${prototype}/${name}/delete`;
    let response = await this.delayed(this.got.get(deleteUrl));

    response = await this.delayed(
      this.got.post(deleteUrl, {
        form: {
          secretKey: getSecretKey(response.body),
          remove: 'Löschen'
        }
      })
    );
    if (!this.silent)
      console.log(`Skin "${alias}/${skinName}" successfully deleted (statusCode=${response.statusCode}).`);
    return response;
  } catch (err) {
    handleError(`Error while deleting skin "${alias}/${skinName}"`, err);
  }
}

export async function createSkin(this: Twoday, alias: string, skinName: string, options: tSkinOptions = {}) {
  try {
    validateOptions(options);

    const { valid } = await this.isValidHoptype(skinName);
    if (!valid) throw new Error(`New skin does not have a valid Hoptype!`);

    const layoutUrl = await this.getActiveLayoutUrl(alias);

    const data = await this.getSkin({
      name: skinName,
      url: `${layoutUrl}/skins/edit?key=${skinName}&skinset=&action=`
    });

    delete options.diff;
    const defaults = {
      title: `${skinName}`,
      description: `${skinName}`,
      skin: `<p><!-- new skin filler text -->Bacon ipsum dolor amet minim anim duis cillum, esse aliquip non chislic leberkas rump drumstick ut. Burgdoggen hamburger bresaola turkey, chicken commodo chislic anim.</p>\n`
    };
    let response = await this.postSkin(Object.assign(data, defaults, options));
    if (!this.silent)
      console.log(`Skin "${alias}/${skinName}" successfully created (statusCode=${response.statusCode}).`);
    return response;
  } catch (err) {
    handleError(`Error while creating skin "${alias}/${skinName}"`, err);
  }
}
