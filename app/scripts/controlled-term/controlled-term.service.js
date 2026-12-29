'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.controlledTerm.controlledTermService', [])
      .factory('controlledTermService', controlledTermService);

  controlledTermService.$inject = ['$q', '$rootScope', 'controlledTermDataService'];

  function controlledTermService($q, $rootScope, controlledTermDataService) {

    var service = {
      getAcronym             : getAcronym,
      getAcronymFromTermUri  : getAcronymFromTermUri,
      getSelfUrl             : getSelfUrl,
      loadOntologyRootClasses: loadOntologyRootClasses,
      loadOntologyRootProperties: loadOntologyRootProperties,
      loadTreeOfClass        : loadTreeOfClass,
      loadTreeOfProperty     : loadTreeOfProperty,
      sortOntologyTree       : sortOntologyTree,
      getLastFragmentOfUri   : getLastFragmentOfUri
    };

    return service;

    /**
     * Service methods.
     */

    function getAcronym(subtree) {
      return subtree.ontology.substr(subtree.ontology.lastIndexOf('/') + 1);
    }

    function getAcronymFromTermUri(uri) {
      // Regex for URIs like http://purl.bioontology.org/ontology/ontologyId/termId
      var baseUri1 = 'http://purl.bioontology.org/ontology/';
      var regex1 = new RegExp('http:\/\/purl\.bioontology\.org\/ontology\/.*\/');
      var match1 = regex1.exec(uri);
      if (match1) {
        var m = match1[0];
        return m.substring(baseUri1.length, m.length-1);
      }

      // Regex for URIs like http://purl.obolibrary.org/obo/BFO_0000005
      var baseUri2 = 'http://purl.obolibrary.org/obo/';
      var regex2 = new RegExp('http:\/\/purl\.obolibrary\.org\/obo\/.*_');
      var match2 = regex2.exec(uri);
      if (match2) {
        var m = match2[0];
        return m.substring(baseUri2.length, m.length-1);
      }

      // Regex for NCIT terms
      var regex3 = new RegExp('http:\/\/ncicb\.nci\.nih\.gov\/xml\/owl\/EVS\/Thesaurus\.owl.*');
      var match3 = regex3.exec(uri);
      if (match3) {
        return 'NCIT';
      }

      return '';
    }

    function getSelfUrl(resource) {
      var selfUrl;
      if (resource.links) {
        selfUrl = resource.links.self;
      }
      else {

        if (resource.type == 'OntologyClass') {

          var acronym;
          if (resource.source) {
            acronym = resource.source.substr(resource.source.lastIndexOf('/') + 1);
          }
          else if (resource.ontology) {
            acronym = resource.ontology.substr(resource.ontology.lastIndexOf('/') + 1);
          }

          selfUrl = "http://data.bioontology.org/ontologies/" + acronym + "/classes/" + encodeURIComponent(resource["@id"]);
        }
      }
      return selfUrl;
    }

    /**
     * Ontology tree sort.
     */
    function sortOntologyTree(a, b) {
      if (a.prefLabel < b.prefLabel) {
        return -1;
      } else if (a.prefLabel == b.prefLabel) {
        return 0;
      } else {
        return 1;
      }
    }

    function getLastFragmentOfUri(uri) {
      return uri.substr(uri.lastIndexOf('/') + 1);
    }

    /**
     * Private functions.
     */

    function loadOntologyRootClasses(ontology, $scope) {
      $scope.searchPreloader = true;
      return $q.all({
        info: ontology,
        tree: controlledTermDataService.getRootClasses(ontology.id)
      }).then(function (values) {
          if (values.tree && angular.isArray(values.tree)) {
            values.tree.sort(controlledTermService.sortOntologyTree);
            $scope.currentOntology = values;
          } else {
            // TODO: Handle error
            if (values.tree.status == 404) {
              alert("No submissions available");
            } else {
              alert(values.tree.statusText);
            }
          }
        $scope.searchPreloader = false;
        return values;
      });
    }

    function loadOntologyRootProperties(ontology, $scope) {
      $scope.searchPreloader = true;
      return $q.all({
        info: ontology,
        tree: controlledTermDataService.getRootProperties(ontology.id)
      }).then(function (values) {
        if (values.tree && angular.isArray(values.tree)) {
          values.tree.sort(controlledTermService.sortOntologyTree);
          $scope.currentOntology = values;
        } else {
          // TODO: Handle error
          if (values.tree.status == 404) {
            alert("No submissions available");
          } else {
            alert(values.tree.statusText);
          }
        }
        $scope.searchPreloader = false;
        return values;
      });
    }

    /**
     * Show ontology tree and details screen.
     */
    function loadTreeOfClass(selection, $scope) {
      $scope.searchPreloader = true;
      $scope.selectedClass = null;
      $scope.isLoadingClassDetails = true;
      var ontologyAcronym = getLastFragmentOfUri(selection.source);
      $scope.selectedClass = selection;

      // Get class details
      controlledTermDataService.getClassById(ontologyAcronym, selection["@id"]).then(function (response) {
        $scope.classDetails = response;
        if ($scope.selectedClass) {
          $scope.selectedClass.hasChildren = $scope.classDetails.hasChildren;

          if ($scope.selectedClass.hasChildren) {
            $scope.stageValueConstraintAction = 'add_children';
          }
        }
      });

      $q.all({
        info: controlledTermDataService.getOntologyById(ontologyAcronym),
        tree: controlledTermDataService.getClassTree(ontologyAcronym, selection['@id']),
      }).then(function (values) {
        $scope.currentOntology = values;
        $scope.searchPreloader = false;
        $scope.isLoadingClassDetails = false;
      });
    }

    function loadTreeOfProperty(selection, $scope) {
      $scope.searchPreloader = true;
      $scope.selectedClass = null;
      $scope.isLoadingClassDetails = true;
      var ontologyAcronym = getLastFragmentOfUri(selection.source);
      $scope.selectedClass = selection;

      // Get property details
      controlledTermDataService.getPropertyById(ontologyAcronym, selection["@id"]).then(function (response) {
        $scope.classDetails = response;
        if ($scope.selectedClass) {
          $scope.selectedClass.hasChildren = $scope.classDetails.hasChildren;
        }
      });

      $q.all({
        info: controlledTermDataService.getOntologyById(ontologyAcronym),
        tree: controlledTermDataService.getPropertyTree(ontologyAcronym, selection['@id']),
      }).then(function (values) {
        $scope.currentOntology = values;
        $scope.searchPreloader = false;
        $scope.isLoadingClassDetails = false;
      });
    }
  }
});
