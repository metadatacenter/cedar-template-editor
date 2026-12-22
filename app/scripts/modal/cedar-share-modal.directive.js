'use strict';

define([
      'angular',
      'cedar/template-editor/service/cedar-user',
    ], function (angular) {
      angular.module('cedar.templateEditor.modal.cedarShareModalDirective', [
        'cedar.templateEditor.service.cedarUser'
      ]).directive('cedarShareModal', cedarShareModalDirective);

      cedarShareModalDirective.$inject = ['CedarUser'];

      /**
       *
       * share and group modal
       *
       */
      function cedarShareModalDirective(CedarUser) {

        cedarShareModalController.$inject = [
          '$q',
          '$timeout',
          '$scope',
          '$translate',
          '$uibModal',
          'CedarUser',
          'resourceService',
          'UIMessageService',
          'UISettingsService',
          'AuthorizedBackendService',
          'CONST'
        ];

        function cedarShareModalController($q, $timeout, $scope, $translate, $uibModal, CedarUser,
                                           resourceService,
                                           UIMessageService, UISettingsService,
                                           AuthorizedBackendService, CONST) {


          var vm = this;

          // shares
          vm.canView = canView;
          vm.canEdit = canEdit;
          vm.canTransferOwnership = canTransferOwnership;
          vm.canManageGrants = canManageGrants;
          vm.saveShare = saveShare;
          vm.permissionsBusy = permissionsBusy;
          vm.permissionsPending = false;
          vm.permissionsSaving = false;
          var permissionsRead = 0;
          var shareOpening = 0;
          vm.getNode = getNode;
          vm.addShare = addShare;
          vm.removeShare = removeShare;
          vm.updateUserPermission = updateUserPermission;
          vm.clearTypeAheadUser = clearTypeAheadUser;
          vm.clearTypeAheadGroup = clearTypeAheadGroup;
          vm.selectedGroupId = null;
          vm.selectedNodeId = null;
          vm.giveNodeRole = 'viewer';
          vm.resourcePermissions = null;
          vm.shares = null;
          vm.resourceNodes = null;
          vm.selectedResource = null;
          vm.typeaheadUser = null;
          vm.autoCompleteUserId = null;
          vm.getName = getName;
          vm.getResourceName = getResourceName;
          vm.getResourceType = getResourceType;
          vm.getResourceTypeLabel = getResourceTypeLabel;
          vm.isFolder = isFolder;
          vm.getPrincipalTypeLabel = getPrincipalTypeLabel;
          vm.findPrincipals = findPrincipals;
          vm.mayChoosePrincipal = mayChoosePrincipal;
          var userSearch = resourceService.createUserSearch();
          vm.userSearch = userSearch;
          vm.principalSelected = principalSelected;
          vm.addSelectedShare = addSelectedShare;
          vm.requestOwnershipTransfer = requestOwnershipTransfer;
          vm.ownershipTransferPending = false;
          vm.incomplete = incomplete;

          // groups
          vm.addGroup = addGroup;
          vm.createGroup = createGroup;
          vm.updateGroup = updateGroup;
          vm.deleteGroup = deleteGroup;
          vm.getGroupMembers = getGroupMembers;
          vm.updateGroupMembers = updateGroupMembers;
          vm.updateGroupAdmin = updateGroupAdmin;
          vm.updateGroupPermission = updateGroupPermission;
          vm.groupTypeaheadOnSelect = groupTypeaheadOnSelect;
          vm.addUserToGroup = addUserToGroup;
          vm.removeFromGroup = removeFromGroup;
          vm.canAdministerGroup = canAdministerGroup;
          vm.getSelectedGroup = getSelectedGroup;
          vm.hasSelectedGroup = hasSelectedGroup;
          vm.updateGroupName = updateGroupName;
          vm.updateGroupDescription = updateGroupDescription;
          vm.editingTitle = false;
          vm.editingDescription = false;
          vm.newTitle = '';
          vm.newDescription = '';

          vm.model = {
            "show" : "users",
            "users": {
              "node" : null,
              "role" : 'viewer',
              "user" : null,
              "group" : null,
              "userRole" : 'viewer',
              "groupRole" : 'viewer',
            },
            "groups": {
              "user" : null,
              "group" : null,
              "name" : null,
              "show": "people",
              "removeConfirm": false
            }
          };




          vm.groupAdmins = [];
          vm.showGroupMembers = true;
          vm.resourceGroups = null;


          function incomplete() {
              return   vm.model.users.user || vm.model.users.group ||  vm.model.users.name || vm.model.groups.user ||  vm.model.groups.group ||  vm.model.groups.name || vm.model.groups.removeConfirm;
          };

          /* string utils  */

          // sorting strings
          function dynamicSort(property) {
            var sortOrder = 1;
            if (property[0] === "-") {
              sortOrder = -1;
              property = property.substr(1);
            }
            return function (a, b) {
              if (a.hasOwnProperty(property) && b.hasOwnProperty(property) && a[property] !== null && b[property] !== null) {
                var result = (a[property].toUpperCase() < b[property].toUpperCase()) ? -1 : (a[property].toUpperCase() > b[property].toUpperCase()) ? 1 : 0;
                return result * sortOrder;
              } else {
                return 0;
              }
            }
          }

          /* user permissions  */

          // can this user read the selected resource
          function canView() {
            return resourceService.canView(getSelectedNode());
          }

          // can this user write the selected resource
          function canEdit() {
            return resourceService.canEdit(getSelectedNode());
          }

          // can this user change the owner of the selected resource
          function canTransferOwnership() {
            return resourceService.canTransferOwnership(getSelectedNode());
          }

          // can this user change the permissions of the selected resource
          function canManageGrants() {
            return resourceService.canManageGrants(getSelectedNode());
          }

          // is this user the owner of the selected resource
          function isOwner(node) {
            if (vm.resourcePermissions && vm.resourcePermissions.owner && node) {
              return vm.resourcePermissions.owner['@id'] === node['@id'];
            }
            return false;
          }

          /*  resources */

          function getSelectedNode() {
            return vm.selectedResource;
          }

          function getSelection() {
            return vm.shareResource;
          }

          // get the node for this id
          function getNode(id) {
            // The principal chosen in the picker, who may be a user no list holds.
            var chosen = vm.model.users.node;
            if (chosen && chosen['@id'] === id) {
              return chosen;
            }
            if (vm.resourceNodes) {
              for (var i = 0; i < vm.resourceNodes.length; i++) {
                if (vm.resourceNodes[i]['@id'] === id) {
                  return vm.resourceNodes[i];
                }
              }
            }
            // Existing grants already carry their principal. Their role controls can be ready
            // before the independent group directory finishes loading.
            if (vm.shares) {
              for (var j = 0; j < vm.shares.length; j++) {
                if (vm.shares[j].node['@id'] === id) {
                  return vm.shares[j].node;
                }
              }
            }
          }

          // is this node a user?
          function isUser(node) {
            return node && (!node.hasOwnProperty('resourceType') || node.resourceType === 'user');
          }

          function permissionsBusy() {
            return vm.permissionsPending || vm.ownershipTransferPending;
          }

          // save the modified permissions to the server
          function saveShare(resource) {
            setPermissions(resource, function () {
              UIMessageService.flashSuccess('SERVER.RESOURCE.access.update.success',
                  {resource: getResourceName()}, 'GENERIC.Updated');
            });
          };

          function clearTypeAheadUser() {
            vm.typeaheadUser = null;
          }

          function clearTypeAheadGroup() {
            vm.typeaheadGroup = null;
          }

          // read the permissions from the server
          function getPermissions(resource) {
            var read = ++permissionsRead;
            vm.permissionsPending = true;
            // get the sharing for this resource
            if (!resource && vm.hasSelection()) {
              resource = vm.getSelection();
            }
            var id = resource['@id'];
            resourceService.getResourceShare(
                resource,
                function (response) {
                  if (read !== permissionsRead) {
                    return;
                  }
                  vm.permissionsPending = false;
                  vm.resourcePermissions = response;
                  vm.resourcePermissions.owner.name = getName(vm.resourcePermissions.owner);
                  getShares();
                },
                function (error) {
                  UIMessageService.showBackendError('SERVER.' + resource.resourceType.toUpperCase() + '.load.error', error);
                }
            );
          }

          function getShares() {
            if (vm.resourcePermissions) {
              vm.shares = [];

              for (var i = 0; i < vm.resourcePermissions.groupPermissions.length; i++) {
                var share = {};
                share.role = vm.resourcePermissions.groupPermissions[i].role;
                share.node = vm.resourcePermissions.groupPermissions[i].group;
                share.node.resourceType = 'group';
                vm.shares.push(share);
              }
              for (var i = 0; i < vm.resourcePermissions.userPermissions.length; i++) {
                var share = {};
                share.role = vm.resourcePermissions.userPermissions[i].role;
                share.node = vm.resourcePermissions.userPermissions[i].user;
                share.node.resourceType = 'user';
                share.node['schema:name'] = getName(share.node);
                vm.shares.push(share);
              }
            }
          }

          // write the permissions to the server
          function setPermissions(resource, successCallback) {
            if (permissionsBusy() || !vm.resourcePermissions) {
              return;
            }
            // The next edit must use the ETag returned by this replacement.
            vm.permissionsPending = true;
            vm.permissionsSaving = true;
            // rebuild permissions from shares
            vm.resourcePermissions.groupPermissions = [];
            vm.resourcePermissions.userPermissions = [];
            for (var i = 0; i < vm.shares.length; i++) {
              var share = jQuery.extend(true, {}, vm.shares[i]);

              if (share.node.resourceType === 'user') {
                share.user = share.node;
                delete share.node;
                vm.resourcePermissions.userPermissions.push(share);
              } else {
                share.group = share.node;
                delete share.node;
                vm.resourcePermissions.groupPermissions.push(share);
              }
            }

            var id = resource['@id'];
            resourceService.setResourceShare(
                resource,
                vm.resourcePermissions,
                function () {
                  vm.permissionsPending = false;
                  vm.permissionsSaving = false;
                  if (successCallback) {
                    successCallback();
                  }
                },
                function (error) {
                  vm.permissionsSaving = false;
                  getPermissions(resource);
                  UIMessageService.showBackendError('SERVER.' + resource.resourceType.toUpperCase() + '.load.error', error);
                }
            );
          }

          function initNodes(nodes) {

            var result;
            for (var i = 0; i < nodes.length; i++) {
              nodes[i].name = getName(nodes[i]);
            }
            nodes.sort(dynamicSort("schema:name"));
            if (nodes.length > 0) {
              result = nodes[0]['@id'];
            }
            return result;

          }

          // get all the groups on the system
          function getNodes() {
            var opening = shareOpening;
            resourceService.getGroups(
                function (response) {
                  if (opening !== shareOpening) { return; }
                  vm.resourceGroups = response.groups;
                  vm.selectedGroupId = initNodes(vm.resourceGroups);
                  vm.resourceNodes = vm.resourceGroups.slice();
                  vm.selectedNodeId = vm.selectedGroupId;
                },
                function (error) {
                  UIMessageService.showBackendError('SERVER.GROUPS.load.error', error);
                }
            );
          }

          // remove the share permission on this node
          function removeShare(node, resource) {
            if (permissionsBusy()) {
              return;
            }
            for (var i = 0; i < vm.shares.length; i++) {
              if (node['@id'] === vm.shares[i].node['@id']) {
                vm.shares.splice(i, 1);
                saveShare(resource);
                return;
              }
            }
          }

          // format a name for this node
          function getName(node) {
            var result = "";
            if (node) {
              if (isUser(node)) {
                result = node.firstName + ' ' + node.lastName;
              } else if (node.specialGroup) {
                result = 'Everyone';
              } else {
                result = node['schema:name'];
              }
            }
            return result;
          }

          function getResource() {
            return vm.selectedResource || vm.shareResource;
          }

          function getResourceName() {
            var resource = getResource();
            if (!resource) {
              return '';
            }
            return resource['schema:name'] || resource.name || resource.title || 'Untitled resource';
          }

          function getResourceType() {
            var resource = getResource();
            return resource && resource.resourceType ? resource.resourceType : 'resource';
          }

          function getResourceTypeLabel() {
            var labels = {
              folder: 'Folder',
              template: 'Template',
              element: 'Element',
              field: 'Field',
              instance: 'Metadata instance',
              metadata: 'Metadata instance'
            };
            return labels[getResourceType()] || 'Resource';
          }

          function isFolder() {
            return getResourceType() === 'folder';
          }

          function getPrincipalTypeLabel(node) {
            if (node && node.specialGroup) {
              return 'Built-in group';
            }
            return node && node.resourceType === 'group' ? 'Group' : 'User';
          }

          function isDirectlyShared(node) {
            if (!node || !vm.shares) {
              return false;
            }
            for (var i = 0; i < vm.shares.length; i++) {
              if (vm.shares[i].node['@id'] === node['@id']) {
                return true;
              }
            }
            return false;
          }

          // the users and groups the text finds by name, except the owner and those who have a role
          function findPrincipals(text) {
            if (permissionsBusy()) {
              return [];
            }
            var opening = shareOpening;
            var limit = 8;
            var lowered = text.toLowerCase();
            function offered(node) {
              return !isOwner(node) && !isDirectlyShared(node) && getName(node).toLowerCase().indexOf(lowered) !== -1;
            }
            return userSearch.find(text, offered, limit).then(function (users) {
              // initNodes sorts users and groups into one list by name
              var nodes = users.concat((vm.resourceNodes || []).filter(offered));
              initNodes(nodes);
              if (nodes.length && userSearch.isAwaited(text)) {
                vm.model.users.node = nodes[0];
                principalSelected(nodes[0]);
                return [];
              }
              return nodes.slice(0, limit);
            }, function (error) {
              if (opening === shareOpening && vm.modalVisible) {
                UIMessageService.showBackendError('SERVER.USERS.load.error', error);
              }
              return $q.reject(error);
            });
          }

          // Enter and Tab choose the active match. While a search is under way the matches shown are for
          // the text before it, so neither key chooses one. Enter then chooses the best match once the
          // search answers.
          function mayChoosePrincipal(event) {
            return (event.which === 13 || event.which === 9) && userSearch.hasAnswered(event.target.value.trim());
          }

          function principalSelected(node) {
            vm.model.users.role = 'viewer';
          }

          function addSelectedShare(resource) {
            var node = vm.model.users.node;
            if (!node || permissionsBusy()) {
              return;
            }
            addShare(node['@id'], vm.model.users.role, 'shared-users', resource);
            vm.model.users.node = null;
            vm.model.users.role = 'viewer';
          }

          function requestOwnershipTransfer(user, resource, event) {
            if (event) {
              event.preventDefault();
              event.stopPropagation();
            }
            if (!user || user.resourceType === 'group' || isOwner(user) ||
                !vm.canTransferOwnership() || permissionsBusy()) {
              return;
            }
            var permissions = vm.resourcePermissions;
            UIMessageService.confirmedExecution(function () {
              if (permissionsBusy() || vm.resourcePermissions !== permissions ||
                  vm.shareResource !== resource || !vm.canTransferOwnership()) {
                return;
              }
              vm.ownershipTransferPending = true;
              resourceService.transferResourceOwnership(resource, user['@id'], vm.resourcePermissions,
                  function (response) {
                    vm.ownershipTransferPending = false;
                    if (response) {
                      vm.resourcePermissions = response;
                      vm.resourcePermissions.owner.name = getName(vm.resourcePermissions.owner);
                      getShares();
                    }
                    UIMessageService.flashSuccess('SERVER.RESOURCE.access.ownership.success', {
                      owner: getName(user),
                      resource: getResourceName()
                    }, 'GENERIC.Updated');
                    // Ownership is the authority to transfer ownership. Once it moves, the
                    // current user may have no remaining path to this resource. Close and
                    // refresh instead of leaving a stale, apparently editable dialog open.
                    vm.modalVisible = false;
                    $scope.$emit('refreshWorkspace', [null]);
                  },
                  function (error) {
                    vm.ownershipTransferPending = false;
                    getPermissions(resource);
                    UIMessageService.showBackendError(
                        'SERVER.' + resource.resourceType.toUpperCase() + '.load.error', error);
                  });
            }, 'DASHBOARD.share.confirmOwnershipTitle', 'DASHBOARD.share.confirmOwnership',
                'GENERIC.Ok', {owner: getName(user)});
          }

          // when selected user changes, reset selected permission
          function updateUserPermission(id) {
            if (id) {
              var node = getNode(id);
              if (node.resourceType === 'group' && vm.giveNodeRole === 'owner') {
                vm.giveNodeRole = 'viewer';
              }
            }
          }

          function addUserToGroup(user, group, domId) {

            for (var i = 0; i < group.users.length; i++) {
              if (group.users[i].user['@id'] === user['@id']) {
                return;
              }
            }

            // not there, so add this user
            var member = {};
            member.user = user;
            member.administrator = false;
            member.member = true;
            group.users.push(member);

            updateGroupMembers(group);

            // scroll to this node
            $timeout(function () {
              var scroller = document.getElementById(domId);
              scroller.scrollTop = scroller.scrollHeight;
            });
          }


          // when selected user changes, reset selected permission
          function updateGroupPermission(id) {
            if (id) {
              var node = getNode(id);
              if (node.resourceType === 'group' && vm.giveNodeRole === 'owner') {
                vm.giveNodeRole = 'viewer';
              }
            }
          }

          // update the permission for this node
          function updateShare(node, role, resource) {

            for (var i = 0; i < vm.shares.length; i++) {
              if (node['@id'] === vm.shares[i].node['@id']) {
                vm.shares[i].role = role;
                saveShare(resource);
                return true;
              }
            }
            return false;
          }

          // add this share to the server
          function addShare(id, role, domId, resource) {
            if (permissionsBusy()) {
              return;
            }

            var node = getNode(id);
            var share = {};
            if (node) {

              // can we just update it
              if (!isOwner(node) && !updateShare(node, role, resource)) {

                // create the new share for this group
                share.role = role;
                share.node = node;
                share.node.name = getName(node);
                vm.shares.push(share);
                saveShare(resource);
              }
              // scroll to this node
              $timeout(function () {
                var scroller = document.getElementById(domId);
                scroller.scrollTop = scroller.scrollHeight;
              }, 0, false);
            }
          }

          function isAdmin(id) {
            var index = vm.groupAdmins.indexOf(id);
            return (index > -1);
          }

          function removeFromGroup(section,member) {
            var index = vm.model[section].group.users.indexOf(member);
            if (index > -1) {
              vm.model[section].group.users.splice(index, 1);
              updateGroupMembers(vm.model[section].group);
            }
          }

          function canAdministerGroup() {
            var group = vm.model.groups.group;
            var currentUserId = CedarUser.getUserFullId();
            if (!group || group.specialGroup || !Array.isArray(group.users)) {
              return false;
            }
            return group.users.some(function (entry) {
              return entry.administrator && entry.user && entry.user['@id'] === currentUserId;
            });
          }

          function groupTypeaheadOnSelect(section, item, model, label) {
            var selected = vm.model[section].group;
            resourceService.getGroup(selected['@id'],
                function (current) {
                  angular.extend(selected, current);
                  getGroupMembers(selected);
                  vm.newTitle = selected['schema:name'];
                  vm.newDescription = selected['schema:description'];
                },
                function (error) {
                  UIMessageService.showBackendError('SERVER.GROUPS.load.error', error);
                }
            );
          }

          function addGroup(section, group) {

            vm.resourceGroups.push(group);

            // select the new group
            vm.model[section].group = group;
            vm.model[section].name  = '';


            vm.resourceNodes = vm.resourceGroups.slice();
            vm.selectedNodeId = initNodes(vm.resourceNodes);

            $timeout(function () {
              $scope.$apply();
            });
          }

          // create a new group
          function createGroup(section, name) {
            resourceService.createGroup(name, '',
                function (response) {

                  addGroup(section, response);
                  getGroupMembers(response);

                },
                function (error) {
                  UIMessageService.showBackendError('SERVER.GROUPS.load.error',
                      error);
                }
            );
          }

          function updateGroupDescription(section,description) {
            vm.editingDescription = false;
            if (description.length > 0) {
              vm.model[section].group['schema:description'] = description;
              updateGroup(vm.model[section].group);
            }
          }

          // update the name of the group
          function updateGroupName(section,name) {
            vm.editingTitle = false;
            if (name.length > 0) {
              vm.model[section].group['schema:name'] = name;
              updateGroup(vm.model[section].group);
            }
          }

          // update the details of this group
          function updateGroup(group) {
            resourceService.updateGroup(group,
                function (response) {

                  $timeout(function () {
                    $scope.$apply();
                  });
                },
                function (error) {

                  UIMessageService.showBackendError('SERVER.GROUPS.update.error',
                      error);
                }
            );
          }

          function deleteGroup(section,  resource) {

            var group = vm.model[section].group;
            var id = group['@id'];
            resourceService.deleteGroup(group, function (response) {

                  var i = vm.resourceGroups.indexOf(vm.model[section].group);
                  vm.resourceGroups.splice(i, 1);
                  var j = vm.resourceNodes.indexOf(vm.model[section].group);
                  vm.resourceNodes.splice(j, 1);


                  // remove the shares for this group
                  var update = false;
                  for (var i=0;i<vm.shares.length;i++) {
                    if (id === vm.shares[i].node['@id']) {
                      vm.shares.splice(i, 1);
                      update = true;
                    }
                  }
                  if (update) {
                    saveShare(resource);
                  }

                },
                function (error) {
                  UIMessageService.showBackendError('SERVER.GROUPS.delete.error',
                      error);
                }
            );
          }

          // The roster is read here only to decide whether this user administers the group, which
          // is what reveals the group's own editing controls. Reading it requires administering the
          // group, so a refusal answers that question rather than failing: it means no. Sharing with
          // the group does not depend on the roster and carries on either way, so no message is
          // shown. isGroupAdministrator already reports false when users is unset.
          function getGroupMembers(group, successCallback, errorCallback) {

            resourceService.getGroupMembers(group,
                function (response) {

                  group.users = response.users;


                },
                function (error) {
                  if (error && error.status === 403) {
                    group.users = undefined;
                    return;
                  }
                  UIMessageService.showBackendError('SERVER.GROUPS.load.error',
                      error);
                }
            );
          }

          function updateGroupAdmin(member, group, value, successCallback, errorCallback) {

            var index = group.users.indexOf(member);
            if (index > -1) {
              group.users[index].administrator = value;
              updateGroupMembers(group);
            }
          }

          function updateGroupMembers(group) {

            resourceService.updateGroupMembers(group,
                function (response) {
                },
                function (error) {
                  UIMessageService.showBackendError('SERVER.GROUPS.load.error',
                      error);
                }
            );
          }

          function hasSelectedGroup() {
            return vm.typeaheadGroup != null;
          }

          function getSelectedGroup() {
            return vm.typeaheadGroup;
          }

          // initialize the share dialog
          function openShare(resource) {
            shareOpening++;
            userSearch.cancel();
            vm.selectedResource = null;
            vm.shares = null;
            getResourceDetails(resource);
            vm.selectedNodeId = null;
            vm.selectedGroupId = null;
            vm.giveNodeRole = 'viewer';
            vm.resourceGroups = null;
            vm.resourceNodes = null;
            vm.resourcePermissions = null;
            vm.model.users.node = null;
            vm.model.users.role = 'viewer';
            vm.ownershipTransferPending = false;
            vm.editingTitle = false;
            vm.editingDescription = false;
            vm.newTitle = "";
            vm.newDescription = '';

            getNodes();
            getPermissions(resource);
          }

          // share modal just opened
          $scope.$on('shareModalVisible', function (event, params) {

            var visible = params[0];
            var resource = params[1];

            if (visible && resource) {
              vm.modalVisible = visible;
              vm.shareResource = resource;
              openShare(vm.shareResource);
            }
          });

          // get the resource details which include the share settings
          function getResourceDetails(resource) {
            var opening = shareOpening;
            if (!resource && vm.hasSelection()) {
              resource = vm.getSelection();
            }
            var id = resource['@id'];
            resourceService.getResourceReport(
                resource,
                function (response) {
                  if (opening !== shareOpening) { return; }
                  vm.selectedResource = response;
                },
                function (error) {
                  UIMessageService.showBackendError('SERVER.' + resource.resourceType.toUpperCase() + '.load.error', error);
                }
            );
          }
        }

        let directive = {
          bindToController: {
            shareResource: '=',
            modalVisible : '='
          },
          controller      : cedarShareModalController,
          controllerAs    : 'share',
          restrict        : 'E',
          templateUrl     : 'scripts/modal/cedar-share-modal.directive.html'
        };

        return directive;

      }
    }
);
