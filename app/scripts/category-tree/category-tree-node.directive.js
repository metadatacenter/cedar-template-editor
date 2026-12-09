'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.categoryTree.categoryTreeNodeDirective', [])
      .directive('categoryTreeNode', categoryTreeNodeDirective);


  categoryTreeNodeDirective.$inject = ['$interpolate', '$compile', 'categoryTreeHelper'];

  function categoryTreeNodeDirective($interpolate, $compile, categoryTreeHelper) {

    return {
      scope   : {
        child: '=',
        callback: '='
      },
      restrict: 'E',

      link: function (scope, element) {
        var treeNode = {
          init: function () {
            scope.$watch('child.isExpanded', this.toggle.bind(this));
          },

          expand: function () {
            this.domId = 'document-children-' + Math.floor(Math.random() * 10000);
            scope.helper = categoryTreeHelper;

            var template = '<category-tree id="{{ childrenId }}" category="child" helper="helper" callback="callback"></category-tree>';
            var html = $interpolate(template)({childrenId: this.domId});
            var childrenElement = $compile(html)(scope);

            element.append(childrenElement);
          },

          collapse: function () {
            $('#' + this.domId).remove();
          },

          toggle: function (shouldExpand) {
            if (shouldExpand) {
              this.expand();
            } else {
              this.collapse();
            }
          }
        };

        treeNode.init();
      }
    };

  }

})
;
