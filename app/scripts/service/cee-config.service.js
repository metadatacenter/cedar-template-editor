define([
  'angular',
  'json!config/embeddable-editor-config.json'
], function (angular, config) {
  angular.module('cedar.templateEditor.service.ceeConfigService', [])
      .service('CeeConfigService', CeeConfigService);

  function CeeConfigService($rootScope) {

    let ceeConfig = config;

    let service = {
      serviceId: "CeeConfigService"
    };

    service.getConfig = function () {
      return ceeConfig;
    };

    return service;
  }
});
