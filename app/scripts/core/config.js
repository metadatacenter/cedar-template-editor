/*jslint node: true */
'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.core.config', [])
      .config(cedarTemplateEditorCoreConfig);

  cedarTemplateEditorCoreConfig.$inject = [
    '$routeProvider',
    '$locationProvider',
    '$translateProvider',
    'toastyConfigProvider'
  ];

  function cedarTemplateEditorCoreConfig($routeProvider, $locationProvider, $translateProvider, toastyConfigProvider) {

    $routeProvider.otherwise({
      redirectTo: '/'
    });

    $translateProvider.useStaticFilesLoader({
      prefix: 'resources/i18n/locale-',
        suffix: '.json?v=' + window.cedarCacheControl
    });
    $translateProvider.preferredLanguage('en');
    $translateProvider.useSanitizeValueStrategy('sanitize');

    $locationProvider.html5Mode({
      enabled: true,
      requireBase: false
    });

    toastyConfigProvider.setConfig({
      limit       : 5,
      clickToClose: false,
      position    : 'bottom-right',
      timeout     : 10000,            // Milliseconds before auto-dismissal
      sound       : false,
      html        : true,
      shake       : false,
      theme       : 'bootstrap'
    });
  };

});
