/**
 * Main
 */
import { strict as assert } from 'node:assert';
import got, { type Got } from 'got';
import * as tough from 'tough-cookie';
import pkg from '../package.json';
import { attach } from './attach.js';
import { handleError } from './internal.js';
import type { tLayoutData, tUserOptions } from './types.js';

import * as helpers from './helpers.js';
import * as auth from './auth.js';
import * as skins from './skins.js';
import * as layout from './layout.js';
import * as files from './files.js';
import * as images from './images.js';
import * as stories from './stories.js';
import * as modules from './modules.js';
import * as special from './special.js';

export * from './types.js';

function getDomain(platform: string): string | undefined {
  switch (platform) {
    case 'dev':
      return '-test.net';
    case 'prod':
      return '.net';
    default:
      handleError(`Unknown platform code: "${platform}". Must be "dev" or "prod"!`);
  }
}

@attach(helpers, auth, skins, layout, files, images, stories, modules, special)
export class Twoday {
  platform: string;
  fullDomain: string;
  baseUrl: string;
  layout: Record<string, tLayoutData>;
  static: { alias: string | null; resType: string | null | undefined; url: string | null };
  delay: number;
  silent: boolean;
  version: string;
  cookieJar: tough.CookieJar;
  got: Got;
  validHoptypes?: string[];

  constructor(platform: string, userOptions: tUserOptions = {}) {
    const defaults = { delay: 100, agreedVersion: '20240210a', silent: false };
    const options = Object.assign({}, defaults, userOptions);
    assert.ok(typeof platform === 'string', new Error('Param "platform" must be a string!'));
    assert.ok(typeof options.agreedVersion === 'string', new Error('User option "agreedVersion" must be a string!'));
    assert.ok(typeof options.delay === 'number', new Error('User option "delay" must be a number!'));
    assert.ok(typeof options.silent === 'boolean', new Error('User option "silent" must be a boolean!'));

    this.platform = platform.toLowerCase(); // dev | prod
    this.fullDomain = `twoday${getDomain(this.platform)}`;
    this.baseUrl = `https://${this.fullDomain}`;
    this.layout = {};
    this.static = { alias: null, resType: null, url: null };
    this.delay = Math.abs(options.delay); // ms
    this.silent = options.silent; // true=no console messages
    this.version = pkg.version;

    const cookie = tough.Cookie;
    const content = cookie.parse(
      `agreed=${options.agreedVersion}; Domain=.${this.fullDomain}; Path=/; SameSite=None; Secure;`
    )!;
    this.cookieJar = new tough.CookieJar();
    this.cookieJar.setCookieSync(content, this.baseUrl);

    this.got = got.extend({
      allowGetBody: true,
      cookieJar: this.cookieJar,
      methodRewriting: false,
      prefixUrl: ''
    });
    if (!this.silent) console.log(`Twoday v${this.version} on ${this.platform}.`);
  }
}

type HelperMethods = typeof helpers;
type AuthMethods = typeof auth;
type SkinMethods = typeof skins;
type LayoutMethods = typeof layout;
type FileMethods = typeof files;
type ImageMethods = typeof images;
type StoryMethods = typeof stories;
type ModuleMethods = typeof modules;
type SpecialMethods = typeof special;

export interface Twoday
  extends HelperMethods,
    AuthMethods,
    SkinMethods,
    LayoutMethods,
    FileMethods,
    ImageMethods,
    StoryMethods,
    ModuleMethods,
    SpecialMethods {}
