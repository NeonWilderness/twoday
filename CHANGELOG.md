# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).


## [0.10.2]
### Fixed
- getSkin: read skin source from the new skin editor (code element) when the textarea is missing; normalize CRLF to LF
- Skin tests: expect capitalized hoptype names

## [0.10.1]
### Changed
- Adapt tests to new call pattern; change script load to compiled dist version

## [0.10.0]
### Changed
- Source converted to TypeScript and split into topic modules (helpers, auth, skins, layout, files, images, stories, modules, special)
- Package now ships ESM (dist/index.js) and CommonJS (dist/index.cjs) builds with generated type definitions; requires Node 20+
- Tests run on Vitest instead of Jest

## [0.8.0] - 2025-04-22
### Added
- Added new functions: isValidFreeTextModule, getModuleSkins
### Changed
- Updated type definitions
- Updated docs

## [0.7.1] - 2025-04-22
### Added
- Added new utility function: updateFreeTextModule
- Added related tests
- Added related documentation

## [0.7.0] - 2025-04-21
### Added
- Added new utility functions: getSidebarModules, getFreeTextModule, getModuleSkins
- Added related tests
- Added related documentation

## [0.6.4] - 2025-04-19
### Changed
- Bump diff to v9

## [0.6.3] - 2025-04-06
### Fixed
- Fix isModifiedSkin prototype comparison
### Changed
- Adapt layout tests

## [0.6.1] - 2025-03-18
### Fixed
- Fix internal checkLoggedIn function
### Added
- Add validateLayout check for image functions

## [0.6.0] - 2025-03-16
### Added
- Add missing *this* to createSkin call
- Add layout image functionality to listImages, hasImage, updateImage, deleteImage, createImage

## [0.5.7] - 2025-02-11
### Added
- Add sysmgr auth cookie if available
- Add getSysMgrUsers function and related test

## [0.5.5] - 2024-04-28
### Added
- Add membership id as a result property to getMembers function
- Adapt docs and tests

## [0.5.4] - 2024-03-02
### Fixed
- Check successful completion of login
- Fix readme

## [0.5.3] - 2024-02-25
### Fixed
- Use same agreedVersion again after DEV and PROD were re-synced

## [0.5.2] - 2024-02-10
### Fixed
- Fix temporary difference in agreedVersion DEV and PROD

## [0.5.1] - 2024-02-10
### Fixed
- Fixed miscellaneous typos

## [0.5.0] - 2024-02-10
### Changed
- Added param 'layout' to createImage to add image as a Twoday layout image

## [0.4.6] - 2024-01-07
### Changed
- Update types

## [0.4.5] - 2023-12-03
### Changed
- Use "files" param to reduce package payload

## [0.4.4] - 2023-11-15
### Changed
- DEV domain change from twoday-test.click to twoday-test.net
