'use strict';

define([
  'angular',
], function (angular) {
  angular.module('cedar.templateEditor.service.queryParamUtilsService', [])
      .service('QueryParamUtilsService', QueryParamUtilsService);

  QueryParamUtilsService.$inject = ['$location'];

  function QueryParamUtilsService($location) {

    var service = {
      serviceId: "QueryParamUtilsService"
    };

    service.init = function () {
    };

    service.getFolderId = function () {
      return service.getQueryParameter("folderId");
    };

    service.getReturnTo = function () {
      return service.getQueryParameter("returnTo");
    };

    service.getSharing = function() {
      return service.getQueryParameter("sharing");
    };

    service.getQueryParameter = function(parameterName) {
      var params = $location.search();
      return params[parameterName];
    };

    return service;
  };

});
