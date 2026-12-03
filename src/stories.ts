/**
 * Stories: list, read, create and update stories, story topics, nice urls
 */
import { strict as assert } from 'node:assert';
import * as cheerio from 'cheerio';
import type { Twoday } from './index.js';
import { checkLoggedIn, cThrowAndExit, getSecretKey, handleError } from './internal.js';
import type { tStoryID, tStoryInfo, tStoryKeys, tStoryList, tStoryListItem, tTopicUrl } from './types.js';

function validateStory(td: Twoday, story: tStoryInfo): void {
  assert.ok(typeof story === 'object', new Error('Story param must be an object!'));
  assert.ok(
    Object.keys(story).filter(
      key => !['title', 'niceurl', 'body', 'id', 'topic', 'publish', 'action', 'event'].includes(key)
    ).length === 0,
    new Error('Invalid story param key!')
  );
  if (story.event === 'create') {
    // new story
    assert.ok(story.title, new Error('Story title must not be empty on create!'));
    story.niceurl = td.getNiceUrl(story.niceurl ? story.niceurl : story.title);
  } else {
    // update existing story
    assert.ok(story.niceurl || story.id, new Error('Story must have niceurl or id on update!'));
  }

  if (!story.action) story.action = 'save';
  else if (!['save', 'publish'].includes(story.action))
    handleError('Story action param must be "save" or "publish".', null, cThrowAndExit);
}

function getStoryParams(data: string) {
  const $ = cheerio.load(data);
  return {
    secretKey: $('[name="secretKey"]').val() as string,
    content_title: $('[name="content_title"]').val() as string,
    modNiceUrls_urlid: $('[name="modNiceUrls_urlid"]').val() as string,
    content_text: $('[name="content_text"]').val() as string,
    addToFront: $('[name="addToFront"]').val() as string,
    addToTopic: $('[name="addToTopic"]').val() as string,
    editableby: $('[name="editableby"]').val() as string,
    discussions: $('[name="discussions"]').val() as string,
    createtime: $('[name="createtime"]').val() as string
  };
}

export function getNiceUrl(this: Twoday, url: string): string {
  url = url.toLowerCase();
  url = url.replace(/ü/g, 'ue');
  url = url.replace(/ä/g, 'ae');
  url = url.replace(/ö/g, 'oe');
  url = url.replace(/ß/g, 'ss');
  url = url.replace(/[^a-z0-9 -]/g, '');
  url = url.replace(/\s/g, '-');
  url = url.replace(/-+/g, '-');
  // max 70 Chars
  url = url.substring(0, 70);
  // remove - from start and end of String because not very nice
  url = url.replace(/^-/, '');
  url = url.replace(/-$/, '');
  return url;
}

export async function listStories(this: Twoday, alias: string, fromPage = 0, toPage?: number): Promise<tStoryList> {
  try {
    const info = await this.getInfo(alias);
    const maxPage = Math.floor(info.stories / 20);
    if (typeof toPage === 'undefined' || toPage > maxPage) toPage = maxPage;
    if (fromPage > toPage) throw new Error(`fromPage (=${fromPage}) must not be greater than toPage (=${toPage})`);
    const storiesPageUrl = `${this.getAliasDomain(alias)}/stories/?page=`;

    let stories: tStoryListItem[] = [];
    for (let i = fromPage; i <= toPage; i++) {
      const response = await this.delayed(this.got.get(`${storiesPageUrl}${i}`));
      const $ = cheerio.load(response.body);

      $('tbody').each((_index, el) => {
        let $el = $(el);
        let title = $el.find('tr>td>b').text().trim();
        let leftColText = $el.find('td.leftCol').text().trim();
        let id = leftColText.match(/story id="(\d*)"/)![1];
        let createDate = leftColText.split('\n')[2].slice(-16);
        stories.push({ id, createDate, title });
      });
    }
    return { fromPage, toPage, maxPage, stories, total: info.stories };
  } catch (err) {
    handleError(`Error while getting story list of "${alias}"`, err, cThrowAndExit);
  }
}

