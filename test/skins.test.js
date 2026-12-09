import { Twoday } from '../dist/index.js';
import dotenvSafe from 'dotenv-safe';
dotenvSafe.config();

const td = new Twoday('dev', { silent: true });
const alias = 'neonwilderness';

describe('Can work with Twoday skins', () => {
  it('should exit when login is missing', async () => {
    const mockExit = vi.spyOn(process, 'exit').mockImplementation(() => {});
    await td.getModifiedSkins(alias);
    expect(mockExit).toHaveBeenCalledWith(1);
    mockExit.mockRestore();
  });

  it('should return a modified skins array', () => {
    return td
      .login()
      .then(() => td.getModifiedSkins(alias))
      .then(skins => {
        expect(Array.isArray(skins)).toBeTruthy();
        expect(skins.length).toBeTruthy();
        let keys = Object.keys(skins[0]);
        expect(keys).toHaveLength(4);
        expect(keys).toContain('url');
        expect(keys).toContain('name');
        expect(keys).toContain('modified');
        expect(keys).toContain('modifier');
        expect(skins[0].modified).toBe('27.02.2026 16:59');
        expect(skins[0].modifier).toBe('NeonWilderness');
      });
  });

  it('should detect a modified skin', () => {
    return td
      .login()
      .then(() => td.isModifiedSkin(alias, 'Site.page'))
      .then(result => {
        expect(typeof result).toBe('object');
        expect(result).toHaveProperty('isModified', true);
        expect(result).toHaveProperty('valid', true);
        expect(result).toHaveProperty('prototype', 'Site');
        expect(result).toHaveProperty('name', 'page');
      });
  });

  it('should detect an unmodified skin', () => {
    return td
      .login()
      .then(() => td.isModifiedSkin(alias, 'Story.notModified'))
      .then(result => {
        expect(typeof result).toBe('object');
        expect(result).toHaveProperty('isModified', false);
        expect(result).toHaveProperty('valid', true);
        expect(result).toHaveProperty('prototype', 'Story');
        expect(result).toHaveProperty('name', 'notModified');
      });
  });

  it('should detect a valid hoptype', () => {
    return td.isValidHoptype('site.something').then(result => {
      expect(typeof result).toBe('object');
      expect(result).toHaveProperty('valid', true);
      expect(result).toHaveProperty('prototype', 'Site');
      expect(result).toHaveProperty('name', 'something');
    });
  });

  it('should understand an uppercase hoptype', () => {
    return td.isValidHoptype('StOrY.display').then(result => {
      expect(typeof result).toBe('object');
      expect(result).toHaveProperty('valid', true);
      expect(result).toHaveProperty('prototype', 'Story');
      expect(result).toHaveProperty('name', 'display');
    });
  });

  it('should detect an invalid hoptype', () => {
    return td.isValidHoptype('xxx.wrongHopType').then(result => {
      expect(typeof result).toBe('object');
      expect(result).toHaveProperty('valid', false);
      expect(result).toHaveProperty('prototype', 'xxx');
      expect(result).toHaveProperty('name', 'wrongHopType');
    });
  });

  it('should return skin data via GET', () => {
    return td
      .login()
      .then(() => td.getModifiedSkins('neonwilderness'))
      .then(skins => td.getSkin(skins[skins.length - 1]))
      .then(data => {
        expect(typeof data).toBe('object');
        expect(data).toHaveProperty('name');
        expect(data).toHaveProperty('url');
        expect(data).toHaveProperty('secretKey');
        expect(data).toHaveProperty('action');
        expect(data).toHaveProperty('key');
        expect(data).toHaveProperty('skinset');
        expect(data).toHaveProperty('module');
        expect(data).toHaveProperty('title');
        expect(data).toHaveProperty('description');
        expect(data).toHaveProperty('skin');
        // skin source must be readable in old (textarea) and new (code element) editor, else diffs crash
        expect(typeof data.skin).toBe('string');
        expect(data).toHaveProperty('save');
      });
  });

  it('should create and delete a new skin', () => {
    const rnd = Math.floor(Math.random() * 20);
    const skin = `Site.something${rnd.toString().padStart(2, '0')}`;
    return td
      .login()
      .then(() => td.createSkin(alias, skin))
      .then(() => td.isModifiedSkin(alias, skin))
      .then(result =>
        td.getSkin({
          name: result.name,
          url: result.url
        })
      )
      .then(data => {
        expect(data.title).toContain(skin);
        expect(data.description).toContain(skin);
        expect(data.skin).toContain('<!-- new skin filler text -->');
        return td.deleteSkin(alias, skin);
      })
      .then(() => td.isModifiedSkin(alias, skin))
      .then(result => expect(result.isModified).toBeFalsy());
  });

  it('should update and log diff an existing skin', () => {
    const skinName = 'Site.something08';
    return td.login().then(() =>
      td.updateSkin(alias, skinName, {
        description: `This is an updated test skin used by the twoday npm module (version ${td.version}).`,
        skin: '<div>An updated version is here.</div>',
        diff: true
      })
    );
  });

  it('should read a standard (not modified) skin', async () => {
    const skinName = 'Site.legalRefs';
    await td.login();
    const layoutUrl = await td.getActiveLayoutUrl('www');
    const skin = await td.getSkin({ name: skinName, url: `${layoutUrl}/skins/edit?key=Site.legalRefs` });
    console.log(skin.skin);
    expect(skin.skin).toBeTruthy();
  });
});
