'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.service.stagingService', [])
      .service('StagingService', StagingService);

  StagingService.$inject = ["$rootScope", "$document", "TemplateElementService", "TemplateFieldService",
                            "DataManipulationService",'schemaService',
                            "UIUtilService",
                            "ClientSideValidationService", "UIMessageService", "FieldTypeService", "$timeout",
                            "AuthorizedBackendService", "DataTemplateService",
                            "CONST"];

  function StagingService($rootScope, $document, TemplateElementService, TemplateFieldService,
                          DataManipulationService,schemaService, UIUtilService,
                          ClientSideValidationService, UIMessageService, FieldTypeService, $timeout,
                          AuthorizedBackendService, DataTemplateService, CONST) {

    var dms = DataManipulationService;
    var service = {
      serviceId        : "StagingService",
      pageId           : null,
      stagingObjectType: CONST.stagingObject.NONE
    };

    service.configure = function (pageId) {
      this.pageId = pageId;
      this.stagingObjectType = CONST.stagingObject.NONE;
      this.updateStatus();
    };

    service.addField = function () {
      this.stagingObjectType = CONST.stagingObject.FIELD;
      this.updateStatus();
    };

    service.addElement = function () {
      this.stagingObjectType = CONST.stagingObject.ELEMENT;
      this.updateStatus();
    };

    service.removeObject = function () {
      this.stagingObjectType = CONST.stagingObject.NONE;
      this.updateStatus();
    };

    service.moveIntoPlace = function () {
      this.stagingObjectType = CONST.stagingObject.NONE;
      this.updateStatus();
    };

    service.resetPage = function () {
      this.stagingObjectType = CONST.stagingObject.NONE;
      this.updateStatus();
    };

    service.isEmpty = function () {
      return this.stagingObjectType === CONST.stagingObject.NONE;
    };

    service.updateStatus = function () {
      $rootScope.stagingVisible = (this.stagingObjectType !== CONST.stagingObject.NONE);
    };

    service.addElementWithId = function ($scope, elementId) {
      $scope.staging = {};
      $scope.previewForm = {};

      AuthorizedBackendService.doCall(
          TemplateElementService.getTemplateElement(elementId),
          function (response) {
            var newElement = response.data;
            newElement.minItems = 0;
            newElement.maxItems = 1;
            $scope.staging[newElement['@id']] = newElement;
            $timeout(function () {
              var title = DataManipulationService.getTitle(newElement);
              var fieldName = DataManipulationService.getFieldName(title);
              $scope.previewForm.properties = {};
              $scope.previewForm.properties[fieldName] = newElement;
            });
          },
          function (err) {
            UIMessageService.showBackendError('SERVER.ELEMENT.load.error', err);
          }
      );
    };

    service.addFieldToForm = function (form, fieldType, firstClassField, divId, callback) {

      var field = DataManipulationService.generateField(fieldType, firstClassField);
      UIUtilService.setSelected(field);

      if (schemaService.isCheckboxListRadioType(fieldType)) {
        if (fieldType === 'checkbox') {
          field.items._valueConstraints.multipleChoice = true;
          field.items._valueConstraints.literals = [
            {
              "label": ""
            }
          ];
        }
        else {
          field._valueConstraints.multipleChoice = false;
          field._valueConstraints.literals = [
            {
              "label": ""
            }
          ];
        }
      }

      var fieldName = DataManipulationService.generateGUID();

      // A new child has no property identity yet. The repository assigns its
      // @context mapping when the schema is stored; the Designer only supplies
      // one when the author explicitly chooses a vocabulary property.

      if (!DataManipulationService.firstClassField(form, field)) {
        schemaService.cardinalizeField(field);
      }

      form.properties[fieldName] = field;

      if (!schemaService.isStaticField(field) && !schemaService.isAttributeValueType(field)) {
        form = DataManipulationService.addKeyToRequired(form, fieldName);
      }

      form._ui.order = form._ui.order || [];
      form._ui.order.push(fieldName);

      form._ui.propertyLabels = form._ui.propertyLabels || {};
      form._ui.propertyLabels[fieldName] = "Untitled";
      form._ui.propertyDescriptions = form._ui.propertyDescriptions || {};
      form._ui.propertyDescriptions[fieldName] = "Help Text";

      DataManipulationService.addDomIdIfNotPresent(field, divId);
      callback(field);

      DataManipulationService.updateAdditionalProperties(form);

      return field;
    };

    service.addElementToForm = function (form, elementId, divId, callback) {
      AuthorizedBackendService.doCall(
          TemplateElementService.getTemplateElement(elementId),
          function (response) {
            var clonedElement = response.data;
            UIUtilService.setSelected(clonedElement);

            var title = DataManipulationService.getTitle(clonedElement);
            var description = DataManipulationService.getDescription(clonedElement);
            var elName = DataManipulationService.getFieldName(title);
            elName = DataManipulationService.getAcceptableKey(form.properties, elName);

            schemaService.cardinalizeField(clonedElement);

            form.properties[elName] = clonedElement;

            form = DataManipulationService.addKeyToRequired(form, elName);

            form._ui.order = form._ui.order || [];
            form._ui.order.push(elName);

            form._ui.propertyLabels = form._ui.propertyLabels || {};
            form._ui.propertyLabels[elName] = title;
            form._ui.propertyDescriptions = form._ui.propertyDescriptions || {};
            form._ui.propertyDescriptions[elName] = description;


            DataManipulationService.addDomIdIfNotPresent(clonedElement, divId);
            callback(clonedElement);


          },
          function (err) {
            UIMessageService.showBackendError('SERVER.ELEMENT.load.error', err);
          }
      );
    };

    service.addStandAloneFieldToForm = function (form, elementId, divId, callback) {

      AuthorizedBackendService.doCall(
          TemplateFieldService.getTemplateField(elementId),
          function (response) {
            var clonedElement = response.data;
            UIUtilService.setSelected(clonedElement);

            var title = DataManipulationService.getTitle(clonedElement);
            var description = DataManipulationService.getDescription(clonedElement);
            var elName = DataManipulationService.getFieldName(title);
            elName = DataManipulationService.getAcceptableKey(form.properties, elName);

            if (dms.isCheckboxType(clonedElement) || dms.isListMultiAnswerType(clonedElement) ) {
              clonedElement.minItems = 1;
            }
            schemaService.cardinalizeField(clonedElement);

            form.properties[elName] = clonedElement;

            // Add field to the form.required array if it's not static. This is a
            // field, whatever the parameter is called, and the same rule applies
            // to it as to one created here rather than picked: a static field
            // renders and holds nothing, so it is not a property of an instance
            // and no instance can supply it. The two paths that create a field
            // inline have always checked; this one, added later, never did, and
            // a template that named a static field here could not accept an
            // instance from any editor.
            if (!schemaService.isStaticField(clonedElement) && !schemaService.isAttributeValueType(clonedElement)) {
              form = DataManipulationService.addKeyToRequired(form, elName);
            }

            form._ui.order = form._ui.order || [];
            form._ui.order.push(elName);

            form._ui.propertyLabels = form._ui.propertyLabels || {};
            form._ui.propertyLabels[elName] = title;
            form._ui.propertyDescriptions = form._ui.propertyDescriptions || {};
            form._ui.propertyDescriptions[elName] = description;



            DataManipulationService.addDomIdIfNotPresent(clonedElement, divId);
            callback(clonedElement);


          },
          function (err) {
            UIMessageService.showBackendError('SERVER.ELEMENT.load.error', err);
          }
      );
    };

    service.addClonedElementToForm = function (form, elementId, clonedElement, divId, callback) {

      UIUtilService.setSelected(clonedElement);

      var title = DataManipulationService.getTitle(clonedElement);
      var description = DataManipulationService.getDescription(clonedElement);
      var elName = DataManipulationService.getFieldName(title);
      elName = DataManipulationService.getAcceptableKey(form.properties, elName);

      schemaService.cardinalizeField(clonedElement);

      form.properties[elName] = clonedElement;

      form = DataManipulationService.addKeyToRequired(form, elName);

      form._ui.order = form._ui.order || [];
      form._ui.order.push(elName);

      form._ui.propertyLabels = form._ui.propertyLabels || {};
      form._ui.propertyLabels[elName] = title;
      form._ui.propertyDescriptions = form._ui.propertyDescriptions || {};
      form._ui.propertyDescriptions[elName] = description;


      DataManipulationService.addDomIdIfNotPresent(clonedElement, divId);
      callback(clonedElement);

      return clonedElement;

    };

    service.addFieldToElement = function (element, fieldType) {
      var field = DataManipulationService.generateField(fieldType);
      UIUtilService.setSelected(field);

      if (schemaService.isCheckboxListRadioType(fieldType)) {
        if (fieldType === 'checkbox') {
          field.items._valueConstraints.multipleChoice = true;
          field.items._valueConstraints.literals = [
            {
              "label": ""
            }
          ];
        }
        else {
          field._valueConstraints.multipleChoice = false;
          field._valueConstraints.literals = [
            {
              "label": ""
            }
          ];
        }
      }

      var fieldName = DataManipulationService.generateGUID();

      schemaService.cardinalizeField(field);

      element.properties[fieldName] = field;

      if (!DataManipulationService.isStaticField(field) && !schemaService.isAttributeValueType(field)) {
        element = DataManipulationService.addKeyToRequired(element, fieldName);
      }

      element._ui.order.push(fieldName);

      element._ui.propertyLabels = element._ui.propertyLabels || {};
      element._ui.propertyLabels[fieldName] = "Untitled";
      element._ui.propertyDescriptions = element._ui.propertyDescriptions || {};
      element._ui.propertyDescriptions[fieldName] = "Help Text";

      DataManipulationService.updateAdditionalProperties(element);

      return field;
    };

    // add a field to a firstClassField container
    service.addFieldToField = function (fieldType) {

      var field = DataManipulationService.generateField(fieldType, true);
      UIUtilService.setSelected(field);

      if (schemaService.isCheckboxListRadioType(fieldType)) {

        field._valueConstraints.multipleChoice = false;
        field._valueConstraints.literals = [
          {
            "label": ""
          }
        ];
      }

      if (schemaService.isCheckboxType(field)) {
        field._valueConstraints.multipleChoice = true;
      }

      return field;
    };

    return service;
  }

});
