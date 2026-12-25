'use strict';

define(['app', 'angular'], function (app) {

  /**
   * A field can hold an EPA list as a value set, and single answers picked from the retired caDSR value sets.
   * The picker offers neither any more, but a field that has them still opens, shows them, lets the author
   * remove them and keeps the rest as stored.
   */
  describe('Existing value rules:', function () {
    var $rootScope, $compile, $controller, $templateCache, DataManipulationService, field;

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
                                _DataManipulationService_, UrlService) {
      $rootScope = _$rootScope_;
      $compile = _$compile_;
      $controller = _$controller_;
      $templateCache = _$templateCache_;
      DataManipulationService = _DataManipulationService_;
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
        scope.getShortId = angular.identity;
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
          ['Male', 'Ontology Class', 'CADSR-VS', answers[0].uri, '1'],
          ['Female', 'Ontology Class', 'CADSR-VS', answers[1].uri, '1'],
          ['PFAS in drinking water', 'Value Set', 'EPA-PFAS', epa.uri, '29']
        ]);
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
