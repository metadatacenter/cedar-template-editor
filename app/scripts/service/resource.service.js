'use strict';

define([
      'angular'
    ], function (angular) {
      angular.module('cedar.templateEditor.service.resourceService', [])
          .service('resourceService', resourceService);

      resourceService.$inject = [
        '$rootScope',
        'AuthorizedBackendService',
        'HttpBuilderService',
        'UISettingsService',
        'UIUtilService',
        'UrlService',
        'DataManipulationService',
        'CedarUser',
        'CONST',
        '$q'
      ];

      function resourceService($rootScope, authorizedBackendService, httpBuilderService, uiSettingsService,
                               uiUtilService, urlService, DataManipulationService, CedarUser, CONST, $q) {

        var searchTerm = null;
        var categoryId = null;
        var service = {
          createFolder             : createFolder,
          deleteFolder             : deleteFolder,
          deleteResource           : deleteResource,
          getFacets                : getFacets,
          getResourceReport        : getResourceReport,
          getTemplateReport        : getTemplateReport,
          getResourceDetail        : getResourceDetail,
          getResourceDetailFromId  : getResourceDetailFromId,
          getCurrentResource       : getCurrentResource,
          getResources             : getResources,
          searchResources          : searchResources,
          categorySearchResources  : categorySearchResources,
          getSearchResourcesPromise: getSearchResourcesPromise,
          hasMetadata              : hasMetadata,
          sharedWithMeResources    : sharedWithMeResources,
          sharedWithEverybodyResources    : sharedWithEverybodyResources,
          specialFolders           : specialFolders,
          updateFolder             : updateFolder,
          copyResourceToWorkspace  : copyResourceToWorkspace,
          copyResource             : copyResource,
          moveResource             : moveResource,
          getResourceShare         : getResourceShare,
          setResourceShare         : setResourceShare,
          transferResourceOwnership: transferResourceOwnership,
          createUserSearch         : createUserSearch,
          getGroups                : getGroups,
          getGroup                 : getGroup,
          createGroup              : createGroup,
          updateGroup              : updateGroup,
          deleteGroup              : deleteGroup,
          getGroupMembers          : getGroupMembers,
          updateGroupMembers       : updateGroupMembers,
          canView                  : canView,
          canEdit                  : canEdit,
          canCreate                : canCreate,
          canCopyInto              : canCopyInto,
          canMoveInto              : canMoveInto,
          canCopy                  : canCopy,
          canDelete                : canDelete,
          canMove                  : canMove,
          canTransferOwnership     : canTransferOwnership,
          canManageGrants          : canManageGrants,
          canPublish               : canPublish,
          canMakeOpen              : canMakeOpen,
          canMakeNotOpen           : canMakeNotOpen,
          canOpenOpen              : canOpenOpen,
          canOpenDatacite          : canOpenDatacite,
          canCreateDraft           : canCreateDraft,
          canPopulate              : canPopulate,
          publishResource          : publishResource,
          createDraftResource      : createDraftResource,
          makeArtifactOpen         : makeArtifactOpen,
          makeArtifactNotOpen      : makeArtifactNotOpen,
          makeFolderOpen           : makeFolderOpen,
          makeFolderNotOpen        : makeFolderNotOpen,
          renameNode               : renameNode,
          validateResource         : validateResource,
          hasCapability            : hasCapability,
          hasAvailableAction       : hasAvailableAction,
          canDo                    : canDo
        };
        return service;

        /**
         * Service methods.
         */

        function createFolder(parentFolderId, name, description, successCallback, errorCallback) {
          var url = urlService.folders();
          var payload = {
            folderId            : parentFolderId,
            "schema:name"       : name,
            "schema:description": description
          };
          authorizedBackendService.doCall(
              httpBuilderService.post(url, payload),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function deleteResource(resource, successCallback, errorCallback) {
          var url;
          var id = resource['@id'];
          switch (resource.resourceType) {
            case CONST.resourceType.FIELD:
              url = urlService.getTemplateField(id);
              break;
            case CONST.resourceType.FOLDER:
              url = urlService.getFolder(id);
              break;
            case CONST.resourceType.TEMPLATE:
              url = urlService.getTemplate(id);
              break;
            case CONST.resourceType.ELEMENT:
              url = urlService.getTemplateElement(id);
              break;
            case CONST.resourceType.INSTANCE:
              url = urlService.getTemplateInstance(id);
              break;
          }
          deleteCurrent(url, successCallback, errorCallback);
        }

        function deleteFolder(folderId, successCallback, errorCallback) {
          var url = urlService.folders() + '/' + encodeURIComponent(folderId);
          deleteCurrent(url, successCallback, errorCallback);
        }

        // Search and folder listings do not carry a single-resource validator. Read the current
        // representation after the user confirms deletion, then condition the DELETE on exactly that
        // revision so a concurrent change cannot be removed unnoticed.
        function deleteCurrent(url, successCallback, errorCallback) {
          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                authorizedBackendService.doCall(
                    httpBuilderService.delete(url, response.data),
                    function (deleteResponse) {
                      successCallback(deleteResponse.data);
                    },
                    errorCallback
                );
              },
              errorCallback
          );
        }

        // Load the mutable representation when editing begins. Search and folder-content rows do
        // not carry per-item response headers, so their summaries cannot safely seed If-Match.
        function getCurrentResource(resource, successCallback, errorCallback) {
          var url;
          var id = resource['@id'];
          switch (resource.resourceType) {
            case CONST.resourceType.FIELD:
              url = urlService.getTemplateField(id);
              break;
            case CONST.resourceType.FOLDER:
              url = urlService.getFolder(id);
              break;
            case CONST.resourceType.TEMPLATE:
              url = urlService.getTemplate(id);
              break;
            case CONST.resourceType.ELEMENT:
              url = urlService.getTemplateElement(id);
              break;
            case CONST.resourceType.INSTANCE:
              url = urlService.getTemplateInstance(id);
              break;
          }
          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                response.data.resourceType = resource.resourceType;
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function getFacets(successCallback, errorCallback) {
          var dummyData = {
            facets: {
              "author": {
                "totalCount": 245,
                "nodes"     : [
                  {
                    "label"          : "Author 1",
                    "key"            : "authorIdFromIndex1",
                    "numberOfMatches": 6,
                    "selected"       : true,
                    "hasChildren"    : false
                  },
                  {
                    "label"          : "Author 2",
                    "key"            : "authorIdFromIndex2",
                    "numberOfMatches": 7,
                    "selected"       : false,
                    "hasChildren"    : false
                  },
                  {
                    "label"          : "Author 3",
                    "key"            : "authorIdFromIndex3",
                    "numberOfMatches": 8,
                    "selected"       : false,
                    "hasChildren"    : false
                  }
                ]
              },
              "status": {
                "totalCount": 3,
                "nodes"     : [
                  {
                    "label"          : "Draft",
                    "key"            : "draft",
                    "numberOfMatches": 20,
                    "selected"       : false,
                    "hasChildren"    : false
                  },
                  {
                    "label"          : "Complete",
                    "key"            : "complete",
                    "numberOfMatches": 255,
                    "selected"       : false,
                    "hasChildren"    : false
                  },
                  {
                    "label"          : "Reviewed",
                    "key"            : "reviewed",
                    "numberOfMatches": 10,
                    "selected"       : false,
                    "hasChildren"    : false
                  }
                ]
              },
              "term"  : {
                "totalCount": 8,
                "nodes"     : [
                  {
                    "label"          : "CTO",
                    "key"            : "CTO",
                    "numberOfMatches": 3,
                    "selected"       : false,
                    "hasChildren"    : false
                  },
                  {
                    "label"          : "ICD",
                    "key"            : "ICD",
                    "numberOfMatches": 10,
                    "selected"       : false,
                    "hasChildren"    : false
                  },
                  {
                    "label"          : "SNOMED-CT",
                    "key"            : "SNOMED-CT",
                    "numberOfMatches": 6,
                    "selected"       : false,
                    "hasChildren"    : true,
                    "nodes"          : [
                      {
                        "label"          : "Influenza",
                        "key"            : "INF",
                        "numberOfMatches": 6,
                        "hasChildren"    : true,
                        "nodes"          : [
                          {
                            "label"          : "Influenza Type A",
                            "key"            : "INFA",
                            "numberOfMatches": 6,
                            "selected"       : false,
                            "hasChildren"    : false
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            }
          };
          var response = {data: dummyData};
          successCallback(response.data);
          return;
        }

        function getResourceDetailFromId(id, nodeType, successCallback, errorCallback) {
          var url;

          switch (nodeType) {
            case CONST.resourceType.FOLDER:
              url = urlService.folders() + '/' + encodeURIComponent(id);
              break;
            case CONST.resourceType.FIELD:
              url = urlService.getTemplateField(id) + '/report';
              break;
            case CONST.resourceType.ELEMENT:
              url = urlService.getTemplateElement(id) + '/report';
              break;
            case CONST.resourceType.TEMPLATE:
              url = urlService.getTemplate(id) + '/report';
              break;
            case CONST.resourceType.INSTANCE:
              url = urlService.getTemplateInstance(id) + '/report';
              break;
          }
          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function getResourceDetail(resource, successCallback, errorCallback) {
          var url;
          var id = resource['@id'];
          switch (resource.resourceType) {
            case CONST.resourceType.FOLDER:
              url = urlService.folders() + '/' + encodeURIComponent(id);
              break;
            case CONST.resourceType.ELEMENT:
              url = urlService.getTemplateElement(id) + '/details';
              break;
            case CONST.resourceType.FIELD:
              url = urlService.getTemplateField(id) + '/details';
              break;
            case CONST.resourceType.TEMPLATE:
              url = urlService.getTemplate(id) + '/details';
              break;
            case CONST.resourceType.INSTANCE:
              url = urlService.getTemplateInstance(id) + '/details';
              break;
          }
          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function getTemplateReport(id, successCallback, errorCallback) {
          var url = urlService.getTemplate(id) + '/report';
          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function getResourceReport(resource, successCallback, errorCallback) {
          var url;
          var id = resource['@id'];
          switch (resource.resourceType) {
            case CONST.resourceType.FOLDER:
              url = urlService.folders() + '/' + encodeURIComponent(id);
              break;
            case CONST.resourceType.ELEMENT:
              url = urlService.getTemplateElement(id) + '/report';
              break;
            case CONST.resourceType.FIELD:
              url = urlService.getTemplateField(id) + '/report';
              break;
            case CONST.resourceType.TEMPLATE:
              url = urlService.getTemplate(id) + '/report';
              break;
            case CONST.resourceType.INSTANCE:
              url = urlService.getTemplateInstance(id) + '/report';
              break;
          }
          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function validateResource(resource, resourceType, successCallback, errorCallback) {

          var url = urlService.validateResource(resourceType);
          authorizedBackendService.doCall(
              httpBuilderService.post(url, resource),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function getResources(options, successCallback, errorCallback) {

          if (options == null) {
            options = {};
          }

          var params = {};
          var baseUrl = urlService.folders();
          if (options.path) {
            baseUrl += '/contents';
            params['path'] = options.path;
          }
          if (options.folderId) {
            baseUrl += '/' + encodeURIComponent(options.folderId) + '/contents';
          }

          addCommonParameters(params, options);

          var url = $rootScope.util.buildUrl(baseUrl, params);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        // return the search results
        function searchResources(searchTerm, options, successCallback, errorCallback) {
          if (options == null) {
            options = {};
          }
          this.searchTerm = searchTerm;
          var params = {};
          var baseUrl = urlService.search();

          if (searchTerm == 'null') {
            searchTerm = '';
          }

          if (searchTerm) {
            params['q'] = searchTerm;
          }

          addCommonParameters(params, options);

          var url = $rootScope.util.buildUrl(baseUrl, params);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function categorySearchResources(categoryId, options, successCallback, errorCallback) {
          if (options == null) {
            options = {};
          }
          this.categoryId = categoryId;
          var params = {};
          var baseUrl = urlService.search();

          if (categoryId == 'null') {
            categoryId = '';
          }

          if (categoryId) {
            params['category_id'] = categoryId;
          }

          addCommonParameters(params, options);

          var url = $rootScope.util.buildUrl(baseUrl, params);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        // does a template have at least one instance?
        function hasMetadata(id, options, successCallback, errorCallback) {
          if (options == null) {
            options = {};
          }

          var params = {};
          var baseUrl = urlService.search();

          if (id == 'null') {
            id = '';
          }

          if (id) {
            params['is_based_on'] = id;
          }

          addCommonParameters(params, options);
          delete params['resource_types'];

          var url = $rootScope.util.buildUrl(baseUrl, params);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        // return the promise instead of the result
        function getSearchResourcesPromise(searchTerm, options, successCallback, errorCallback) {
          if (options == null) {
            options = {};
          }
          this.searchTerm = searchTerm;
          var params = {};
          var baseUrl = urlService.search();

          if (searchTerm == 'null') {
            searchTerm = '';
          }

          if (searchTerm) {
            params['q'] = searchTerm;
          }

          addCommonParameters(params, options);

          var url = $rootScope.util.buildUrl(baseUrl, params);

          return authorizedBackendService.getHttpPromise(httpBuilderService.get(url)).then(function (response) {
            return successCallback(response);
          }).catch(function (err) {
            return errorCallback(err);
          });
        };

        function sharedWithMeResources(options, successCallback, errorCallback) {
          if (options == null) {
            options = {};
          }
          var params = {};
          var baseUrl = urlService.sharedWithMe();

          addCommonParameters(params, options);

          var url = $rootScope.util.buildUrl(baseUrl, params);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function sharedWithEverybodyResources(options, successCallback, errorCallback) {
          if (options == null) {
            options = {};
          }
          var params = {};
          var baseUrl = urlService.sharedWithEverybody();

          addCommonParameters(params, options);

          var url = $rootScope.util.buildUrl(baseUrl, params);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function specialFolders(options, successCallback, errorCallback) {
          if (options == null) {
            options = {};
          }
          var params = {};
          var baseUrl = urlService.specialFolders();

          addCommonParameters(params, options);

          var url = $rootScope.util.buildUrl(baseUrl, params);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }


        // private function
        function addCommonParameters(params, options) {
          var resourceTypes = options.resourceTypes || uiSettingsService.getResourceTypeFilters().map(function (obj) {
            return obj.resourceType
          });
          params['resource_types'] = resourceTypes.join(',');
          if (angular.isArray(options.sort)) {
            params['sort'] = options.sort.join(',');
          } else {
            params['sort'] = options.sort;
          }
          if ('limit' in options) {
            params['limit'] = options.limit;
          }
          if ('offset' in options) {
            params['offset'] = options.offset;
          }
          if ('version' in options) {
            params['version'] = options.version;
          }
          if ('publicationStatus' in options) {
            params['publication_status'] = options.publicationStatus;
          }
        }

        function updateFolder(folder, successCallback, errorCallback) {
          var url = urlService.getFolder(folder['@id']);

          // A folder write accepts the name and the description, through PATCH. The
          // folder document read from the server carries its identifier and provenance as well, and
          // the endpoint refuses those. The original object still goes to the request builder,
          // which takes the ETag from it.
          var payload = {
            "schema:name"       : folder['schema:name'],
            "schema:description": folder['schema:description']
          };

          authorizedBackendService.doCall(
              httpBuilderService.patchMerge(url, payload, folder),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );

        }

        function copyResourceToWorkspace(resource, newTitle, successCallback, errorCallback) {
          var postData = {};
          postData['@id'] = resource['@id'];
          postData['targetFolderId'] = CedarUser.getHomeFolderId();
          postData['nameTemplate'] = newTitle;
          var url = urlService.copyResourceToFolder();
          authorizedBackendService.doCall(
              httpBuilderService.post(url, postData),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function copyResource(resource, folderId, newTitle, successCallback, errorCallback) {
          var postData = {};
          postData['@id'] = resource['@id'];
          postData['targetFolderId'] = folderId;
          postData['nameTemplate'] = newTitle;
          var url = urlService.copyResourceToFolder();
          authorizedBackendService.doCall(
              httpBuilderService.post(url, postData),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function moveResource(resource, folderId, successCallback, errorCallback) {
          // Listing rows do not carry a resource validator. Read the graph representation immediately
          // before moving, then condition the command on exactly what the user chose to move.
          getResourceDetail(resource, function (current) {
            // The command names what to move and where. The resource type used to travel with it
            // and was never read, and the endpoint refuses a property it does not accept.
            var postData = {};
            postData['@id'] = resource['@id'];
            postData['targetFolderId'] = folderId;
            var request = httpBuilderService.post(urlService.moveNodeToFolder(), postData);
            if (current.$$cedarEtag != null) {
              request.headers = {'If-Match': current.$$cedarEtag};
            }
            authorizedBackendService.doCall(request, successCallback, errorCallback);
          }, errorCallback);
        }

        function publishResource(resource, newVersion, successCallback, errorCallback) {
          var postData = {};
          postData['newVersion'] = newVersion;
          var baseUrl = resourceUrl(resource);
          authorizedBackendService.doCall(
              httpBuilderService.get(baseUrl),
              function (currentResponse) {
                var request = httpBuilderService.patch(baseUrl + "/publication", postData);
                var etag = currentResponse && currentResponse.headers ? currentResponse.headers('ETag') : null;
                if (etag != null) {
                  request.headers = {'If-Match': etag};
                }
                authorizedBackendService.doCall(
                    request,
                    function (response) {
                      successCallback(response.data);
                    },
                    errorCallback
                );
              },
              errorCallback
          );
        }

        function createDraftResource(resource, folderId, newVersion, propagateSharing, newFolderName, successCallback, errorCallback) {
          var postData = {};
          postData['@id'] = resource['@id'];
          postData['newVersion'] = newVersion;
          postData['folderId'] = folderId;
          postData['propagateSharing'] = propagateSharing;
          postData['newFolderName'] = newFolderName;
          var url = urlService.createDraftResource();
          authorizedBackendService.doCall(
              httpBuilderService.post(url, postData),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function resourceUrl(resource) {
          var id = resource['@id'];
          switch (resource.resourceType) {
            case CONST.resourceType.FOLDER:
              return urlService.getFolder(id);
            case CONST.resourceType.ELEMENT:
              return urlService.getTemplateElement(id);
            case CONST.resourceType.FIELD:
              return urlService.getTemplateField(id);
            case CONST.resourceType.TEMPLATE:
              return urlService.getTemplate(id);
            case CONST.resourceType.INSTANCE:
              return urlService.getTemplateInstance(id);
          }
        }

        function changeOpenState(resource, open, successCallback, errorCallback) {
          // Folder/search rows are summaries and carry no trustworthy graph-record validator.
          // Read /details immediately before the change, then condition the PATCH on that ETag.
          getResourceDetail(resource, function (current) {
            var request = httpBuilderService.patchMerge(resourceUrl(resource), {'isOpen': open});
            if (current.$$cedarEtag != null) {
              request.headers['If-Match'] = current.$$cedarEtag;
            }
            authorizedBackendService.doCall(
                request,
                function (response) {
                  successCallback(response.data);
                },
                errorCallback
            );
          }, errorCallback);
        }

        function makeArtifactOpen(resource, successCallback, errorCallback) {
          changeOpenState(resource, true, successCallback, errorCallback);
        }

        function makeArtifactNotOpen(resource, successCallback, errorCallback) {
          changeOpenState(resource, false, successCallback, errorCallback);
        }

        function makeFolderOpen(resource, successCallback, errorCallback) {
          changeOpenState(resource, true, successCallback, errorCallback);
        }

        function makeFolderNotOpen(resource, successCallback, errorCallback) {
          changeOpenState(resource, false, successCallback, errorCallback);
        }

        function getResourceShare(resource, successCallback, errorCallback) {
          var url;
          var id = resource['@id'];
          switch (resource.resourceType) {
            case CONST.resourceType.FOLDER:
              url = urlService.folderPermission(id);
              break;
            case CONST.resourceType.ELEMENT:
              url = urlService.templateElementPermission(id);
              break;
            case CONST.resourceType.TEMPLATE:
              url = urlService.templatePermission(id);
              break;
            case CONST.resourceType.INSTANCE:
              url = urlService.templateInstancePermission(id);
              break;
            case CONST.resourceType.FIELD:
              url = urlService.templateFieldPermission(id);
              break;
          }
          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        // The permissions payload the server returns is wider than the one it accepts: a grant comes
        // back carrying the user's name and email, and goes in carrying an identifier alone. The
        // request types reject anything else, so narrow the object read from the server rather than
        // echoing it back. The original object is still handed to the request builder, which takes
        // the ETag from it.
        function permissionsRequestOf(permissions) {
          function reference(node) {
            return node && node['@id'] ? {'@id': node['@id']} : node;
          }

          return {
            owner: reference(permissions.owner),
            userPermissions: (permissions.userPermissions || []).map(function (grant) {
              return {user: reference(grant.user), role: grant.role};
            }),
            groupPermissions: (permissions.groupPermissions || []).map(function (grant) {
              return {group: reference(grant.group), role: grant.role};
            })
          };
        }

        function setResourceShare(resource, permissions, successCallback, errorCallback) {
          var url;
          var id = resource['@id'];
          switch (resource.resourceType) {
            case CONST.resourceType.FOLDER:
              url = urlService.folderPermission(id);
              break;
            case CONST.resourceType.ELEMENT:
              url = urlService.templateElementPermission(id);
              break;
            case CONST.resourceType.TEMPLATE:
              url = urlService.templatePermission(id);
              break;
            case CONST.resourceType.INSTANCE:
              url = urlService.templateInstancePermission(id);
              break;
            case CONST.resourceType.FIELD:
              url = urlService.templateFieldPermission(id);
              break;
          }
          authorizedBackendService.doCall(
              httpBuilderService.put(url, permissionsRequestOf(permissions), permissions),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function transferResourceOwnership(resource, newOwnerId, permissions, successCallback, errorCallback) {
          var payload = {newOwnerId: newOwnerId};
          var request = httpBuilderService.patch(resourceUrl(resource) + "/permissions", payload);
          if (permissions.$$cedarEtag != null) {
            request.headers = {'If-Match': permissions.$$cedarEtag};
          }
          authorizedBackendService.doCall(
              request,
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function withPrincipalPageSize(url) {
          return url + (url.indexOf('?') === -1 ? '?' : '&') + 'limit=500';
        }

        function resolvePrincipalPage(baseUrl, next) {
          var fallbackOrigin = 'https://cedar.local';
          try {
            var base = new URL(baseUrl, fallbackOrigin);
            var target = new URL(next, base);
            if (target.origin !== base.origin) {
              return null;
            }
            return {
              key: target.href,
              requestUrl: /^https?:\/\//i.test(baseUrl) ? target.href : target.pathname + target.search
            };
          } catch (e) {
            return null;
          }
        }

        // Reads every page, or only as many as it takes until enough(rows) holds. Resolving the promise
        // `abandoned` cancels the request under way.
        function getPrincipalPages(url, key, successCallback, errorCallback, enough, abandoned) {
          var maxPages = 200;
          var rows = [];
          var visited = {};
          var pageCount = 0;
          function read(next) {
            var resolved = resolvePrincipalPage(url, next);
            if (!resolved || visited[resolved.key] || pageCount >= maxPages) {
              errorCallback({data: {message: 'Invalid principal pagination'}});
              return;
            }
            visited[resolved.key] = true;
            pageCount++;
            var request = httpBuilderService.get(resolved.requestUrl);
            if (abandoned) {
              request.timeout = abandoned;
            }
            authorizedBackendService.doCall(request, function (response) {
              if (!response.data || !Array.isArray(response.data[key])) {
                errorCallback({data: {message: 'Invalid principal page'}});
                return;
              }
              rows = rows.concat(response.data[key]);
              if (response.data.paging && response.data.paging.next && !(enough && enough(rows))) {
                read(response.data.paging.next);
              } else {
                var result = angular.copy(response.data);
                result[key] = rows;
                successCallback(result);
              }
            }, errorCallback);
          }
          read(url);
        }

        // Finds users by name for one picker, so that no page reads the whole user directory. A new
        // search replaces the one before it: that request is cancelled and its promise never settles,
        // since a rejection would make the typeahead drop the matches it shows.
        function createUserSearch() {
          var running = null;
          var answered = null;
          var entered = null;

          function cancel() {
            if (running) {
              running.resolve();
              running = null;
            }
          }

          // Promises the users whose name contains the text and whom accept(user) admits. The server
          // pages the matches in name order, and pages are read until `wanted` users are admitted or
          // no matches remain.
          function find(text, accept, wanted) {
            cancel();
            answered = null;
            var search = running = $q.defer();
            var result = $q.defer();
            getPrincipalPages(urlService.getUsers() + '?limit=50&q=' + encodeURIComponent(text), 'users',
                function (response) {
                  if (running !== search) { return; }
                  running = null;
                  answered = text;
                  result.resolve(response.users.filter(accept));
                },
                function (error) {
                  if (running !== search) { return; }
                  running = null;
                  result.reject(error);
                },
                function (users) {
                  return users.filter(accept).length >= wanted;
                },
                search.promise);
            return result.promise;
          }

          return {
            find       : find,
            cancel     : cancel,
            // Whether the matches shown are those for this text.
            hasAnswered: function (text) {
              return answered === text;
            },
            // Enter pressed before the search has answered is remembered, and any other key or leaving
            // the input forgets it.
            keyPressed : function (event) {
              var text = event.target.value.trim();
              entered = event.which === 13 && text && answered !== text ? text : null;
            },
            left       : function () {
              entered = null;
            },
            // Whether Enter is waiting for this text's best match.
            isAwaited  : function (text) {
              return entered !== null && entered === text;
            }
          };
        }

        function getGroups(successCallback, errorCallback) {
          getPrincipalPages(withPrincipalPageSize(urlService.getGroups()), 'groups', successCallback, errorCallback);
        }

        function getGroup(id, successCallback, errorCallback) {
          authorizedBackendService.doCall(
              httpBuilderService.get(urlService.getGroup(id)),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function createGroup(name, description, successCallback, errorCallback) {
          var url = urlService.getGroups();
          var payload = {
            "schema:name"       : name,
            "schema:description": description
          };
          authorizedBackendService.doCall(
              httpBuilderService.post(url, payload),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        // A group write accepts the name and the description. The document read from the server
        // carries its identifier, provenance and source hash as well, and the server refuses those
        // rather than dropping them in silence, so narrow the object read from the server rather
        // than echoing it back.
        function groupWriteRequestOf(group) {
          return {
            "schema:name"       : group['schema:name'],
            "schema:description": group['schema:description']
          };
        }

        function updateGroup(group, successCallback, errorCallback) {
          var url = urlService.getGroup(group['@id']);

          // The original object is still handed to the request builder, which takes the ETag from it.
          authorizedBackendService.doCall(
              httpBuilderService.put(url, groupWriteRequestOf(group), group),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function deleteGroup(group, successCallback, errorCallback) {
          var url = urlService.getGroup(group['@id']);

          authorizedBackendService.doCall(
              httpBuilderService.delete(url, group),
              function (response) {
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function getGroupMembers(group, successCallback, errorCallback) {
          var url = urlService.getGroupMembers(group['@id']);

          authorizedBackendService.doCall(
              httpBuilderService.get(url),
              function (response) {
                group.$$cedarMembershipEtag = response.data.$$cedarEtag;
                successCallback(response.data);
              },
              errorCallback
          );
        }

        function updateGroupMembers(group, successCallback, errorCallback) {
          var url = urlService.getGroupMembers(group['@id']);

          // The membership the server returns carries each user's name and email; the request it
          // accepts carries an identifier, a membership flag and an administrator flag. Narrow
          // rather than echo, or the request is refused.
          var payload = {};
          payload.users = (group.users || []).map(function (membership) {
            var user = membership.user;
            return {
              user: user && user['@id'] ? {'@id': user['@id']} : user,
              administrator: membership.administrator,
              member: membership.member
            };
          });
          payload.$$cedarEtag = group.$$cedarMembershipEtag;

          authorizedBackendService.doCall(
              httpBuilderService.put(url, angular.toJson(payload), payload),
              function (response) {
                group.$$cedarMembershipEtag = payload.$$cedarEtag;
                successCallback(response.data);
              },
              errorCallback
          );
        }

        /* permissions */

        function canDo(resource, permission) {
          if (resource != null) {
            var perms = resource.currentUserPermissions;
            if (perms != null) {
              return perms[permission];
            }
          }
          return false;
        }

        function hasCapability(resource, capability) {
          return hasPermissionValue(resource, 'capabilities', capability);
        }

        function hasAvailableAction(resource, action) {
          return hasPermissionValue(resource, 'availableActions', action);
        }

        function hasPermissionValue(resource, property, value) {
          if (resource != null && resource.currentUserPermissions != null) {
            var values = resource.currentUserPermissions[property];
            return Array.isArray(values) && values.indexOf(value) !== -1;
          }
          return false;
        }

        function canView(resource) {
          return this.hasCapability(resource, 'readResource');
        }

        function canEdit(resource) {
          return this.hasCapability(resource, 'updateResource');
        }

        function canCreate(resource) {
          return this.hasCapability(resource, 'createInFolder');
        }

        function canCopyInto(resource) {
          return this.hasCapability(resource, 'copyIntoFolder');
        }

        function canMoveInto(resource) {
          return this.hasCapability(resource, 'moveIntoFolder');
        }

        function canCopy(resource) {
          return this.hasAvailableAction(resource, 'copyFromResource');
        }

        function canDelete(resource) {
          return this.hasCapability(resource, 'deleteResource');
        }

        function canMove(resource) {
          return this.hasCapability(resource, 'moveResource');
        }

        function canTransferOwnership(resource) {
          return this.hasCapability(resource, 'transferOwnership');
        }

        function canManageGrants(resource) {
          return this.hasCapability(resource, 'manageGrants');
        }

        function canPublish(resource) {
          return this.hasAvailableAction(resource, 'publish');
        }

        function canMakeOpen(resource) {
          return this.hasAvailableAction(resource, 'enableOpenView');
        }

        function canMakeNotOpen(resource) {
          return this.hasAvailableAction(resource, 'disableOpenView');
        }

        function canOpenOpen(resource) {
          return resource.hasOwnProperty('isOpen') && resource['isOpen'];
        }

        function canOpenDatacite(resource) {
          switch (resource.resourceType) {
            case CONST.resourceType.FIELD:
              return false;
            case CONST.resourceType.FOLDER:
              return false;
            case CONST.resourceType.TEMPLATE:
              return true;
            case CONST.resourceType.ELEMENT:
              return false;
            case CONST.resourceType.INSTANCE:
              return true;
          }
          return false;
        }

        function canCreateDraft(resource) {
          return this.hasAvailableAction(resource, 'createDraft');
        }

        function canPopulate(resource) {
          return this.hasAvailableAction(resource, 'populate');
        }

        function renameNode(resource, name, description) {
          let command = {};
          if (name != null) {
            command["schema:name"] = name;
          }
          if (description != null) {
            command["schema:description"] = description;
          }
          var request = httpBuilderService.patchMerge(resourceUrl(resource), angular.toJson(command));
          if (resource.$$cedarEtag != null) {
            request.headers['If-Match'] = resource.$$cedarEtag;
          }
          return request;
        }

      }

    }
)
;
