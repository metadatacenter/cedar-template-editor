'use strict';

define(['angular', 'angularMocks', 'cedar/template-editor/service/string-utils.service'], function () {
  describe('Unicode display abbreviations', function () {
    beforeEach(module('cedar.templateEditor.service.stringUtilsService'));

    it('keeps joined emoji and accents intact in a shortened identifier', inject(function (StringUtilsService) {
      expect(StringUtilsService.getShortId('urn:prefix/abc👩‍💻é', 2)).toBe('...👩‍💻é');
      expect(StringUtilsService.getShortId('urn:prefix/abcdef', 3)).toBe('...def');
      expect(StringUtilsService.getShortId('urn:codes/Not%20Hispanic%20or%20Latino')).toBe('Not Hispanic or Latino');
      expect(StringUtilsService.getShortId('urn:codes/N%2FA%20%231')).toBe('N/A #1');
      expect(StringUtilsService.getShortId('urn:codes/100%')).toBe('100%');
    }));

    it('keeps a wordless Unicode prefix instead of dropping it', inject(function (StringUtilsService) {
      expect(StringUtilsService.getShortText('👩‍💻👩‍💻👩‍💻', 2, '...', '')).toBe('👩‍💻👩‍💻...');
      expect(StringUtilsService.getShortText('alpha beta gamma', 11, '...', '')).toBe('alpha beta...');
    }));
  });
});
