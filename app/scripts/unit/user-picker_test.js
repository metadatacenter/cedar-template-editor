'use strict';

define([
  'angular',
  'jquery',
  'angularMocks',
  'lib/angular-bootstrap/ui-bootstrap-tpls.min',
  'cedar/template-editor/modal/cedar-share-modal.directive',
  'cedar/template-editor/groups/groups.controller',
  'cedar/template-editor/service/resource.service',
  'cedar/template-editor/service/http-builder.service'
], function (angular, $) {
  // The pickers as a person meets them: the application's templates and controllers, Bootstrap's
  // typeahead and the resource service's search. Only the server is a stand-in.
  var ENTER = 13, ESCAPE = 27, DOWN = 40;
  var owner = {'@id': 'user-owner', firstName: 'Ada', lastName: 'Lovelace', resourceType: 'user'};
  var present = {'@id': 'user-present', firstName: 'Grace', lastName: 'Present', resourceType: 'user'};

  function person(id, firstName, lastName) {
    return {'@id': id, 'schema:name': firstName + ' ' + lastName, firstName: firstName, lastName: lastName, resourceType: 'user'};
  }

  var screens = [
    {
      name    : 'Permissions dialog',
      limit   : 8,
      template: 'scripts/modal/cedar-share-modal.directive.html?v=karma',
      part    : '#share-principal-picker',
      input   : '#share-principal',
      as      : 'share',
      open    : function (scope, make) {
        var controller = make('dialog');
        scope.$broadcast('shareModalVisible', [true, {'@id': 'template-one', 'schema:name': 'Study', resourceType: 'template'}]);
        return controller;
      },
      chosen  : function (controller) { return controller.model.users.node; }
    },
    {
      name    : 'Groups page',
      limit   : 10,
      template: 'scripts/groups/group-details.html?v=karma',
      part    : '.groups-add-member',
      input   : '#new-group-member',
      as      : 'groups',
      open    : function (scope, make) {
        var controller = make('GroupsController');
        controller.selectedGroup = {'@id': 'group-one', 'schema:name': 'Researchers', users: [
          {user: owner, administrator: true, member: true}, {user: present, administrator: false, member: true}
        ]};
        return controller;
      },
      chosen  : function (controller) { return controller.newMember; }
    }
  ];

  screens.forEach(function (screen) {
    describe('user picker of the ' + screen.name + ':', function () {
      var $httpBackend, $timeout, controller, scope, host, input, showBackendError;

      beforeEach(module('my.templates', 'ui.bootstrap', 'cedar.templateEditor.modal.cedarShareModalDirective',
          'cedar.templateEditor.groups.controller', 'cedar.templateEditor.service.resourceService',
          'cedar.templateEditor.service.httpBuilderService', function ($provide) {
            showBackendError = jasmine.createSpy('showBackendError');
            $provide.value('CedarUser', {
              getUserId    : function () { return owner['@id']; },
              getUserFullId: function () { return owner['@id']; }
            });
            $provide.factory('AuthorizedBackendService', function ($http) {
              return {doCall: function (request, success, failure) { return $http(request).then(success).catch(failure); }};
            });
            $provide.value('UrlService', {
              getUsers : function () { return '/users'; },
              getGroups: function () { return '/groups'; }
            });
            ['UISettingsService', 'UIUtilService', 'DataManipulationService', 'CONST'].forEach(function (name) {
              $provide.value(name, {});
            });
          }));

      beforeEach(inject(function ($compile, $controller, $injector, $rootScope, $templateCache) {
        $httpBackend = $injector.get('$httpBackend');
        $timeout = $injector.get('$timeout');
        var resourceService = $injector.get('resourceService');
        resourceService.getResourceReport = function (resource, success) { success(resource); };
        resourceService.getResourceShare = function (resource, success) {
          success({owner: owner, userPermissions: [{user: present, role: 'viewer'}], groupPermissions: []});
        };
        $httpBackend.expectGET('/groups?limit=500').respond({groups: [
          {'@id': 'group-m', 'schema:name': 'Mira Team', resourceType: 'group'}
        ]});
        scope = $rootScope.$new();
        controller = screen.open(scope, function (name) {
          return $controller(name === 'dialog' ? $injector.get('cedarShareModalDirective')[0].controller : name, {
            $scope              : scope,
            $rootScope          : $rootScope,
            $translate          : {},
            $uibModal           : {},
            resourceService     : resourceService,
            UISettingsService   : {},
            UIMessageService    : {showBackendError: showBackendError},
            PreviousRouteService: {}
          });
        });
        // Opening the screen reads the groups. An unexpected read of the users would fail here.
        $httpBackend.flush();
        $httpBackend.verifyNoOutstandingRequest();
        controller.canAdministerSelectedGroup = function () { return true; };
        scope[screen.as] = controller;
        host = $('<div>').append($('<div>').html($templateCache.get(screen.template)).find(screen.part)).appendTo(document.body);
        $compile(host)(scope);
        scope.$digest();
        input = host.find(screen.input);
        fire('focus');
      }));

      afterEach(function () {
        $httpBackend.verifyNoOutstandingExpectation();
        scope.$destroy();
        host.remove();
      });

      // A native event, as the browser sends it.
      function fire(name, properties) {
        input[0].dispatchEvent(name === 'keydown' ? new KeyboardEvent(name, properties) : new Event(name));
      }

      function type(text) {
        input.val(text);
        fire('input');
      }

      function press(key) {
        fire('keydown', {keyCode: key, which: key, bubbles: true, cancelable: true});
      }

      function expectSearch(text, offset) {
        return $httpBackend.expectGET('/users?limit=50&q=' + encodeURIComponent(text) + (offset ? '&offset=' + offset : ''));
      }

      function pause() {
        $timeout.flush(200);
      }

      function listed() {
        return host.find('.uib-typeahead-match').map(function () { return $(this).text().trim(); }).get();
      }

      it('searches once, when typing pauses, for the last text', function () {
        type('mir');
        $timeout.flush(150);
        type('mira');
        $timeout.flush(199);
        $httpBackend.verifyNoOutstandingRequest();
        expectSearch('mira').respond({users: [person('user-1', 'Mira', 'Vance')]});
        $timeout.flush(1);
        $httpBackend.flush();
        expect(listed()).toContain('Mira Vance');
      });

      it('chooses the person clicked, whose name the input then shows', function () {
        var found = person('user-far', 'Mira', 'Zimmer');
        type('zim');
        expectSearch('zim').respond({users: [found]});
        pause();
        $httpBackend.flush();
        host.find('.uib-typeahead-match')[0].click();
        expect(screen.chosen(controller)['@id']).toBe('user-far');
        expect(input.val()).toBe('Mira Zimmer');
        expect(listed()).toEqual([]);
      });

      it('leaves out those already present, and reads on until the list is full', function () {
        type('r');
        var next = '/users?limit=50&q=r&offset=2';
        expectSearch('r').respond({users: [owner, present], paging: {next: next}});
        var people = [];
        for (var i = 10; i < 30; i++) { people.push(person('user-' + i, 'Aaron', 'R' + i)); }
        $httpBackend.expectGET(next).respond({users: people, paging: {next: '/users?limit=50&q=r&offset=22'}});
        pause();
        $httpBackend.flush();
        expect(listed().length).toBe(screen.limit);
        expect(listed()[0]).toBe('Aaron R10');
      });

      it('lists only the answer to the text shown when an earlier one comes late', function () {
        type('mira');
        expectSearch('mira').respond({users: [person('user-1', 'Mira', 'Vance')]});
        pause();
        type('miran');
        expectSearch('miran').respond({users: [person('user-2', 'Miran', 'Novak')]});
        pause();
        $httpBackend.flush();
        expect(listed()).toEqual(['Miran Novak']);
        expect(showBackendError).not.toHaveBeenCalled();
      });

      it('reports a failed search, and finds people again afterwards', function () {
        type('mira');
        expectSearch('mira').respond(503, {message: 'Directory unavailable'});
        pause();
        $httpBackend.flush();
        expect(showBackendError.calls.count()).toBe(1);
        expect(showBackendError.calls.mostRecent().args[0]).toBe('SERVER.USERS.load.error');
        expect(listed()).toEqual([]);
        type('mira v');
        expectSearch('mira v').respond({users: [person('user-1', 'Mira', 'Vance')]});
        pause();
        $httpBackend.flush();
        expect(listed()).toEqual(['Mira Vance']);
      });

      it('has Enter choose the first match once the search answers', function () {
        type('vance');
        press(ENTER);
        expect(screen.chosen(controller)).toBeFalsy();
        expectSearch('vance').respond({users: [person('user-2', 'Zoe', 'Vance'), person('user-1', 'Mira', 'Vance')]});
        pause();
        press(ENTER);
        $httpBackend.flush();
        expect(screen.chosen(controller)['@id']).toBe('user-1');
        expect(input.val()).toBe('Mira Vance');
        expect(listed()).toEqual([]);
      });

      it('has Enter choose nobody from the matches of an earlier text', function () {
        type('van');
        expectSearch('van').respond({users: [person('user-1', 'Adam', 'Vandal'), person('user-2', 'Zoe', 'Vance')]});
        pause();
        $httpBackend.flush();
        type('vanc');
        press(ENTER);
        expect(screen.chosen(controller)).toBeFalsy();
        expectSearch('vanc').respond({users: [person('user-2', 'Zoe', 'Vance')]});
        pause();
        $httpBackend.flush();
        expect(screen.chosen(controller)['@id']).toBe('user-2');
      });

      it('forgets an Enter when Escape follows', function () {
        type('vance');
        press(ENTER);
        press(ESCAPE);
        expectSearch('vance').respond({users: [person('user-1', 'Mira', 'Vance')]});
        pause();
        $httpBackend.flush();
        expect(screen.chosen(controller)).toBeFalsy();
        expect(listed()).toEqual(['Mira Vance']);
      });

      it('forgets an Enter when the person leaves the input, which then clears', function () {
        type('vance');
        press(ENTER);
        expectSearch('vance').respond({users: [person('user-1', 'Mira', 'Vance')]});
        pause();
        fire('blur');
        $httpBackend.flush();
        expect(screen.chosen(controller)).toBeFalsy();
        expect(input.val()).toBe('');
        expect(listed()).toEqual([]);
      });

      it('moves through the matches with the arrow keys', function () {
        type('van');
        expectSearch('van').respond({users: [person('user-1', 'Adam', 'Vandal'), person('user-2', 'Zoe', 'Vance')]});
        pause();
        $httpBackend.flush();
        press(DOWN);
        press(ENTER);
        expect(screen.chosen(controller)['@id']).toBe('user-2');
      });

      if (screen.as === 'share') {
        it('lists users and groups in one alphabetical list', function () {
          type('m');
          expectSearch('m').respond({users: [person('user-1', 'Zoe', 'Marsh'), person('user-2', 'Adam', 'Moss')]});
          pause();
          $httpBackend.flush();
          expect(listed()).toEqual(['Adam Moss', 'Mira Team', 'Zoe Marsh']);
        });

        it('cancels the search and reports nothing when the dialog opens on another resource', function () {
          type('mira');
          expectSearch('mira').respond(503, {});
          pause();
          $httpBackend.expectGET('/groups?limit=500').respond({groups: []});
          scope.$broadcast('shareModalVisible', [true, {'@id': 'template-two', 'schema:name': 'Next', resourceType: 'template'}]);
          scope.$digest();
          // Only the read of the groups is left to answer.
          $httpBackend.flush(1);
          $httpBackend.verifyNoOutstandingRequest();
          expect(showBackendError).not.toHaveBeenCalled();
        });
      }
    });
  });
});
