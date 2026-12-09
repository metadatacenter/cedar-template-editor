'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.controlledTerm.classListDirective', [])
      .directive('classList', classListDirective);

  classListDirective.$inject = ["DataManipulationService","controlledTermDataService", "StringUtilsService"];

  /**
   * display a list of field types for the node
   *
   * @param DataManipulationService
   * @param controlledTermDataService
   * @param StringUtilsService
   * @returns {{restrict: string, scope: {field: string}, templateUrl: string, link: Function}}
   */
  function classListDirective( DataManipulationService, controlledTermDataService, StringUtilsService) {

    return {
      restrict: 'E',
      scope   : {
        field         : '=',
        viewType      : '=',
        dialogOpen    : '='
      },
      templateUrl     : 'scripts/controlled-term/class-list.directive.html',
      link    : function (scope, element, attrs) {

        scope.addedFieldKeys = [];
        scope.addedFields = new Map();
        scope.terms = null;

        // update terms when field changes
        scope.$watch("field", function(newValue, oldValue) {
          if (newValue !== undefined && Object.keys(newValue).length != 0) {
            var newTerms = DataManipulationService.getFieldControlledTerms(newValue);
            if (oldValue === undefined || newTerms !== scope.terms) {
              scope.getType();
            }
          }
        });

        // new class added
        scope.$on("field:controlledTermAdded", function (event,args) {
          if (args[1] == DataManipulationService.getId(scope.field)) {
            scope.getType();
          }

        });

        var setResponse = function (item, ontologyName, className) {
          // Get selected class details from the links.self endpoint provided.
          controlledTermDataService.getClassById(ontologyName, className).then(function (response) {
            scope.addedFields.set(item, response);
          });
        };

        scope.deleteFieldAddedItem = function (itemDataId) {
          DataManipulationService.deleteFieldControlledTerm(itemDataId, scope.field);
          scope.getType();
        };

        scope.getType = function() {
          // Stored values are Type IRIs rather than BioPortal URLs, so details are not fetched from BioPortal.
          scope.terms = DataManipulationService.getFieldControlledTerms(scope.field);
        };

        scope.getShortText = function (text, maxLength, finalString, emptyString) {
          return StringUtilsService.getShortText(text, maxLength, finalString, emptyString);
        };

        scope.getShortId = function (uri, maxLength) {
          return StringUtilsService.getShortId(uri, maxLength);
        };

        scope.getClassDescription = function (item) {
          var result = "";
          if (scope.addedFields && scope.addedFields.has(item)) {
            if (scope.addedFields.get(item).definitions && scope.addedFields.get(item).definitions.length > 0) {
              result = scope.addedFields.get(item).definitions[0];
            }
          }
          return result;
        };

        scope.getClassId = function (item) {
          var result = "";
          if (scope.addedFields && scope.addedFields.has(item)) {
            if (scope.addedFields.get(item).id) {
              result = scope.addedFields.get(item).id;
            }
          }
          return result;
        };

        scope.getPrefLabel = function (item) {
          var result = "";
          if (scope.addedFields && scope.addedFields.has(item)) {
            result = scope.addedFields.get(item).prefLabel;
          }
          return result;
        };

        scope.parseOntologyCode = function (source) {
          return DataManipulationService.parseOntologyCode(source);
        };

        scope.parseOntologyName = function (dataItemsId) {
          return DataManipulationService.parseOntologyName(dataItemsId);
        };

        // table or popup view
        scope.isTableView = function() {
          return scope.viewType && scope.viewType !== 'popup'
        }
      }
    }
  }
});

