/*jslint node: true */
/*global define */
'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.core.run', [])
      .run(cedarTemplateEditorCoreRun);

  cedarTemplateEditorCoreRun.$inject = ['$rootScope', '$window', 'DataTemplateService',
                                        'DataManipulationService', 'FieldTypeService', 'UrlService',
                                        'UserService', 'RichTextConfigService',
                                        'provisionalClassService', 'CedarUser', 'UISettingsService', 'FrontendUrlService',
                                        'MessagingService',
                                        '$httpParamSerializer', '$location', 'UIMessageService'];


  function cedarTemplateEditorCoreRun($rootScope, $window, DataTemplateService,
                                      DataManipulationService, FieldTypeService, UrlService,
                                      UserService, RichTextConfigService,
                                      provisionalClassService, CedarUser, UISettingsService, FrontendUrlService,
                                      MessagingService,
                                      $httpParamSerializer, $location, UIMessageService) {

    // A confirmation the previous page could not show, because it navigated away from itself.
    UIMessageService.flashPending();

    $rootScope.isArray = angular.isArray;

    $rootScope.pageId = null;

    $rootScope.sortableOptions = {
      handle: ".sortable-handler"
    };

    $rootScope.propertiesOf = DataManipulationService.propertiesOf;
    $rootScope.schemaOf = DataManipulationService.schemaOf;


    $rootScope.isEmpty = function (obj) {
      return !obj || Object.keys(obj).length === 0;
    };

    CedarUser.init();
    $rootScope.cedarUser = CedarUser;

    // Inject user data read from Keycloak and the user REST endpoint
    UserService.injectUserHandler($window.bootstrapUserHandler);

    // Initialize configuration-dependent services
    DataTemplateService.init();
    FieldTypeService.init();
    UrlService.init();
    FrontendUrlService.init();
    provisionalClassService.init();
    DataManipulationService.init();
    UISettingsService.init();
    MessagingService.init();

    $rootScope.editorOptions = RichTextConfigService.getConfig("default");

    // Monitoring dashboard link in the user menu. The menu markup lives outside any controller
    // (bottom of index.html), so the environment-specific URL is published on the root scope.
    $rootScope.monitoringUrl = FrontendUrlService.getMonitoring();

    $rootScope.util = {
      buildUrl: function (url, params) {
        var serializedParams = $httpParamSerializer(params);
        if (serializedParams.length > 0) {
          url += ((url.indexOf('?') === -1) ? '?' : '&') + serializedParams;
        }
        return url;
      }
    };

    $rootScope.setHeader = function () {

      var a = jQuery("#rootElement");
      var e = jQuery("#top-navigation");

      a.removeClass('metadata').removeClass('template').removeClass('dashboard').removeClass('element').removeClass('field');
      e.removeClass('metadata').removeClass('template').removeClass('dashboard').removeClass('element').removeClass('field');

      if ($location.path().startsWith("/dashboard")) {
        a.addClass('dashboard');
        e.addClass('dashboard');

      } else if ($location.path().startsWith("/elements")) {
        a.addClass('element');
        e.addClass('element');

      } else if ($location.path().startsWith("/templates")) {
        a.addClass('template');
        e.addClass('template');

      } else if ($location.path().startsWith("/fields")) {
        a.addClass('field');
        e.addClass('field');

      } else if ($location.path().startsWith("/instances")) {
        a.addClass('metadata');
        e.addClass('metadata');
      }


    };


  }

});
