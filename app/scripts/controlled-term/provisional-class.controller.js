'use strict';

define([
  'angular'
], function(angular) {
  angular.module('cedar.templateEditor.controlledTerm.provisionalClassController', [])
    .controller('provisionalClassController', provisionalClassController);

  provisionalClassController.$inject = ['$q', '$scope', '$timeout', 'provisionalClassService', 'controlledTermDataService', 'controlledTermService'];

  function provisionalClassController($q, $scope, $timeout, provisionalClassService, controlledTermDataService, controlledTermService) {
    var vm = this;

    vm.createProvisionalClassMapping = createProvisionalClassMapping;
    vm.deleteProvisionalClassMapping = deleteProvisionalClassMapping;
    vm.isMappingExistingClasses = false;
    vm.isValid = isValid;
    vm.provisionalClass = {};
    vm.provisionalClassOntology = { details: { ontology: { name: 'Cedar Provisional Classes', acronym: 'CEDARPC' } } };
    vm.provisionalClassMappings = [];
    vm.saveAsFieldItem = saveAsFieldItem;
    vm.saveAsOntologyClassValueConstraint = saveAsOntologyClassValueConstraint;
    vm.searchMode = null;
    vm.startOverInner = startOverInner;
    vm.startOver = startOver;

    /**
     * Scope functions.
     */

    function createProvisionalClassMapping(mappingType, targetClass, targetOntology) {
      vm.provisionalClassMappings.push({
        mappingType: mappingType,
        targetClass: targetClass,
        targetOntology: targetOntology.info
      });
      // hack to reset inner picker
      $timeout(function() {
        $('div.map-existing-classes button.btn-start-over').click();
      });
    }

    function deleteProvisionalClassMapping(index) {
      vm.provisionalClassMappings.splice(index, 1);
    }

    function isValid() {
      return vm.provisionalClass.prefLabel && vm.provisionalClass.description;
    }

    function saveAsFieldItem(provisionalClass) {
      provisionalClassService.saveClass(provisionalClass, vm.provisionalClassMappings).then(function(newClass) {
        var acronym = controlledTermService.getLastFragmentOfUri(newClass.ontology);
        controlledTermDataService.getClassById(acronym, newClass['@id']).then(function(details) {
          $scope.$emit(
            'cedar.templateEditor.controlledTerm.provisionalClassController.provisionalClassSaved', {
              class: details,
              ontology: vm.provisionalClassOntology
            }
          );
        });
      });
    }

    function saveAsOntologyClassValueConstraint(provisionalClass) {
      provisionalClassService.saveClass(provisionalClass, vm.provisionalClassMappings).then(function(newClass) {
        $scope.$emit(
            'cedar.templateEditor.controlledTerm.provisionalClassController.provisionalClassSavedAsOntologyValueConstraint', {
              class: newClass,
              ontology: vm.provisionalClassOntology
            }
        );
      });
    }

    function startOverInner() {
      vm.pickedOntologyClass = null;
      vm.provisionalClassMappingType = null;
    }

    function startOver() {
      vm.pickedOntologyClass = null;
      vm.provisionalClassMappings = [];
      vm.provisionalClassMappingType = null;
    }

  }

});
