/**
 * Images: list, create, replace, delete and download the blog's (or a layout's) images
 */
import fs from 'node:fs';
import * as cheerio from 'cheerio';
import FormData from 'form-data';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, getSecretKey, handleError } from './internal.js';
import type { tImageID, tImageInfo, tResourceInfo } from './types.js';

async function validateLayout(td: Twoday, alias: string, layout: string): Promise<void> {
  if ((await td.getLayoutNames(alias)).includes(layout)) return;
  handleError(`No such layout "${layout}" in blog "${alias}"`, null, cThrowAndExit);
}

export async function listImages(this: Twoday, alias: string, layout = ''): Promise<tResourceInfo[]> {
  if (layout) await validateLayout(this, alias, layout);
  const imgType = layout ? `layouts/${layout}/images/all` : 'images';
  return await this.listItems(alias, imgType);
}

export async function hasImage(this: Twoday, alias: string, imgName: string, layout = ''): Promise<boolean> {
  if (layout) await validateLayout(this, alias, layout);
  const imgType = layout ? `layouts/${layout}/images` : 'images';
  return await this.hasItem(alias, imgType, imgName);
}

export async function deleteImage(this: Twoday, alias: string, imgName: string, layout = '') {
  if (layout) await validateLayout(this, alias, layout);
  const imgType = layout ? `layouts/${layout}/images` : 'images';
  return await this.deleteItem(alias, imgType, imgName);
}

export async function createImage(this: Twoday, alias: string, image: tImageInfo): Promise<tImageID> {
  let imgName = '';
  try {
    checkLoggedIn(this);

    const defaults = {
      alias: '',
      path: '',
      url: '',
      alttext: '',
      addToTopic: '',
      topic: '',
      resizeto: 'no',
      width: '400',
      height: '400',
      layout: ''
    };
    const param = Object.assign(defaults, image);
    if (!param.path && !param.url) throw new Error('New image must have an image file path or an URL!');
    imgName = param.alias || (param.path || param.url).split('/').pop()!;

    if (param.layout) await validateLayout(this, alias, param.layout);
    const layout = param.layout ? `/layouts/${param.layout}` : '';
    const createUrl = `${this.getAliasDomain(alias)}${layout}/images/create`;
    let response = await this.delayed(this.got.get(createUrl));

    const form = new FormData();
    form.append('secretKey', getSecretKey(response.body));
    form.append('rawimage', param.path ? fs.createReadStream(param.path) : '');
    form.append('url', param.url || '');
    form.append('alias', param.alias);
    form.append('alttext', param.alttext); // img description and img alt="..."
    if (!layout) {
      form.append('addToTopic', param.addToTopic);
      form.append('topic', param.topic);
    }
    form.append('resizeto', param.resizeto);
    form.append('width', param.width);
    form.append('height', param.height);
    form.append('save', 'Sichern');
    response = await this.delayed(
      this.got.post(createUrl, {
        body: form
      })
    );
    if (!this.silent)
      console.log(
        `${layout ? 'Layout ' : ''}Image "${alias}/${imgName}" successfully created (statusCode=${
          response.statusCode
        }).`
      );
    const $ = cheerio.load(response.body);
    return $('td>b').eq(0).text();
  } catch (err) {
    handleError(`Error while creating file "${alias}/${imgName}"`, err, cThrowAndExit);
  }
}

export async function updateImage(this: Twoday, alias: string, image: tImageInfo): Promise<tImageID> {
  let imgAlias = '';
  try {
    checkLoggedIn(this);

    const defaults = {
      alias: '',
      path: '',
      url: '',
      resizeto: 'no',
      width: '400',
      height: '400',
      layout: ''
    };
    const param: Partial<typeof defaults> & tImageInfo = Object.assign(defaults, image);
    imgAlias = param.alias || '';
    delete param.alias;

    if (!imgAlias) throw new Error('Image alias is missing!');
    if (!param.path && !param.url) throw new Error('Replacing image must have an image file path or an URL!');

    if (param.layout) await validateLayout(this, alias, param.layout);
    const layout = param.layout ? `/layouts/${param.layout}` : '';
    const replaceUrl = `${this.getAliasDomain(alias)}${layout}/images/${imgAlias}/replace`;
    let response = await this.delayed(this.got.get(replaceUrl));

    const form = new FormData();
    form.append('secretKey', getSecretKey(response.body));
    form.append('rawimage', param.path ? fs.createReadStream(param.path) : '');
    form.append('url', param.url || '');
    form.append('resizeto', param.resizeto);
    form.append('width', param.width);
    form.append('height', param.height);
    form.append('save', 'Sichern');
    response = await this.delayed(
      this.got.post(replaceUrl, {
        body: form
      })
    );
    if (!this.silent)
      console.log(`Image "${alias}/${imgAlias}" successfully replaced (statusCode=${response.statusCode}).`);
    const $ = cheerio.load(response.body);
    return $('td>b').eq(0).text();
  } catch (err) {
    handleError(`Error while replacing image "${alias}/${imgAlias}"`, err, cThrowAndExit);
  }
}

export async function downloadImages(this: Twoday, alias: string, path: string): Promise<void> {
  try {
    const images = await this.listImages(alias);
    await this.downloadItems(images, path);
  } catch (err) {
    handleError(`Error while downloading images for "${alias}"`, err, cThrowAndExit);
  }
}
