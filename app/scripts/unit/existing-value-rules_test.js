'use strict';

define(['app', 'angular'], function (app) {

  /**
   * A field can hold an EPA list as a value set, and single answers picked from the retired caDSR value sets.
   * The picker offers neither any more, but a field that has them still opens, shows them, lets the author
   * remove them and keeps the rest as stored.
   */
  describe('Existing value rules:', function () {
    var $rootScope, $compile, $controller, $templateCache, DataManipulationService, StringUtilsService, field;

    var epa = {
      uri: 'https://metadatacenter.org/terminology/value-sets/epa-pfas/both', name: 'PFAS in drinking water',
      vsCollection: 'EPA-PFAS', sourceSystem: 'epa', numTerms: 29
    };
    var answers = ['Male', 'Female'].map(function (label, i) {
      return {
        uri: 'https://cadsr.nci.nih.gov/metadata/CADSR-VS/VD1v1/' + i, prefLabel: label, label: label,
        type: 'Value', source: 'CADSR-VS'
      };
    });

    beforeEach(module('my.templates'));
    beforeEach(module(app.name));
    beforeEach(module('cedar.templateEditor.service.dataManipulationService'));

    beforeEach(inject(function (_$rootScope_, _$compile_, _$controller_, _$templateCache_, $httpBackend,
                                _DataManipulationService_, _StringUtilsService_, UrlService) {
      $rootScope = _$rootScope_;
      $compile = _$compile_;
      $controller = _$controller_;
      $templateCache = _$templateCache_;
      DataManipulationService = _DataManipulationService_;
      StringUtilsService = _StringUtilsService_;
      httpData.init($httpBackend);
      httpData.getFile('resources/i18n/locale-en.json');
      httpData.getUrl(UrlService.base(), 'messaging', '/messages/summary');
      $rootScope.schemaOf = function (node) { return node; };
      field = {
        '@id': 'https://repo.metadatacenter.org/template-fields/f',
        '@type': 'https://schema.metadatacenter.org/core/TemplateField',
        type: 'object',
        _ui: {inputType: 'textfield'},
        _valueConstraints: {
          ontologies: [], branches: [], classes: angular.copy(answers), valueSets: [angular.copy(epa)],
          requiredValue: false, multipleChoice: false
        },
        properties: {'@id': {type: 'string', format: 'uri'}}
      };
    }));

    describe('the list of a field\'s current rules', function () {
      var rows;

      beforeEach(function () {
        var scope = $rootScope.$new();
        scope.field = field;
        scope.isTabActive = function (tab) { return tab === 'values'; };
        scope.canAddTerms = function () { return true; };
        scope.getShortId = StringUtilsService.getShortId;
        scope.getAnswerSource = StringUtilsService.getAnswerSource;
        ['deleteFieldAddedClass', 'deleteFieldAddedValueSet'].forEach(function (name) {
          scope[name] = function (rule) { DataManipulationService[name](rule, field); };
        });
        // The value tab alone: the rest of the partial configures other kinds of field.
        var partial = angular.element('<div>' +
            $templateCache.get('scripts/form/partials/configuration-options.partial.html?v=karma') + '</div>');
        var element = $compile(partial[0].querySelector('#value-options'))(scope);
        rows = function () {
          scope.$digest();
          return Array.from(element[0].querySelectorAll('tbody tr'));
        };
      });

      function cells(row) {
        return Array.from(row.querySelectorAll('td')).slice(0, 5).map(function (cell) {
          return cell.textContent.trim();
        });
      }

      it('shows the EPA list and each answer', function () {
        expect(rows().map(cells)).toEqual([
          ['Male', 'Value', 'CADSR-VS', '0', '1'],
          ['Female', 'Value', 'CADSR-VS', '1', '1'],
          ['PFAS in drinking water', 'Value Set', 'EPA-PFAS', 'both', '29']
        ]);
      });

      it('shows a term picked from an ontology as an ontology class', function () {
        field._valueConstraints.classes = [{
          uri: 'http://purl.obolibrary.org/obo/DOID_1909', prefLabel: 'melanoma', label: 'melanoma',
          type: 'OntologyClass', source: 'DOID'
        }];
        expect(cells(rows()[0])).toEqual(['melanoma', 'Ontology Class', 'DOID', 'DOID_1909', '1']);
      });

      describe('for a CDE', function () {
        beforeEach(function () {
          field._valueConstraintRef = {id: 'https://repo.metadatacenter.org/value-constraints/v', version: '1.1.0'};
          field._valueConstraints.valueSets = [];
          field._valueConstraints.classes = ['Alive', 'Lost%20to%20follow-up'].map(function (code) {
            return {
              uri: 'https://repo.metadatacenter.org/cadsr/value-domains/2015151/codes/' + code, type: 'Value',
              source: 'LOCAL', prefLabel: decodeURIComponent(code).toUpperCase(), label: code
            };
          });
        });

        it('shows each answer with its caDSR value and no source', function () {
          expect(rows().map(cells)).toEqual([
            ['ALIVE', 'Value', '-', 'Alive', '1'],
            ['LOST TO FOLLOW-UP', 'Value', '-', '...ost to follow-up', '1']
          ]);
        });

        it('offers no way to delete an answer', function () {
          field._valueConstraints.ontologies = [{name: 'DOID', acronym: 'DOID', numTerms: 1}];
          field._valueConstraints.branches = [{name: 'disease', acronym: 'DOID', uri: 'urn:disease'}];
          expect(rows().length).toBe(4);
          expect(rows().filter(function (row) { return row.querySelector('.class-delete'); })).toEqual([]);
          delete field._valueConstraintRef;
          expect(rows().filter(function (row) { return row.querySelector('.class-delete'); }).length).toBe(4);
        });
      });

      it('removes one answer and leaves the rest as stored', function () {
        rows()[0].querySelector('.class-delete').click();
        expect(rows().length).toBe(2);
        expect(angular.fromJson(angular.toJson(field._valueConstraints.classes))).toEqual([answers[1]]);
        expect(angular.fromJson(angular.toJson(field._valueConstraints.valueSets))).toEqual([epa]);
      });

      it('removes the EPA list and leaves the answers as stored', function () {
        rows()[2].querySelector('.class-delete').click();
        expect(rows().length).toBe(2);
        expect(field._valueConstraints.valueSets).toEqual([]);
        expect(angular.fromJson(angular.toJson(field._valueConstraints.classes))).toEqual(answers);
      });
    });

    describe('the Arrange window', function () {
      var element;

      // Loading more rows on scroll measures the list with jQuery, which Angular does not use in these tests.
      beforeEach(function () {
        var key = 'scripts/modal/cedar-terms-modal.directive.html?v=karma';
        $templateCache.put(key, $templateCache.get(key).replace('cedar-infinite-scroll', ''));
      });

      function open() {
        element = $compile('<cedar-terms-modal modal-visible="visible"></cedar-terms-modal>')($rootScope.$new());
        $rootScope.$digest();
        $rootScope.$broadcast('termsModalVisible', [true, field]);
        $rootScope.$digest();
      }

      function list() {
        return Array.from(element[0].querySelectorAll('li .term-row')).map(function (row) {
          return ['.title', '.value', '.source'].map(function (cell) {
            return row.querySelector(cell).textContent.trim();
          });
        });
      }

      beforeEach(function () {
        field._valueConstraints.valueSets = [];
        field._valueConstraints.classes = [{
          uri: 'https://repo.metadatacenter.org/cadsr/value-domains/3291781/codes/Age%20%3C%2050', type: 'Value',
          source: 'LOCAL', prefLabel: 'AGE <50', label: 'AGE <50'
        }];
      });

      it('shows the caDSR value of each answer of a CDE, and changes nothing', function () {
        field._valueConstraintRef = {id: 'https://repo.metadatacenter.org/value-constraints/v', version: '1.0.0'};
        open();
        expect(list()).toEqual([['AGE <50', 'Age < 50', '-']]);
        expect(element[0].querySelector('.delete-row')).toBeNull();
        expect(element[0].querySelector('.btn-save').disabled).toBe(true);
      });

      it('still deletes an answer of a field that has its own list', function () {
        open();
        expect(element[0].querySelector('.btn-save').disabled).toBe(false);
        element[0].querySelector('.delete-row').click();
        $rootScope.$digest();
        expect(list()).toEqual([]);
        element[0].querySelector('.btn-save').click();
        expect(field._valueConstraints.actions.map(function (action) { return action.action; })).toEqual(['delete']);
      });
    });

    describe('the picker', function () {
      it('adds a term to a field and keeps its EPA list and answers as stored', function () {
        spyOn(window, 'setTimeout');
        var vm = $controller('controlledTermDirectiveController', {
          $scope: $rootScope.$new(),
          $element: {parents: function () { return {modal: angular.noop, on: angular.noop}; }},
          controlledTermDataService: {},
          controlledTermService: {}
        });
        $rootScope.$broadcast('ctdc:init', [{model: field, filterSelection: 'values', searchScope: 'classes'}]);
        vm.currentOntology = {info: {id: 'DOID', name: 'Human Disease Ontology'}};
        vm.stageOntologyClassValueConstraint({'@id': 'http://purl.obolibrary.org/obo/DOID_1909', prefLabel: 'melanoma'});
        vm.addValueConstraint('add_class');
        expect(field._valueConstraints.valueSets).toEqual([epa]);
        expect(field._valueConstraints.classes).toEqual(answers.concat([{
          uri: 'http://purl.obolibrary.org/obo/DOID_1909', prefLabel: 'melanoma', type: 'OntologyClass',
          label: 'melanoma', source: 'DOID'
        }]));
      });

      it('offers a term search and an ontology search for a field\'s values', function () {
        var scope = $rootScope.$new();
        scope.mode = 'values';
        scope.scope = 'classes';
        var element = $compile('<controlled-term-search search-mode="mode" search-scope="scope" advanced="true"' +
            ' selected-class="selected" current-ontology="ontology" selected-ontologies="ontologies"' +
            ' tree-visible="tree"></controlled-term-search>')(scope);
        scope.$digest();
        var options = Array.from(element[0].querySelectorAll('.search-options input[type=radio]'));
        expect(options.map(function (option) { return option.value; })).toEqual(['classes', 'ontologies']);
      });
    });
  });
});
