'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.service.controlledTermHttpService', [])
      .service('ControlledTermHttpService', ControlledTermHttpService);

  ControlledTermHttpService.$inject = ['HttpBuilderService', 'UrlService'];

  function ControlledTermHttpService(HttpBuilderService, UrlService) {

    var service = {
      serviceId: "ControlledTermHttpService"
    };

    service.getOntologies = function () {
      return HttpBuilderService.get(UrlService.getOntologies());
    };

    service.getOntology = function (acronym) {
      return HttpBuilderService.get(UrlService.getOntology(acronym));
    };

    service.getRootClasses = function (ontology) {
      return HttpBuilderService.get(UrlService.getRootClasses(ontology));
    };

    service.getRootProperties = function (ontology) {
      return HttpBuilderService.get(UrlService.getRootProperties(ontology));
    };

    service.getClassById = function (acronym, classId) {
      return HttpBuilderService.get(UrlService.getClassById(acronym, classId));
    };

    service.getClassChildren = function (acronym, classId) {
      return HttpBuilderService.get(UrlService.getClassChildren(acronym, classId));
    };

    service.getClassDescendants = function (acronym, classId) {
      return HttpBuilderService.get(UrlService.getClassDescendants(acronym, classId));
    };

    service.getClassById = function (acronym, classId) {
      return HttpBuilderService.get(UrlService.getClassById(acronym, classId));
    };

    service.getPropertyById = function (acronym, propertyId) {
      return HttpBuilderService.get(UrlService.getPropertyById(acronym, propertyId));
    };

    service.getPropertyChildren = function (acronym, propertyId) {
      return HttpBuilderService.get(UrlService.getPropertyChildren(acronym, propertyId));
    };

    service.getClassParents = function (acronym, classId) {
      return HttpBuilderService.get(UrlService.getClassParents(acronym, classId));
    };

    service.getClassTree = function (acronym, classId) {
      return HttpBuilderService.get(UrlService.getClassTree(acronym, classId));
    };

    service.getPropertyTree = function (acronym, propertyId) {
      return HttpBuilderService.get(UrlService.getPropertyTree(acronym, propertyId));
    };

    service.searchClasses = function (query, sources, size) {
      return HttpBuilderService.get(UrlService.searchClasses(query, sources, size));
    };

    service.searchProperties = function (query, sources, size) {
      return HttpBuilderService.get(UrlService.searchProperties(query, sources, size));
    };

    service.autocompleteOntology = function (query, acronym, page, size) {
      return HttpBuilderService.get(UrlService.autocompleteOntology(query, acronym, page, size));
    };

    service.autocompleteOntologySubtree = function (query, acronym, subtree_root_id, max_depth, page, size) {
      return HttpBuilderService.get(UrlService.autocompleteOntologySubtree(query, acronym, subtree_root_id, max_depth, page, size));
    };

    return service;
  }

});
