/**
 * Special: sysmgr user search, alien version check, blog infos
 */
import * as cheerio from 'cheerio';
import type { CheerioAPI } from 'cheerio';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, fetchItems, getSecretKey, handleError } from './internal.js';
import type { tAliasInfo, tAlienVersion, tSysMgrUser } from './types.js';

export async function getSysMgrUsers(this: Twoday, pattern: string): Promise<tSysMgrUser[]> {
  const returnUsers = ($: CheerioAPI) => {
    return $('.sysmgrListitem')
      .toArray()
      .map(el => {
        const s = $(el).find('strong');
        const username = s.text();
        const a = s.find('a');
        const url = a.length ? a.attr('href')! : '';
        return { username, url };
      });
  };

  try {
    if (typeof process.env.COOKIENAME === 'undefined' || typeof process.env.COOKIEVALUE === 'undefined')
      handleError('Insufficient authorization', null, cThrowAndExit);

    const url = `${this.baseUrl}/manage/users`;
    let response = await this.delayed(this.got.get(url));

    response = await this.delayed(
      this.got.post(url, {
        form: {
          secretKey: getSecretKey(response.body),
          show: 'localUsers',
          sort: 'username',
          order: 'asc',
          column: 'username',
          keywordIsA: 'substring',
          keyword: pattern,
          search: 'Anzeigen'
        }
      })
    );

    return await fetchItems(this, 'www', 'manage/users', returnUsers);
  } catch (err) {
    handleError(`${this.fullDomain} sysmgr access failed`, err, cThrowAndExit);
  }
}

export async function checkUserAlienVersion(this: Twoday, alias: string): Promise<tAlienVersion | undefined> {
  try {
    const response = await this.delayed(this.got.get(`${this.getAliasDomain(alias)}`));
    const $ = cheerio.load(response.body);
    const el = $('body')[0];
    return el.attribs['data-version'] || 'N/A';
  } catch (err) {
    handleError(`Error while checking alien version of "${alias}"`, err);
  }
}

export async function getInfo(this: Twoday, alias: string): Promise<tAliasInfo> {
  const filter = {
    de: { m: /erstellt von (.*)/, s: ' am ' },
    en: { m: /created by (.*)/, s: ' on ' }
  };
  try {
    checkLoggedIn(this);

    const response = await this.delayed(this.got.get(`${this.getAliasDomain(alias)}/manage`));
    const $ = cheerio.load(response.body);

    const createInfo = $('.teaserbody p').eq(1).text().trim();
    const lang = createInfo.startsWith('erstellt') ? 'de' : 'en';
    const [creator, createDate] = createInfo.match(filter[lang].m)![1].split(filter[lang].s);

    const [stories, comments, images, files] = $('.teaserbody strong')
      .map((_i, el) => parseInt($(el).text()))
      .get();

    const diskUsageNumbers = $('.diskusage').eq(0).prev().text().trim().match(/(\d+)/g)!;

    const usedKB = Number(diskUsageNumbers[0]);

    const diskUsage =
      diskUsageNumbers.length === 2 ? Math.round((usedKB / Number(diskUsageNumbers[1])) * 1000) / 10 : 0;

    const trustedSite = diskUsage === 0;

    return {
      creator,
      createDate,
      stories,
      comments,
      images,
      files,
      diskUsage,
      usedKB,
      trustedSite
    };
  } catch (err) {
    handleError(`Error while getting infos of "${alias}"`, err, cThrowAndExit);
  }
}
