'use strict';

define([
  'angular',
  'angularMocks',
  'cedar/template-editor/form/with-floating-label.directive'
], function () {

  describe('Floating label:', function () {
    var scope, wrapper;

    beforeEach(module('cedar.templateEditor.form.withFloatingLabelDirective'));

    beforeEach(inject(function ($compile, $rootScope) {
      scope = $rootScope.$new();
      scope.text = 'GENERIC.Name';
      wrapper = $compile('<div><input placeholder="{{text}}" with-floating-label></div>')(scope);
      scope.$digest();
    }));

    function label() {
      return wrapper.find('div').text();
    }

    it('shows the placeholder and takes it off the input', function () {
      expect(label()).toBe('GENERIC.Name');
      expect(wrapper.find('input').attr('placeholder')).toBeUndefined();
    });

    it('follows a translation that arrives after the label is drawn', function () {
      scope.text = 'Name';
      scope.$digest();
      expect(label()).toBe('Name');
      expect(wrapper.find('div').length).toBe(1);
      expect(wrapper.find('input').attr('placeholder')).toBeUndefined();
    });

    it('shows markup in a placeholder as text', function () {
      scope.text = '<b>Name</b>';
      scope.$digest();
      expect(label()).toBe('<b>Name</b>');
      expect(wrapper.find('b').length).toBe(0);
    });
  });
});
