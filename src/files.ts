/**
 * Files: list, create, update, delete and download the blog's files
 */
import fs from 'node:fs';
import * as cheerio from 'cheerio';
import FormData from 'form-data';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, getSecretKey, handleError } from './internal.js';
import type { tFileID, tFileInfo, tResourceInfo } from './types.js';

export async function listFiles(this: Twoday, alias: string): Promise<tResourceInfo[]> {
  return await this.listItems(alias, 'files');
}

export async function hasFile(this: Twoday, alias: string, fileName: string): Promise<boolean> {
  return await this.hasItem(alias, 'files', fileName);
}

export async function deleteFile(this: Twoday, alias: string, fileName: string) {
  return await this.deleteItem(alias, 'files', fileName);
}

export async function createFile(this: Twoday, alias: string, file: tFileInfo): Promise<tFileID> {
  try {
    checkLoggedIn(this);

    const createUrl = `${this.getAliasDomain(alias)}/files/create`;
    let response = await this.delayed(this.got.get(createUrl));

    const form = new FormData();
    form.append('secretKey', getSecretKey(response.body));
    form.append('rawfile', fs.createReadStream(file.path));
    form.append('alias', file.name);
    form.append('description', file.description);
    form.append('save', 'Sichern');
    response = await this.delayed(
      this.got.post(createUrl, {
        body: form
      })
    );
    if (!this.silent)
      console.log(`File "${alias}/${file.name}" successfully created (statusCode=${response.statusCode}).`);
    const $ = cheerio.load(response.body);
    return $('td>b').eq(0).text();
  } catch (err) {
    handleError(`Error while creating file "${alias}/${file.name}"`, err, cThrowAndExit);
  }
}

export async function updateFile(this: Twoday, alias: string, file: tFileInfo): Promise<tFileID> {
  try {
    const fileExists = await this.hasFile(alias, file.name);
    if (fileExists) await this.deleteFile(alias, file.name);
    return await this.createFile(alias, file);
  } catch (err) {
    handleError(`Error while updating file "${alias}/${file.name}"`, err, cThrowAndExit);
  }
}

export async function downloadFiles(this: Twoday, alias: string, path: string): Promise<void> {
  try {
    const files = await this.listFiles(alias);
    await this.downloadItems(files, path);
  } catch (err) {
    handleError(`Error while downloading files for "${alias}"`, err, cThrowAndExit);
  }
}
