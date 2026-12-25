'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.controlledTerm.controlledTermDataService', [])
      .service('controlledTermDataService', controlledTermDataService);

  controlledTermDataService.$inject = ['UIMessageService', 'ControlledTermHttpService', 'AuthorizedBackendService', '$translate', '$q'];

  function controlledTermDataService(UIMessageService, ControlledTermHttpService, AuthorizedBackendService, $translate, $q) {

    var ontologiesCache = {};
    var ontologyTermCounts = {};    // acronym -> promise of a count, so each ontology is asked for once

    // The ontology cache loads once per page. The load can fail — most often just after a redeploy,
    // while the terminology server is cold and BioPortal adds seconds — and when it does the empty
    // cache must not be latched for the life of the page. These three fields replace the old boolean
    // `initialized`, which was set as soon as loading *began* and so recorded that an attempt had
    // started rather than that it had produced anything: once a failed attempt set it, every later
    // init() returned immediately and the picker stayed empty until a full page reload.
    var loaded = false;             // true only once the cache actually populated (see init())
    var initPromise = null;         // the in-flight load, so concurrent callers share one attempt
    var lastFailedAttempt = 0;      // epoch ms of the last failed load, for the retry floor
    var RETRY_INTERVAL_MS = 30000;  // do not re-attempt a failed load more often than this

    var service = {
      getAllOntologies           : getAllOntologies,
      getOntologyById            : getOntologyById,
      getOntologyByLdId          : getOntologyByLdId,
      getOntologyTermCount       : getOntologyTermCount,
      getRootClasses             : getRootClasses,
      getRootProperties          : getRootProperties,
      getClassChildren           : getClassChildren,
      getClassById               : getClassById,
      getPropertyChildren        : getPropertyChildren,
      getPropertyById            : getPropertyById,
      getClassDescendants        : getClassDescendants,
      getClassParents            : getClassParents,
      getClassTree               : getClassTree,
      getPropertyTree            : getPropertyTree,
      getAcronym                 : getAcronym,
      init                       : init,
      searchClasses              : searchClasses,
      searchProperties           : searchProperties,
      autocompleteOntology       : autocompleteOntology,
      autocompleteOntologySubtree: autocompleteOntologySubtree,
      autocompleteValueSet       : autocompleteValueSet,
      serviceId                  : 'controlledTermDataService'
    };

    return service;

    /**
     * Initialize service.
     */
    function init() {
      // Already populated: nothing to do.
      if (loaded) {
        return $q.when(true);
      }
      // A load is already running: share it instead of starting a second. init() is called from
      // every getter, so without this guard a first paint would fire several parallel loads.
      if (initPromise) {
        return initPromise;
      }
      // A recent attempt failed: degrade to the (empty) cache until the retry floor passes, so the
      // getters cannot turn a persistent failure into a request storm.
      if (lastFailedAttempt && (Date.now() - lastFailedAttempt) < RETRY_INTERVAL_MS) {
        return $q.when(false);
      }

      initPromise = initOntologiesCache().finally(function () {
        // Success cannot be read from the promises: AuthorizedBackendService.doCall routes failures
        // to its error callback and resolves, and handleServerError returns the error rather than
        // rethrowing, so the load resolves even when it failed. The usable signal is whether the
        // ontologies cache ended up with entries — the same condition that otherwise produces the
        // empty "Add ontologies" box.
        loaded = !isEmptyObject(ontologiesCache);
        lastFailedAttempt = loaded ? 0 : Date.now();
        initPromise = null;
      });

      return initPromise;
    }

    function isEmptyObject(obj) {
      for (var key in obj) {
        if (obj.hasOwnProperty(key)) {
          return false;
        }
      }
      return true;
    }

    /**
     * Generic error handling
     */
    function handleServerError(err) {
      if (err.status === 502) {
        UIMessageService.showBackendError($translate.instant("TERMINOLOGY.errorTerminology"), err);
      } else {
        UIMessageService.flashWarning("TERMINOLOGY.errorBioPortal")
      }
      return err;
    }

    /**
     * Initialize cache
     */
    function initOntologiesCache() {
      // Get ontologies
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getOntologies(),
          function (response) {
            var ontologies = response.data;
            angular.forEach(ontologies, function (value) {
              // Ignore ontologies without submissions, except for CEDARPC
              if (value.details != null) {
                if ((value.details.hasSubmissions || (value.id === 'CEDARPC')) && value.id !== "NLMVS" && value.id !== 'CEDARVS' && value.id !== 'CADSR-VS') {
                  value.fullName = value.name + ' (' + value.id + ')';
                  ontologiesCache[value.id] = value;
                }
              }
            });
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    /**
     * Service methods
     */

    function getAllOntologies() {
      init();
      var ontologies = [];
      for (var key in ontologiesCache) {
        ontologies.push(ontologiesCache[key]);
      }
      return ontologies;
    }

    function getOntologyById(ontologyId) {
      init();
      return ontologiesCache[ontologyId];
    }

    /**
     * How many terms an ontology holds, or undefined when the terminology server does not know.
     *
     * The ontology list carries no counts, because gathering them would cost several requests for
     * every ontology in it. The count is therefore asked for one ontology at a time. It only informs
     * the author, so a failure is not reported and the next call asks again.
     */
    function getOntologyTermCount(acronym) {
      if (!ontologyTermCounts[acronym]) {
        ontologyTermCounts[acronym] = AuthorizedBackendService.doCall(
            ControlledTermHttpService.getOntology(acronym),
            function (response) {
              var details = response.data && response.data.details;
              return details ? details.numberOfClasses : undefined;
            },
            function () {
              delete ontologyTermCounts[acronym];
              return undefined;
            }
        );
      }
      return ontologyTermCounts[acronym];
    }

    function getOntologyByLdId(ontologyLdId) {
      init();
      if (!ontologyLdId) return undefined;
      var cleanLdId = ontologyLdId.replace(/\/$/, "");
      var ontologyId = cleanLdId.substr(cleanLdId.lastIndexOf('/') + 1);
      return getOntologyById(ontologyId);
    }

    function getRootClasses(ontology) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getRootClasses(ontology),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function getRootProperties(ontology) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getRootProperties(ontology),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function getClassById(acronym, classId) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getClassById(acronym, classId),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    // The rows of a listing read a page at a time, up to maxRows. The server serves at most 500 rows a page,
    // and these listings were read as one page of up to 1000 before it did.
    function collectPages(request, maxRows) {
      var rows = [];
      var read = function (pageRequest) {
        return AuthorizedBackendService.doCall(
            pageRequest,
            function (response) {
              var page = response.data.collection || [];
              rows = rows.concat(page);
              var more = response.data.paging && response.data.paging.next && page.length > 0;
              if (more && rows.length < maxRows) {
                var next = angular.extend({}, pageRequest, {
                  url: pageRequest.url.replace(/([?&]offset=)\d+/, '$1' + (response.data.currentOffset + page.length))
                });
                return read(next);
              }
              return rows.slice(0, maxRows);
            },
            function (err) {
              return handleServerError(err);
            }
        );
      };
      return read(request);
    }

    function getClassChildren(acronym, classId) {
      init();
      return collectPages(ControlledTermHttpService.getClassChildren(acronym, classId), 1000);
    }

    function getClassDescendants(acronym, classId) {
      init();
      return collectPages(ControlledTermHttpService.getClassDescendants(acronym, classId), 1000);
    }

    function getPropertyChildren(acronym, propertyId) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getPropertyChildren(acronym, propertyId),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function getPropertyById(acronym, propertyId) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getPropertyById(acronym, propertyId),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function getClassParents(acronym, classId) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getClassParents(acronym, classId),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function getClassTree(acronym, classId) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getClassTree(acronym, classId),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function getPropertyTree(acronym, propertyId) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.getPropertyTree(acronym, propertyId),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function getAcronym(result) {
      var ontologyUri = '';
      if (result.type === 'Ontology' || result.type === 'OntologyClass') {
        if (result.ontology) {
          ontologyUri = result.ontology;
        }
        else {
          ontologyUri = result.source;
        }
      }
      return ontologyUri.substr(ontologyUri.lastIndexOf('/') + 1);
    }

    function searchProperties(query, sources, size) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.searchProperties(query, sources, size),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function searchClasses(query, sources, size) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.searchClasses(query, sources, size),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function autocompleteOntology(query, acronym, page, size) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.autocompleteOntology(query, acronym, page, size),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function autocompleteOntologySubtree(query, acronym, subtree_root_id, max_depth, page, size) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.autocompleteOntologySubtree(query, acronym, subtree_root_id, max_depth, page, size),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

    function autocompleteValueSet(query, valueSet, page, size) {
      init();
      return AuthorizedBackendService.doCall(
          ControlledTermHttpService.autocompleteValueSet(query, valueSet, page, size),
          function (response) {
            return response.data;
          },
          function (err) {
            return handleServerError(err);
          }
      );
    }

  }
});
