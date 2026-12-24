'use strict';

define([
  'angular',
  'angularMocks',
  'cedar/template-editor/controlled-term/controlled-term-data.service',
  'cedar/template-editor/controlled-term/controlled-term.directive.controller'
], function () {

  /**
   * The ontology list carries no term counts, so the picker asks for the count of the ontology the
   * author selects and records it on the constraint.
   */
  describe('Ontology term count:', function () {

    describe('the data service', function () {
      var service, requests, $rootScope;

      beforeEach(module('cedar.templateEditor.controlledTerm.controlledTermDataService', function ($provide) {
        $provide.value('UIMessageService', {
          flashWarning: function () { throw new Error('a missing count is not reported'); },
          showBackendError: function () { throw new Error('a missing count is not reported'); }
        });
        $provide.value('$translate', {instant: angular.identity});
        $provide.factory('ControlledTermHttpService', function ($q) {
          return {
            getOntology: function (acronym) {
              var deferred = $q.defer();
              requests.push({acronym: acronym, deferred: deferred});
              return deferred.promise;
            }
          };
        });
        $provide.value('AuthorizedBackendService', {
          doCall: function (promise, onSuccess, onError) { return promise.then(onSuccess, onError); }
        });
      }));

      beforeEach(inject(function (controlledTermDataService, _$rootScope_) {
        requests = [];
        service = controlledTermDataService;
        $rootScope = _$rootScope_;
      }));

      function answers(acronym) {
        var answer = {};
        service.getOntologyTermCount(acronym).then(function (count) { answer.count = count; });
        return answer;
      }

      it('asks for an ontology once and gives every caller its count', function () {
        var first = answers('CL');
        var second = answers('CL');
        requests[0].deferred.resolve({data: {id: 'CL', details: {numberOfClasses: 21322}}});
        $rootScope.$digest();
        expect(requests.map(function (r) { return r.acronym; })).toEqual(['CL']);
        expect(first.count).toBe(21322);
        expect(second.count).toBe(21322);
      });

      it('answers nothing for an ontology without details', function () {
        var answer = answers('CL');
        requests[0].deferred.resolve({data: {id: 'CL', details: null}});
        $rootScope.$digest();
        expect(answer.count).toBeUndefined();
      });

      it('stays quiet about a failure and asks again next time', function () {
        var failed = answers('CL');
        requests[0].deferred.reject({status: 502});
        $rootScope.$digest();
        expect(failed.count).toBeUndefined();
        answers('CL');
        expect(requests.length).toBe(2);
      });
    });

    describe('the picker', function () {
      var vm, field, count, asked, $rootScope;

      beforeEach(module('cedar.templateEditor.controlledTerm.controlledTermDirectiveController'));

      beforeEach(inject(function ($controller, $q, _$rootScope_) {
        $rootScope = _$rootScope_;
        $rootScope.schemaOf = function (node) { return node; };
        $rootScope.propertiesOf = function () { return {}; };
        field = {'@id': 'tmp-1', _valueConstraints: {}};
        count = $q.defer();
        asked = [];
        // The controller sets up a tooltip half a second later, which would fail during another test.
        spyOn(window, 'setTimeout');
        vm = $controller('controlledTermDirectiveController', {
          $scope: $rootScope.$new(),
          $element: {parents: function () { return {modal: angular.noop, on: angular.noop}; }},
          controlledTermDataService: {
            init: angular.noop,
            getOntologyTermCount: function (acronym) { asked.push(acronym); return count.promise; }
          },
          controlledTermService: {},
          provisionalClassService: {},
          DataManipulationService: {
            getId: function () { return 'tmp-1'; },
            initializeSchema: angular.noop,
            termCountOrUnknown: function (value) { return value > 0 ? Number(value) : undefined; }
          }
        });
        vm.field = field;
      }));

      function select(info) {
        vm.currentOntology = {info: angular.extend({id: 'CL', name: 'Cell Ontology', details: {numberOfClasses: 0}}, info)};
        vm.stageOntologyValueConstraint();
      }

      it('records the count on the staged ontology and on the one the author adds', function () {
        select();
        expect('numTerms' in vm.stagedOntologyValueConstraints[0]).toBe(false);
        count.resolve(21322);
        $rootScope.$digest();
        expect(vm.stagedOntologyValueConstraints[0].numTerms).toBe(21322);
        vm.addValueConstraint('add_ontology');
        expect(field._valueConstraints.ontologies).toEqual(
            [{acronym: 'CL', name: 'Cell Ontology', numTerms: 21322}]);
      });

      it('records a count that arrives after the ontology is added', function () {
        select();
        vm.addValueConstraint('add_ontology');
        count.resolve(21322);
        $rootScope.$digest();
        expect(field._valueConstraints.ontologies[0].numTerms).toBe(21322);
      });

      it('leaves an unknown count out', function () {
        select();
        vm.addValueConstraint('add_ontology');
        count.resolve(0);
        $rootScope.$digest();
        expect('numTerms' in field._valueConstraints.ontologies[0]).toBe(false);
      });

      it('asks for nothing when the count is already known or the source is not BioPortal', function () {
        select({details: {numberOfClasses: 42}});
        expect(vm.stagedOntologyValueConstraints[0].numTerms).toBe(42);
        select({sourceSystem: 'cedar'});
        expect(asked).toEqual([]);
      });
    });
  });
});