export async function getStory(this: Twoday, alias: string, id: tStoryID) {
  try {
    const storyUrl = `${this.getAliasDomain(alias)}/stories/${id}`;
    return await this.delayed(this.got.get(storyUrl));
  } catch (err) {
    return null;
  }
}

export async function hasStory(this: Twoday, alias: string, id: tStoryID): Promise<boolean> {
  const response = await this.getStory(alias, id);
  return !!response;
}

export async function createStory(this: Twoday, alias: string, story: tStoryInfo): Promise<tStoryKeys> {
  try {
    checkLoggedIn(this);

    story.event = 'create';
    validateStory(this, story);

    const storyCreateUrl = `${this.getAliasDomain(alias)}/stories/create`;
    let response = await this.delayed(this.got.get(storyCreateUrl));

    const form: Record<string, string | boolean> = {
      secretKey: getSecretKey(response.body),
      content_title: story.title!,
      modNiceUrls_urlid: story.niceurl!,
      content_text: story.body || '<p>Hello World!</p>',
      addToFront: '1',
      checkbox_addToFront: 'addToFront',
      addToTopic: '',
      topic: story.topic || '',
      editableby: '0',
      discussions: '1',
      checkbox_discussions: 'discussions',
      createtime: story.publish || ''
    };
    form[story.action!] = true; // save || publish

    response = await this.delayed(this.got.post(storyCreateUrl, { form }));
    const $ = cheerio.load(response.body);
    const newStoryID = $('.leftCol')
      .eq(0)
      .text()
      .match(/story id="(\d+)"/)![1];

    if (!this.silent)
      console.log(
        `Story "${alias}/${story.niceurl}" (id ${newStoryID}) successfully created (statusCode=${response.statusCode}).`
      );
    return { id: newStoryID, niceurl: story.niceurl! };
  } catch (err) {
    handleError(`Error while creating story "${alias}/${story.niceurl}"`, err, cThrowAndExit);
  }
}

export async function updateStory(this: Twoday, alias: string, story: tStoryInfo) {
  const storyID = story.id || story.niceurl;
  try {
    checkLoggedIn(this);

    story.event = 'update';
    validateStory(this, story);

    const storyEditUrl = `${this.getAliasDomain(alias)}/stories/${storyID}/edit`;
    let response = await this.delayed(this.got.get(storyEditUrl));
    const params = getStoryParams(response.body);

    const form: Record<string, string | boolean> = {
      secretKey: params.secretKey,
      content_title: story.title || params.content_title,
      modNiceUrls_urlid: story.niceurl || params.modNiceUrls_urlid,
      content_text: story.body || params.content_text,
      addToFront: params.addToFront,
      checkbox_addToFront: 'addToFront',
      addToTopic: params.addToTopic,
      topic: story.topic || '',
      editableby: params.editableby,
      discussions: params.discussions,
      checkbox_discussions: 'discussions',
      createtime: story.publish || params.createtime
    };
    form[story.action!] = true; // save || publish

    response = await this.delayed(this.got.post(storyEditUrl, { form }));

    if (!this.silent)
      console.log(`Story "${alias}/${storyID}" successfully updated (statusCode=${response.statusCode}).`);
    return response;
  } catch (err) {
    handleError(`Error while updating story "${alias}/${storyID}"`, err, cThrowAndExit);
  }
}

export async function getStoryTopics(this: Twoday, alias: string): Promise<tTopicUrl[]> {
  try {
    const storyTopicsUrl = `${this.getAliasDomain(alias)}/topics`;
    const response = await this.delayed(this.got.get(storyTopicsUrl));

    const $ = cheerio.load(response.body);
    return $('.listItem td>a')
      .map((_i, el) => {
        let $el = $(el);
        return { name: $el.text(), url: $el.attr('href')! };
      })
      .get();
  } catch (err) {
    handleError(`Error while reading story topics of "${alias}"`, err, cThrowAndExit);
  }
}
