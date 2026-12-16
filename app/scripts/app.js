/*jslint node: true */
/*global define */
'use strict';

define([
  // angular modules
  'angular',
  'lib/angular-animate/angular-animate.min',
  'lib/angular-bootstrap/ui-bootstrap-tpls.min',
  'lib/ng-tags-input/ng-tags-input.min',
  'lib/angular-route/angular-route.min',
  'lib/angular-sanitize/angular-sanitize.min',
  'lib/angular-ui-select/dist/select.min',
  'lib/angular-ui-sortable/sortable.min',
  'lib/angular-ui-switch/angular-ui-switch.min',
  'lib/angular-ui-keypress/keypress.min',
  'lib/angular-translate/angular-translate.min',
  'lib/angular-translate-loader-static-files/angular-translate-loader-static-files.min',
  'lib/angular-toasty/dist/angular-toasty.min',

  // non-angular 3rd party libraries
  'lib/bootstrap/dist/js/bootstrap.min',
  'cedar/template-editor/form/deferred-ckeditor.directive',
  'jquery',
  'lib/jquery-ui/jquery-ui.min',
  'lib/perfnow-polyfill/perfnow-polyfill',
  'lib/sweetalert/dist/sweetalert.min',
  'lib/ngprogress/build/ngprogress.min',
  'flow',

  // cedar template editor modules
  'cedar/template-editor/core/core.module',
  'cedar/template-editor/dashboard/dashboard.module',
  'cedar/template-editor/layout/layout.module',
  'cedar/template-editor/service/service.module',
  'cedar/template-editor/template/template.module',
  'cedar/template-editor/template-element/template-element.module',
  'cedar/template-editor/template-field/template-field.module',
  'cedar/template-editor/template-instance/template-instance.module',
  'cedar/template-editor/profile/profile.module',
  'cedar/template-editor/groups/groups.module',
  'cedar/template-editor/messaging/messaging.module',

  // classic javascript, app data
  'cedar/template-editor/classic/app-data'
], function (angular) {
  return angular.module('cedar.templateEditor', [
    'ui.bootstrap',
    'ui.keypress',
    'ngRoute',
    'ngAnimate',
    'ngSanitize',
    'ui.select',
    'ui.sortable',
    'pascalprecht.translate',
    'angular-toasty',
    'cedar.templateEditor.deferredCkeditor',
    'ngProgress',
    'flow',

    'cedar.templateEditor.core',
    'cedar.templateEditor.dashboard',
    'cedar.templateEditor.layout',
    'cedar.templateEditor.service',
    'cedar.templateEditor.template',
    'cedar.templateEditor.templateElement',
    'cedar.templateEditor.templateField',
    'cedar.templateEditor.templateInstance',
    'cedar.templateEditor.profile',
    'cedar.templateEditor.groups',
    'cedar.templateEditor.messaging',
    'cedar.templateEditor.profile',

  ])
      // The legacy pickers render their own search inputs inside the directive.
      .directive('cedarSearchInputs', function () {
        return {
          restrict: 'A',
          link: function (scope, element) {
            angular.forEach(element[0].querySelectorAll('input.ui-select-search, input.input'), function (input) {
              input.setAttribute('autocomplete', 'off');
              input.setAttribute('autocorrect', 'off');
              input.setAttribute('autocapitalize', 'off');
              input.setAttribute('spellcheck', 'false');
              input.setAttribute('writingsuggestions', 'false');
            });
          }
        };
      })
      .config(['flowFactoryProvider', function (flowFactoryProvider) {
        flowFactoryProvider.defaults = {
          target: 'https://httpbin.org/post',
          permanentErrors: [404, 500, 501],
          testChunks:false,
          maxChunkRetries: 1,
          chunkRetryInterval: 5000,
          simultaneousUploads: 4,
          singleFile: false
        };
        flowFactoryProvider.on('catchAll', function (event) {
        });

        // AngularJS 1.7 removed angular.lowercase; restore it for legacy callers.
        angular.lowercase = function(text) {
          return text.toLowerCase();
        };
      }])
      .config(['$httpProvider', function ($httpProvider) {
        // Cache-bust our own .html template partials the same way the JS and
        // JSON resources already are (window.cedarCacheControl comes from
        // config/version.js, which nginx serves no-store). Without this, a new
        // release could still serve a stale template from the browser cache.
        // Scoped to scripts/*.html on purpose: 3rd-party libs (ui-bootstrap,
        // ui-switch, ...) pre-populate $templateCache under bare keys, so
        // appending ?v= to those would miss the cache and 404.
        $httpProvider.interceptors.push(function () {
          return {
            request: function (config) {
              if (config.url && /^scripts\/.*\.html$/.test(config.url)) {
                config.url += (config.url.indexOf('?') === -1 ? '?' : '&') +
                  'v=' + window.cedarCacheControl;
              }
              return config;
            }
          };
        });
      }]);
});
