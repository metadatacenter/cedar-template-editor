'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.controlledTerm.provisionalClassService', [])
      .factory('provisionalClassService', provisionalClassService);

  provisionalClassService.$inject = ['$http', 'UrlService', 'controlledTermDataService'];

  function provisionalClassService($http, UrlService, controlledTermDataService) {
    var base = null;
    var http_default_config = {};

    var service = {
      init                    : init,
      saveClass               : saveClass,
      serviceId               : 'provisionalClassService'
    };

    return service;

    /**
     * Initialize service.
     */
    function init() {
      base = UrlService.terminology();
      http_default_config = {};
    }

    /**
     * Service methods.
     */

    function saveClass(newClass, mappings) {
      var definitions = []
      if (newClass.description != null) {
        definitions.push(newClass.description)
      }
      var payload = {
        'prefLabel'  : newClass.prefLabel,
        'creator'    : 'http://data.bioontology.org/users/cedar-mjd',
        "definitions": definitions,
        "synonyms"   : [],
        "subclassOf" : null,
        "relations"  : []
      };
      if (mappings.length) {
        for (var i = 0; i < mappings.length; i++) {
          payload['relations'].push({
            relationType       : mappings[i].mappingType['id'],
            targetClassId      : mappings[i].targetClass['@id'],
            targetClassOntology: mappings[i].targetOntology['@id']
          });
        }
      }
      return controlledTermDataService.createClass(payload);
    }

  }

});