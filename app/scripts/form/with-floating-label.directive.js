'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.form.withFloatingLabelDirective', [])
      .directive('withFloatingLabel', withFloatingLabelDirective);

  // TODO: refactor to cedarWithFloatingLabel <cedar-with-floating-label>

  withFloatingLabelDirective.$inject = [];

  function withFloatingLabelDirective() {

    return {
      restrict: 'A',
      link    : function ($scope, $element, attrs) {
        var label = angular.element('<div class="floating-label"></div>');
        label.text(attrs.placeholder || '');

        //append floating label template
        $element.after(label);

        // The placeholder can change after the label is drawn. A translated one holds its key until
        // the translations arrive, so the label follows it.
        attrs.$observe('placeholder', function (placeholder) {
          label.text(placeholder || '');
          //remove placeholder after set by Angular binding
          $element.removeAttr('placeholder');
        });

        $scope.$watch(function () {
          if ($element.val().toString().length < 1) {
            $element.addClass('empty');
          } else {
            $element.removeClass('empty');
          }
        });
      }
    };
  }

});

