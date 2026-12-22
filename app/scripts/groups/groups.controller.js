'use strict';

define(['angular'], function (angular) {
  angular.module('cedar.templateEditor.groups.controller', [])
      .controller('GroupsController', GroupsController);

  GroupsController.$inject = ['$rootScope', 'CedarUser', 'resourceService', 'UIMessageService', 'PreviousRouteService', '$q'];

  function GroupsController($rootScope, CedarUser, resourceService, UIMessageService, PreviousRouteService, $q) {
    var vm = this;

    vm.groups = [];
    vm.activeTab = 'manage';
    vm.selectedGroup = null;
    vm.groupSearch = '';
    vm.createdGroup = null;
    vm.newGroupName = '';
    vm.newMember = null;
    vm.editName = '';
    vm.editDescription = '';

    vm.getUserName = getUserName;
    vm.getGroupOptionLabel = getGroupOptionLabel;
    vm.goBack = goBack;
    vm.selectTab = selectTab;
    vm.selectGroup = selectGroup;
    vm.createGroup = createGroup;
    vm.saveGroupDetails = saveGroupDetails;
    vm.deleteSelectedGroup = deleteSelectedGroup;
    vm.addMember = addMember;
    vm.removeMember = removeMember;
    vm.updateGroupAdministrator = updateGroupAdministrator;
    vm.canAdministerSelectedGroup = canAdministerSelectedGroup;
    vm.isOnlyGroupAdministrator = isOnlyGroupAdministrator;
    vm.findMembers = findMembers;
    vm.mayChooseMember = mayChooseMember;
    var userSearch = resourceService.createUserSearch();
    vm.userSearch = userSearch;

    $rootScope.pageTitle = 'Groups';
    loadGroups();

    function goBack() {
      PreviousRouteService.goBack();
    }

    function getUserName(user) {
      if (!user) {
        return '';
      }
      return ((user.firstName || '') + ' ' + (user.lastName || '')).trim() || 'Unnamed user';
    }

    function selectTab(tab) {
      if (tab === 'manage' || tab === 'create') {
        vm.activeTab = tab;
        if (tab === 'manage' && vm.createdGroup && vm.selectedGroup &&
            vm.selectedGroup['@id'] === vm.createdGroup['@id']) {
          vm.selectedGroup = null;
          vm.groupSearch = '';
          vm.newMember = null;
        }
        if (tab === 'create' && vm.createdGroup &&
            (!vm.selectedGroup || vm.selectedGroup['@id'] !== vm.createdGroup['@id'])) {
          selectGroup(vm.createdGroup);
        }
      }
    }

    function groupName(group) {
      if (!group) {
        return '';
      }
      return group.specialGroup ? 'Everyone' : group['schema:name'];
    }

    function getGroupOptionLabel(group) {
      var name = groupName(group);
      var description = group && (group['schema:description'] || '').trim();
      return description ? name + ' - ' + description : name;
    }

    function sortByName(items, nameFunction) {
      items.sort(function (left, right) {
        return nameFunction(left).localeCompare(nameFunction(right));
      });
    }

    function loadGroups() {
      resourceService.getGroups(function (response) {
        vm.groups = response.groups || [];
        for (var i = 0; i < vm.groups.length; i++) {
          vm.groups[i].name = groupName(vm.groups[i]);
        }
        sortByName(vm.groups, groupName);
      }, function (error) {
        UIMessageService.showBackendError('SERVER.GROUPS.load.error', error);
      });
    }

    function selectGroup(group) {
      if (!group) {
        return;
      }
      resourceService.getGroup(group['@id'], function (current) {
        vm.selectedGroup = current;
        vm.groupSearch = '';
        vm.selectedGroup.name = groupName(current);
        vm.editName = groupName(current);
        vm.editDescription = current['schema:description'] || '';
        loadMembers(current);
      }, function (error) {
        UIMessageService.showBackendError('SERVER.GROUPS.load.error', error);
      });
    }

    // Only a group's administrators may read its membership, so a refusal here is an ordinary
    // outcome for a group this user merely belongs to or can see, not a failure worth a message.
    // users is left unset rather than emptied: an empty array would render as "this group has no
    // members", which is a different and untrue statement, and canAdministerSelectedGroup already
    // treats a missing roster as conferring nothing.
    function loadMembers(group) {
      group.$$membersPending = true;
      resourceService.getGroupMembers(group, function (response) {
        group.$$membersPending = false;
        group.$$membersRestricted = false;
        group.users = response.users || [];
        sortByName(group.users, function (entry) {
          return getUserName(entry.user);
        });
      }, function (error) {
        if (error && error.status === 403) {
          group.users = undefined;
          group.$$membersRestricted = true;
          return;
        }
        UIMessageService.showBackendError('SERVER.GROUPS.load.error', error);
      });
    }

    function createGroup() {
      var name = (vm.newGroupName || '').trim();
      if (!name || vm.createPending) {
        return;
      }
      vm.createPending = true;
      resourceService.createGroup(name, '', function (created) {
        vm.createPending = false;
        created.name = groupName(created);
        vm.createdGroup = created;
        vm.groups.push(created);
        sortByName(vm.groups, groupName);
        vm.newGroupName = '';
        selectGroup(created);
        UIMessageService.flashSuccess('SERVER.GROUPS.create.success', {title: name}, 'GENERIC.Created');
      }, function (error) {
        vm.createPending = false;
        UIMessageService.showBackendError('SERVER.GROUPS.create.error', error);
      });
    }

    function canAdministerSelectedGroup() {
      var group = vm.selectedGroup;
      var currentUserId = CedarUser.getUserFullId();
      if (!group || group.specialGroup || !angular.isArray(group.users)) {
        return false;
      }
      return group.users.some(function (entry) {
        return entry.administrator && entry.user && entry.user['@id'] === currentUserId;
      });
    }

    function isOnlyGroupAdministrator(member) {
      if (!member || !member.administrator || !vm.selectedGroup || !angular.isArray(vm.selectedGroup.users)) {
        return false;
      }
      return vm.selectedGroup.users.filter(function (entry) {
        return entry.administrator;
      }).length === 1;
    }

    function saveGroupDetails() {
      if (vm.detailsPending || !canAdministerSelectedGroup()) {
        return;
      }
      var name = (vm.editName || '').trim();
      if (!name) {
        return;
      }
      var group = vm.selectedGroup;
      vm.detailsPending = true;
      group['schema:name'] = name;
      group['schema:description'] = (vm.editDescription || '').trim();
      resourceService.updateGroup(group, function () {
        vm.detailsPending = false;
        group.name = name;
        sortByName(vm.groups, groupName);
        UIMessageService.flashSuccess('SERVER.GROUPS.update.success', {title: name}, 'GENERIC.Updated');
      }, function (error) {
        vm.detailsPending = false;
        UIMessageService.showBackendError('SERVER.GROUPS.update.error', error);
      });
    }

    function deleteSelectedGroup() {
      if (vm.detailsPending || !canAdministerSelectedGroup()) {
        return;
      }
      var group = vm.selectedGroup;
      if (group.$$membersPending) { return; }
      UIMessageService.confirmedExecution(function () {
        if (vm.detailsPending || group.$$membersPending || vm.selectedGroup !== group || !canAdministerSelectedGroup()) {
          return;
        }
        var name = groupName(group);
        vm.detailsPending = true;
        resourceService.deleteGroup(group, function () {
          vm.detailsPending = false;
          // The detail response is a different object from the autocomplete summary.
          vm.groups = vm.groups.filter(function (listedGroup) {
            return listedGroup['@id'] !== group['@id'];
          });
          if (vm.createdGroup && vm.createdGroup['@id'] === group['@id']) {
            vm.createdGroup = null;
          }
          if (vm.selectedGroup === group) {
            vm.selectedGroup = null;
          }
          UIMessageService.flashSuccess('SERVER.GROUPS.delete.success', {title: name}, 'GENERIC.Deleted');
        }, function (error) {
          vm.detailsPending = false;
          UIMessageService.showBackendError('SERVER.GROUPS.delete.error', error);
        });
      }, 'GENERIC.AreYouSure', 'DASHBOARD.share.confirmDeleteGroup', 'GENERIC.Remove');
    }

    function isMember(user) {
      return !!vm.selectedGroup && angular.isArray(vm.selectedGroup.users) &&
          vm.selectedGroup.users.some(function (entry) {
            return entry.user && entry.user['@id'] === user['@id'];
          });
    }

    // The users the text finds by name, except the group's members.
    function findMembers(text) {
      var limit = 10;
      var lowered = text.toLowerCase();
      return userSearch.find(text, function (user) {
        return !isMember(user) && getUserName(user).toLowerCase().indexOf(lowered) !== -1;
      }, limit).then(function (users) {
        users.forEach(function (user) {
          user.name = getUserName(user);
        });
        sortByName(users, getUserName);
        if (users.length && userSearch.isAwaited(text)) {
          vm.newMember = users[0];
          return [];
        }
        return users.slice(0, limit);
      }, function (error) {
        UIMessageService.showBackendError('SERVER.USERS.load.error', error);
        return $q.reject(error);
      });
    }

    // Enter and Tab choose the active match. While a search is under way the matches shown are for
    // the text before it, so neither key chooses one. Enter then chooses the best match once the
    // search answers.
    function mayChooseMember(event) {
      return (event.which === 13 || event.which === 9) && userSearch.hasAnswered(event.target.value.trim());
    }

    function addMember() {
      if (!vm.newMember || isMember(vm.newMember) || !canAdministerSelectedGroup() || vm.detailsPending || vm.selectedGroup.$$membersPending) {
        return;
      }
      vm.selectedGroup.users.push({
        user: vm.newMember,
        administrator: false,
        member: true
      });
      vm.newMember = null;
      saveMembers();
    }

    function removeMember(member) {
      if (!canAdministerSelectedGroup() || vm.detailsPending || vm.selectedGroup.$$membersPending || isOnlyGroupAdministrator(member)) {
        return;
      }
      var index = vm.selectedGroup.users.indexOf(member);
      if (index !== -1) {
        vm.selectedGroup.users.splice(index, 1);
        saveMembers();
      }
    }

    function updateGroupAdministrator(member) {
      if (!member || !vm.selectedGroup || vm.selectedGroup.specialGroup) {
        return;
      }

      // ng-change runs after Angular has changed the checkbox. Restore the saved state while the
      // confirmation is open, then apply the requested state only when the user confirms it.
      var makeAdministrator = !!member.administrator;
      member.administrator = !makeAdministrator;
      if (!canAdministerSelectedGroup() || vm.detailsPending || vm.selectedGroup.$$membersPending ||
          (!makeAdministrator && isOnlyGroupAdministrator(member))) {
        return;
      }

      var group = vm.selectedGroup;
      UIMessageService.confirmedExecution(function () {
        if (vm.selectedGroup !== group || vm.detailsPending || group.$$membersPending ||
            !canAdministerSelectedGroup() || group.users.indexOf(member) === -1 ||
            (!makeAdministrator && isOnlyGroupAdministrator(member))) {
          return;
        }
        member.administrator = makeAdministrator;
        saveMembers();
      }, makeAdministrator ?
          'DASHBOARD.groups.confirmAdministratorAssignTitle' :
          'DASHBOARD.groups.confirmAdministratorRemoveTitle', makeAdministrator ?
          'DASHBOARD.groups.confirmAdministratorAssign' :
          'DASHBOARD.groups.confirmAdministratorRemove', 'GENERIC.Ok', {
        user: getUserName(member.user),
        group: groupName(vm.selectedGroup)
      });
    }

    function saveMembers() {
      var group = vm.selectedGroup;
      // Each replacement must wait for the preceding response to advance the membership ETag.
      group.$$membersPending = true;
      resourceService.updateGroupMembers(group, function () {
        group.$$membersPending = false;
        UIMessageService.flashSuccess('SERVER.GROUPS.update.success', {title: groupName(group)}, 'GENERIC.Updated');
      }, function (error) {
        // Membership changes are optimistic in the UI. Reload the server representation on failure
        // so an unsaved row or administrator change is not presented as current state.
        if (vm.selectedGroup === group) {
          loadMembers(group);
        }
        UIMessageService.showBackendError('SERVER.GROUPS.update.error', error);
      });
    }
  }
});
