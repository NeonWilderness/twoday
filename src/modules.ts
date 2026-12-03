/**
 * Modules: sidebar modules, freetext modules and module skins
 */
import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, getSecretKey, handleError } from './internal.js';
import type { tFreetext, tModuleSkins, tSidebar } from './types.js';

export async function getSidebarModules(this: Twoday, alias: string): Promise<tSidebar> {
  try {
    checkLoggedIn(this);

    const response = await this.delayed(this.got.get(`${this.getAliasDomain(alias)}/modules/order`));
    const $ = cheerio.load(response.body);
    const sidebarModules: tSidebar = {
      sidebar01: [],
      sidebar02: []
    };

    const options = $('.grid-bg option');
    if (!options) return sidebarModules;

    options.each((_i, el) => {
      const id = (el.parent as Element).attribs.id.slice(0, 9) as keyof tSidebar; // e.g. sidebar01Chooser => sidebar01
      sidebarModules[id].push(el.attribs.value);
    });

    return sidebarModules;
  } catch (err) {
    handleError(`Error while reading sidebar modules of "${alias}"`, err, cThrowAndExit);
  }
}

export function isValidFreeTextModule(this: Twoday, module: string): boolean {
  const validNames = [
    ...Array.from({ length: 5 }, (e, i) => `modFreeText${(++i).toString().padStart(2, '0')}`),
    ...Array.from({ length: 3 }, (e, i) => `modMacroFreeText${(++i).toString().padStart(2, '0')}`)
  ];
  return validNames.includes(module);
}

export async function getFreeTextModule(this: Twoday, alias: string, module: string): Promise<tFreetext> {
  try {
    checkLoggedIn(this);

    const response = await this.delayed(
      this.got.get(`${this.getAliasDomain(alias)}/modules/preferences?mod=${module}`)
    );
    const $ = cheerio.load(response.body);

    const heading = $('input[type=text]').attr('value')!.trim();
    const content = $('textarea').text().trim();

    return { heading, content };
  } catch (err) {
    handleError(`Error while reading freetext module "${module}" of "${alias}"`, err, cThrowAndExit);
  }
}

export async function updateFreeTextModule(this: Twoday, alias: string, module: string, options: Partial<tFreetext> = {}) {
  try {
    checkLoggedIn(this);
    if (!this.isValidFreeTextModule(module)) throw new Error(`Cannot update "${module}" as it is no FreeText module!`);

    const moduleUrl = `${this.getAliasDomain(alias)}/modules/preferences?mod=${module}`;
    const response = await this.delayed(this.got.get(moduleUrl));

    const propHeader = `${module.toLowerCase()}header`;
    const propText = `${module}Text`;
    const form: Record<string, string | number> = {
      secretKey: getSecretKey(response.body),
      mod: module,
      preferencesform: 1,
      submit: 'Sichern'
    };
    form[propHeader] = options.heading || ' ';
    form[propText] = options.content || '';

    return await this.delayed(this.got.post(moduleUrl, { form }));
  } catch (err) {
    handleError(`Error while updating freetext module "${module}" of "${alias}"`, err, cThrowAndExit);
  }
}

export async function getModuleSkins(this: Twoday, alias: string, module: string): Promise<tModuleSkins> {
  try {
    checkLoggedIn(this);

    let response = await this.delayed(
      this.got.get(`${this.getAliasDomain(alias)}/modules/preferences?mod=${module}`)
    );
    let $ = cheerio.load(response.body);
    const heading = $('input[type=text]').eq(0).attr('value')!;

    response = await this.delayed(this.got.get(`${this.getAliasDomain(alias)}/modules/skins?mod=${module}`));
    $ = cheerio.load(response.body);
    const skins = $('.skin > a')
      .map((_i, el) => ({ name: el.attribs.name, url: el.attribs.href }))
      .get();

    return { heading, skins };
  } catch (err) {
    handleError(`Error while reading freetext module "${module}" of "${alias}"`, err, cThrowAndExit);
  }
}
