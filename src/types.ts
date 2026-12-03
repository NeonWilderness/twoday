export type tPlatform = 'dev' | 'prod';
export type tResType = 'files' | 'images';

export interface tUserOptions {
  delay?: number;
  agreedVersion?: string;
  silent?: boolean;
}
export type tMemberType = 'Owner' | 'Administrator' | 'Contentmanager' | 'Contributor' | 'Subscriber';
export interface tMember {
  alias: string;
  role: tMemberType;
  url: string;
  member: string;
}
export interface tIsValidHoptype {
  valid: boolean;
  prototype: string;
  name: string;
}
export interface tIsModifiedSkin extends tIsValidHoptype {
  isModified: boolean;
  url: string;
}
export interface tTopicUrl {
  name: string;
  url: string;
}
export interface tSkin {
  name: string;
  url: string;
}
export interface tModifiedSkin extends tSkin {
  modified: string;
  modifier: string;
}
export interface tSkinEnriched extends tSkin {
  secretKey: string;
  action: string;
  key: string;
  skinset: string;
  module: string;
  title: string;
  description: string;
  skin: string;
  save: string;
}
export interface tSkinOptions {
  name?: string;
  title?: string;
  description?: string;
  skin?: string;
  diff?: boolean;
}
export interface tDiffResult {
  itemChanged: number;
  text: string;
  diffs: string;
}
export interface tDiffResults {
  skinName: string;
  skinChanged: boolean;
  results: tDiffResult[];
}
export interface tResourceInfo {
  name: string;
  mime: string;
  url: string;
}
export type tFileID = string;
export interface tFileInfo {
  name: string;
  path: string;
  description: string;
}
export type tImageID = string;
export type tResizeTo = 'max' | 'crop' | 'scale' | 'exact' | 'no';
export interface tImageInfo {
  alias?: string;
  path?: string;
  url?: string;
  alttext?: string;
  addToTopic?: string;
  topic?: string;
  resizeto?: tResizeTo;
  width?: string;
  height?: string;
  layout?: string;
}
export interface tLayoutInfo {
  name: string;
  path: string;
}
export interface tLayoutData {
  activeLayoutUrl: string;
  activeLayoutName: string;
  layoutNames: string[];
}
export type tStoryID = string | number;
export type tStoryAction = 'save' | 'publish';
export interface tStoryKeys {
  id: string;
  niceurl: string;
}
export interface tStoryInfo {
  title?: string;
  body?: string;
  id?: tStoryID;
  niceurl?: string;
  topic?: string;
  publish?: string;
  action?: tStoryAction;
  event?: 'create' | 'update';
}
export interface tStoryListItem {
  id: string;
  createDate: string;
  title: string;
}
export interface tStoryList {
  fromPage: number;
  toPage: number;
  maxPage: number;
  stories: tStoryListItem[];
  total: number;
}
export type tAlienVersion = string | 'N/A';
export interface tAliasInfo {
  creator: string;
  createDate: string;
  stories: number;
  comments: number;
  images: number;
  files: number;
  diskUsage: number;
  usedKB: number;
  trustedSite: boolean;
}

export interface tSidebar {
  sidebar01: string[];
  sidebar02: string[];
}

export interface tFreetext {
  heading: string;
  content: string;
}

export interface tModuleSkins {
  heading: string;
  skins: tSkin[];
}

export interface tSysMgrUser {
  username: string;
  url: string;
}
