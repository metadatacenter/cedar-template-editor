'use strict';

define(['app', 'angular'], function (app) {

  describe('field.directive_test.js:', function () {

    var $rootScope;
    var $compile;
    var $controller; // responsible for instantiating controllers
    var $httpBackend;
    var $templateCache;
    var $fieldDirectiveScope;
    var DataManipulationService;
    var StagingService;
    var $timeout;
    var UrlService;
    var createdTemplate;
    var createdTemplateElement;
    var compiledDirective;
    var fieldId;

    var hiddenTabSelector = ".detail-options .hidden-tab";
    var cardinalityTabSelector = ".detail-options .cardinality-tab";
    var valuesTabSelector = ".detail-options .value-controlled-terms-tab";
    var requiredTabSelector = ".detail-options .required-tab";
    var cardinalityTabsSelector = ".cardinality-options .d-option";
    var multipleInstanceHiddenSelector = ".multiple-instance-cardinality.ng-hide";
    var inputTitleSelector = "input.field-title-definition";
    var inputHelpSelector = "input.field-description-definition";

    var appData = applicationData.getConfig();

    // Load the module that contains the templates that were loaded with html2js
    beforeEach(module('my.templates'));
    // Load other modules
    beforeEach(module(app.name));
    beforeEach(module('cedar.templateEditor.template.createTemplateController'));
    beforeEach(module('cedar.templateEditor.templateElement.createElementController'));
    beforeEach(module('cedar.templateEditor.form.fieldDirective'));
    beforeEach(module('cedar.templateEditor.service.stagingService'));
    beforeEach(module('cedar.templateEditor.service.dataManipulationService'));
    beforeEach(angular.mock.module(function ($provide) {
      $provide.service('UserService', function mockUserService() {
        var userHandler = null;
        var service = {serviceId: "UserService"};
        service.getToken = function () {
        };
        service.injectUserHandler = function (userHandler) {
        };
        service.updateOwnUser = function (instance) {
        };
        return service;
      });
    }));

    // Mock the controlledTermDirectiveControlled because we don't need it for these tests
    beforeEach(function () {
      module('cedar.templateEditor.controlledTerm.controlledTermDirectiveController',
          function ($provide, $controllerProvider) {
            $controllerProvider.register('controlledTermDirectiveController', function ($scope) {
              // empty controller
            });
          });
    });

    beforeEach(inject(
        function (_$rootScope_, _$compile_, _$controller_, _$httpBackend_, _$templateCache_, _$timeout_,
                  _DataManipulationService_,
                  _StagingService_,
                  _UrlService_) {
          $rootScope = _$rootScope_.$new(); // create new scope
          $compile = _$compile_;
          $timeout = _$timeout_;
          $controller = _$controller_;
          $httpBackend = _$httpBackend_;
          $templateCache = _$templateCache_;
          DataManipulationService = _DataManipulationService_;
          StagingService = _StagingService_;
          UrlService = _UrlService_;
        }));

    beforeEach(function () {
      httpData.init($httpBackend);
      httpData.getFile('resources/i18n/locale-en.json');
      httpData.getFile('img/plus.png');
      httpData.getUrl(UrlService.base(), 'messaging', '/messages/summary');
    });


    /* TESTS FOR FIELDS ADDED TO A TEMPLATE */
    describe('In a template,', function () {

      describe('a text field', function () {
        beforeEach(function () {
          addFieldToTemplate('textfield');
        });
        textfieldTests();

        it("should leave a new field's property IRI for the server to assign", function () {
          var fieldName = createdTemplate._ui.order[0];

          expect(createdTemplate.properties['@context'].properties[fieldName]).toBeUndefined();
        });

        it("should leave a new field's artifact ID for the server to assign", function () {
          expect($fieldDirectiveScope.field['@id']).toBeNull();
          expect(fieldId).toMatch(/^id/);

          var request = angular.copy(createdTemplate);
          DataManipulationService.stripTmps(request);
          var fieldName = request._ui.order[0];
          expect(request.properties[fieldName]['@id']).toBeNull();
          expect(request.properties[fieldName]._tmp).toBeUndefined();
        });

        it("should preserve an author-selected property IRI through rename and clear it explicitly", function () {
          var oldName = createdTemplate._ui.order[0];
          var selectedIri = 'http://example.org/selected-property';

          DataManipulationService.updateProperty(selectedIri, oldName, '', fieldId, createdTemplate);
          DataManipulationService.updateProperty(selectedIri, oldName, '', fieldId, createdTemplate);
          expect(createdTemplate.properties['@context'].required.filter(function (name) {
            return name === oldName;
          }).length).toBe(1);

          DataManipulationService.renameChildKey(createdTemplate, $fieldDirectiveScope.field, 'Renamed Field');
          expect(createdTemplate.properties['@context'].properties['Renamed Field'].enum[0]).toBe(selectedIri);
          expect(createdTemplate.properties['@context'].required.indexOf(oldName)).toBe(-1);
          expect(createdTemplate.properties['@context'].required.indexOf('Renamed Field')).not.toBe(-1);

          DataManipulationService.updateProperty('', 'Renamed Field', '', fieldId, createdTemplate);
          expect(createdTemplate.properties['@context'].properties['Renamed Field']).toBeUndefined();
          expect(createdTemplate.properties['@context'].required.indexOf('Renamed Field')).toBe(-1);
        });
      });


      describe('an attribute-value field', function () {

        beforeEach(function () {
          addFieldToTemplate('attribute-value');
        });
        attributeValueTests();
      });

      describe('a checkbox field', function () {
        beforeEach(function () {
          addFieldToTemplate('checkbox');
        });
        checkboxTests();
      });

      describe('a list field', function () {
        beforeEach(function () {
          addFieldToTemplate('list');
        });
        listTests();
      });

    });


    /* TESTS FOR FIELDS ADDED TO A TEMPLATE ELEMENT */
    describe('In a template element,', function () {

      describe('a text field', function () {
        beforeEach(function () {
          addFieldToTemplateElement('textfield');
        });
        textfieldTests();

        it("should leave a new nested field's property IRI for the server to assign", function () {
          var fieldName = createdTemplateElement._ui.order[0];

          expect(createdTemplateElement.properties['@context'].properties[fieldName]).toBeUndefined();
        });

        it("should leave a new nested field's artifact ID for the server to assign", function () {
          expect($fieldDirectiveScope.field['@id']).toBeNull();
          expect(fieldId).toMatch(/^id/);
        });
      });


      describe('an attribute-value field', function () {

        beforeEach(function () {
          addFieldToTemplate('attribute-value');
        });
        attributeValueTests();
      });

      describe('a checkbox field', function () {
        beforeEach(function () {
          addFieldToTemplateElement('checkbox');
        });
        checkboxTests();
      });

      describe('a list field', function () {
        beforeEach(function () {
          addFieldToTemplateElement('list');
        });
        listTests();
      });
    });


    // Note that this functions have been defined as 'function declarations', so they are
    // loaded before any code is executed. The alternative would be to declare them as 'function expressions', which are
    // loaded only when the interpreter reaches them, but then they would have to be moved to the beginning of the file.
    function checkboxTests() {

      var addAnotherSelector = ".add-another";
      var checkBoxSelector = "input[id^='checkbox']";
      var unselectedOptionClass = 'ng-empty';
      var selectedOptionClass = 'ng-not-empty';

      it("should show only the correct tabs", function () {
        expect($(compiledDirective).find(cardinalityTabSelector).length).toBe(0);
        expect($(compiledDirective).find(hiddenTabSelector).length).toBe(0);
        expect($(compiledDirective).find(valuesTabSelector).length).toBe(0);
        expect($(compiledDirective).find(requiredTabSelector).length).toBe(1);
      });

      it("should have one option by default", function () {
        // Here, the $ symbol enables the use of jQuery's find method. By default Angular uses jqLite, which is limited
        // to find tag names. jQuery's find expressions are much more powerful
        expect($(compiledDirective).find(checkBoxSelector).length).toBe(1);
        // Check the template model
        expect(DataManipulationService.getLiterals($fieldDirectiveScope.field).length).toBe(1);
      });

      it("should add new options when clicking on 'Add another'", function () {
        // Add some additional options
        var newOptionsCount = 3;
        for (var i = 0; i < newOptionsCount; i++) {
          $(compiledDirective).find(addAnotherSelector).click();
        }
        expect($(compiledDirective).find(checkBoxSelector).length).toBe(newOptionsCount + 1);
        // Check the template model
        expect(DataManipulationService.getLiterals($fieldDirectiveScope.field).length).toBe(4);
      });

    };

    function listTests() {

      var addAnotherSelector = ".add-another";
      var defaultSelector = "input[id^='checkbox']";
      var singleSelectSelector = ".type-toggle.list .single-date";
      var multiSelectSelector = ".type-toggle.list .date-range";

      // Clicks the default box of each option listed, in a list of three options
      function clickDefaults(indexes) {
        while ($(compiledDirective).find(defaultSelector).length < 3) {
          $(compiledDirective).find(addAnotherSelector).click();
        }
        indexes.forEach(function (index) {
          $(compiledDirective).find(defaultSelector).get(index).click();
        });
      }

      // The positions of the options selected by default, in the model and on screen, which must agree
      function selectedDefaults() {
        var selected = [];
        DataManipulationService.getLiterals($fieldDirectiveScope.field).forEach(function (literal, index) {
          if (literal.selectedByDefault) selected.push(index);
          expect($(compiledDirective).find(defaultSelector).get(index).checked).toBe(!!literal.selectedByDefault);
        });
        return selected;
      }

      beforeEach(function () {
        $(compiledDirective).appendTo(document.body); // a detached checkbox fires no change event
      });

      afterEach(function () {
        $(compiledDirective).remove();
      });

      it("should keep only the last default chosen in a single-select list", function () {
        clickDefaults([0, 2]);
        expect(selectedDefaults()).toEqual([2]);
      });

      it("should allow a single-select list to have no default", function () {
        clickDefaults([1, 1]);
        expect(selectedDefaults()).toEqual([]);
      });

      it("should keep several defaults in a multi-select list", function () {
        $(compiledDirective).find(multiSelectSelector).click();
        clickDefaults([0, 2]);
        expect(selectedDefaults()).toEqual([0, 2]);
      });

      it("should keep the first default when a multi-select list becomes single-select", function () {
        $(compiledDirective).find(multiSelectSelector).click();
        clickDefaults([1, 2]);
        $(compiledDirective).find(singleSelectSelector).click();
        expect(selectedDefaults()).toEqual([1]);
      });
    }

    function textfieldTests() {

      var textfieldIcon = ".fa-font";
      var inputDefaultSelector = "input.field-default-definition";

      it("should show only the correct tabs", function () {
        expect($(compiledDirective).find(cardinalityTabSelector).length).toBe(1);
        expect($(compiledDirective).find(hiddenTabSelector).length).toBe(1);
        expect($(compiledDirective).find(valuesTabSelector).length).toBe(1);
        expect($(compiledDirective).find(requiredTabSelector).length).toBe(1);
      });

      it("should have the correct icon and two input fields", function () {
        expect($(compiledDirective).find(textfieldIcon).length).toBe(1);
        expect($(compiledDirective).find(inputTitleSelector).length).toBe(1);
        expect($(compiledDirective).find(inputHelpSelector).length).toBe(1);
      });

      it("should have the correct icon and three input fields", function () {
        expect($(compiledDirective).find(textfieldIcon).length).toBe(1);
        expect($(compiledDirective).find(inputTitleSelector).length).toBe(1);
        expect($(compiledDirective).find(inputHelpSelector).length).toBe(1);

        var elm = compiledDirective[0];

        var title = elm.querySelector(inputTitleSelector);
        var titleElm = angular.element(title);
        titleElm.triggerHandler('click');
        titleElm.val("my title");
        titleElm.triggerHandler('change');
        $timeout.flush();
        expect(DataManipulationService.getTitle($fieldDirectiveScope.field) === "my title");

        var description = elm.querySelector(inputHelpSelector);
        var descriptionElm = angular.element(description);
        descriptionElm.triggerHandler('click');
        descriptionElm.val("my description");
        descriptionElm.triggerHandler('change');
        $timeout.flush();
        expect(DataManipulationService.getDescription($fieldDirectiveScope.field) === "my description");

        var defaultElm = angular.element(elm.querySelector(inputDefaultSelector));
        defaultElm.triggerHandler('click');
        defaultElm.val("my default value");
        defaultElm.triggerHandler('change');
        expect($fieldDirectiveScope.field._valueConstraints.defaultValue === "my default value");
      });

      it("should be able to set multiple", function () {
        var elm = compiledDirective[0];

        // multiple instance is hidden
        expect(elm.querySelector(multipleInstanceHiddenSelector));

        var noElm = angular.element(elm.querySelectorAll(cardinalityTabsSelector)[2]);
        noElm.triggerHandler('click');
        var yesElm = angular.element(elm.querySelectorAll(cardinalityTabsSelector)[3]);
        yesElm.triggerHandler('click');

        // multiple instance is visible
        expect(elm.querySelector(multipleInstanceHiddenSelector == null));
      });
    }

    function attributeValueTests() {

      var attributeValueIcon = ".fa-plus-square";

      it("should show only the correct tabs", function () {
        expect($(compiledDirective).find(cardinalityTabSelector).length).toBe(0);
        expect($(compiledDirective).find(hiddenTabSelector).length).toBe(0);
        expect($(compiledDirective).find(valuesTabSelector).length).toBe(0);
        expect($(compiledDirective).find(requiredTabSelector).length).toBe(0);
      });

      it("should have the correct icon and two input fields", function () {
        expect($(compiledDirective).find(attributeValueIcon).length).toBe(1);
        expect($(compiledDirective).find(inputTitleSelector).length).toBe(1);
        expect($(compiledDirective).find(inputHelpSelector).length).toBe(1);

        var elm = compiledDirective[0];

        var title = elm.querySelector(inputTitleSelector);
        var titleElm = angular.element(title);
        titleElm.triggerHandler('click');
        titleElm.val("my title");
        titleElm.triggerHandler('change');
        $timeout.flush();
        expect(DataManipulationService.getTitle($fieldDirectiveScope.field) === "my title");

        var description = elm.querySelector(inputHelpSelector);
        var descriptionElm = angular.element(description);
        descriptionElm.triggerHandler('click');
        descriptionElm.val("my description");
        descriptionElm.triggerHandler('change');
        $timeout.flush();
        expect(DataManipulationService.getDescription($fieldDirectiveScope.field) === "my description");

      });


      it("should be multiple by default", function () {
        var elm = compiledDirective[0];

        // multiple instance is visible
        expect(elm.querySelector(multipleInstanceHiddenSelector == null));
      });
    }

    /* SHARED UTILS DEFINITIONS */

    // Create a field given the field type (e.g. checkbox) and add it to the template
    // Note: make sure your field type is loaded in the karma config before using it
    function addFieldToTemplate(fieldType) {
      var $createTemplateControllerScope = $rootScope.$new(true); // create a new, isolated scope
      // Initialize the CreateTemplateController
      $controller('CreateTemplateController', {
        $rootScope: $rootScope,
        $scope    : $createTemplateControllerScope
      });

      // Define the variables needed to add the field to the template
      createdTemplate = $createTemplateControllerScope.form;
      $fieldDirectiveScope = $rootScope.$new(true); // create a new, isolated scope
      var domId = DataManipulationService.createDomId();
      var callback = function () {
      }; // mock the callback function

      // Create field and add it to the template
      $fieldDirectiveScope.field = StagingService.addFieldToForm(createdTemplate, fieldType, false, domId, callback);
      fieldId = DataManipulationService.getUiId($fieldDirectiveScope.field);
      // Compile field directive
      var fieldDirective = "<field-directive parent-element='createdTemplate' nested='false' field='field' model='model'></field-directive>";
      compiledDirective = $compile(fieldDirective)($fieldDirectiveScope);
      $fieldDirectiveScope.$digest();
    };

    // Create a field given the field type (e.g. checkbox) and add it to the template element
    function addFieldToTemplateElement(fieldType) {
      var $createTemplateElementControllerScope = $rootScope.$new(true) // create a new, isolated scope
      // Initialize the CreateElementController
      $controller('CreateElementController', {
        $rootScope: $rootScope,
        $scope    : $createTemplateElementControllerScope
      });

      // Define the variables needed to add the field to the element
      createdTemplateElement = $createTemplateElementControllerScope.element;
      $fieldDirectiveScope = $rootScope.$new(true) // create a new, isolated scope
      var domId = DataManipulationService.createDomId();
      var callback = function () {
      }; // mock the callback function

      // Create field and add it to the element
      $fieldDirectiveScope.field = StagingService.addFieldToElement(createdTemplateElement, fieldType, domId,
          callback);
      fieldId = DataManipulationService.getUiId($fieldDirectiveScope.field);
      // Compile field directive
      var fieldDirective = "<field-directive nested='false' field='field' model='model'></field-directive>";
      compiledDirective = $compile(fieldDirective)($fieldDirectiveScope);
      // Now run a $digest cycle
      $fieldDirectiveScope.$digest();
    };

  });
});
