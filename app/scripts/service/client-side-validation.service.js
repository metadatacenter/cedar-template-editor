'use strict';

define([
  'angular'
], function(angular) {
  angular.module('cedar.templateEditor.service.clientSideValidationService', [])
    .service('ClientSideValidationService', ClientSideValidationService);

  ClientSideValidationService.$inject = ['$translate','DataManipulationService','schemaService'];

  function ClientSideValidationService($translate, DataManipulationService,schemaService) {

    var service = {
      serviceId: "ClientSideValidationService"
    };

    service.checkFieldConditions = function (field) {
      var unmetConditions      = [],
      extraConditionInputs = ['checkbox', 'radio', 'list'];
      
      var title = schemaService.getTitle(field);
      var inputType = schemaService.getInputType(field);
      var literals = schemaService.getLiterals(field);


      if (!title || !title.length) {
        unmetConditions.push($translate.instant("VALIDATION.fieldTitleEmpty"));
      }

      if (extraConditionInputs.indexOf(inputType) !== -1) {
        var optionMessage = $translate.instant("VALIDATION.optionEmpty");
        angular.forEach(literals, function (value, index) {
          if (!value.label.length && unmetConditions.indexOf(optionMessage) == -1) {
            unmetConditions.push(optionMessage);
          }
        });
      }
      // Radio and list fields require at least two options.
      if ((inputType == 'radio' || inputType == 'list') && literals && (literals.length <= 1)) {
        unmetConditions.push($translate.instant("VALIDATION.multipleChoiceTooFew"));
      }
      return unmetConditions;
    };

    service.checkFieldCardinalityOptions = function (field) {
      var unmetConditions = [];
      var minItems = schemaService.getMinItems(field);
      var maxItems = schemaService.getMaxItems(field);

      if (minItems && maxItems &&
          parseInt(minItems) > parseInt(maxItems)) {
        unmetConditions.push($translate.instant('VALIDATION.minBiggerThanMax'));
      }

      return unmetConditions;
    };

    return service;
  };

});
