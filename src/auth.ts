/**
 * Auth: login/logout and the user's memberships
 */
import * as cheerio from 'cheerio';
import type { CheerioAPI } from 'cheerio';
import * as tough from 'tough-cookie';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, fetchItems, getSecretKey, handleError } from './internal.js';
import type { tMember, tMemberType } from './types.js';

export async function login(this: Twoday) {
  try {
    if (typeof process.env.USER === 'undefined' || typeof process.env.PASSWORD === 'undefined')
      handleError('Missing Twoday credentials in process.env.USER/PASSWORD', null, cThrowAndExit);

    const loginUrl = `${this.baseUrl}/members/login`;
    let response = await this.delayed(this.got.get(loginUrl));

    response = await this.delayed(
      this.got.post(loginUrl, {
        form: {
          secretKey: getSecretKey(response.body),
          popup: '',
          step: '',
          isuser: 1,
          name: process.env.USER,
          password: process.env.PASSWORD,
          remember: 1,
          login: 'Anmelden'
        }
      })
    );

    checkLoggedIn(this);
    if (!this.silent) console.log(`Login to ${this.fullDomain} successful (statusCode=${response.statusCode}).`);

    if (process.env.COOKIENAME) {
      const cookie = tough.Cookie;
      const addon = cookie.parse(
        `${process.env.COOKIENAME}=${process.env.COOKIEVALUE}; Domain=.${this.fullDomain}; Path=/; SameSite=None; Secure;`
      )!;
      this.cookieJar.setCookieSync(addon, this.baseUrl);
    }
    return response;
  } catch (err) {
    handleError(`${this.fullDomain} login failed`, err, cThrowAndExit);
  }
}

export async function logout(this: Twoday) {
  try {
    const response = await this.delayed(
      this.got.get('members/logout', {
        prefixUrl: this.baseUrl
      })
    );

    if (!this.silent) console.log(`Logout of ${this.fullDomain} successful (statusCode=${response.statusCode}).`);
    return response;
  } catch (err) {
    handleError(`${this.fullDomain} logout failed`);
  }
}

export async function getMemberships(this: Twoday): Promise<string[]> {
  try {
    checkLoggedIn(this);

    const response = await this.delayed(
      this.got.get('members/memberships', {
        prefixUrl: this.baseUrl
      })
    );

    const $ = cheerio.load(response.body);
    let adminBlogs: string[] = [];
    const aliasMatcher = new RegExp(`\\/\\/(.*?)\\.${this.fullDomain}`);
    $('.listItem').each((_index, el) => {
      let $el = $(el);
      let authLevel = $el
        .find('.listItemLeft')
        .text()
        .match(/Status: (.*)\s/)![1];
      if (authLevel === 'Owner' || authLevel === 'Administrator') {
        adminBlogs.push($el.find('.listItemRight a').eq(0).attr('href')!.match(aliasMatcher)![1]);
      }
    });

    return adminBlogs;
  } catch (err) {
    handleError('getMemberships failed', err, cThrowAndExit);
  }
}

export async function getMembers(this: Twoday, alias: string): Promise<tMember[]> {
  const returnMembers = ($$: CheerioAPI) =>
    $$('.listItemLeft')
      .map((_i, el) => {
        const $$el = $$(el);
        const role = $$el.find('span').eq(0).text().split(': ')[1] as tMemberType;
        const alias = $$el.find('h4').text();
        const url = this.fixURL($$el.find('p>a').attr('href') || '');
        const memberUrl = $$el.next().find('li:first>a').attr('href') || '';
        const member = memberUrl ? memberUrl.match(/members\/(\d+)/)![1] : '';
        return { alias, role, url, member };
      })
      .get();

  return await fetchItems(this, alias, 'members', returnMembers);
}
