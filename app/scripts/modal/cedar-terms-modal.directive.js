'use strict';

define([
      'angular',
      'cedar/template-editor/service/cedar-user',
    ], function (angular) {
      angular.module('cedar.templateEditor.modal.cedarTermsModalDirective', [
        'cedar.templateEditor.service.cedarUser'
      ]).directive('cedarTermsModal', cedarTermsModalDirective);

      cedarTermsModalDirective.$inject = ['CedarUser', 'DataManipulationService', 'schemaService', '$q'];

      /**
       *
       * share and group modal
       *
       */
      function cedarTermsModalDirective(CedarUser, DataManipulationService, schemaService, $q) {

        cedarTermsModalController.$inject = [
          '$timeout',
          '$scope',
          '$rootScope',
          '$translate',
          '$uibModal',
          'CedarUser',
          "DataManipulationService",
          "autocompleteService",
          "StringUtilsService"
        ];

        function cedarTermsModalController($timeout, $scope, $rootScope, $translate, $uibModal, CedarUser,
                                           DataManipulationService, autocompleteService, StringUtilsService) {


          var vm = this;
          var dms = DataManipulationService;
          vm.modalVisible = false;
          vm.resource = null;
          vm.schema = null;
          vm.id = null;
          vm.actions = [];
          vm.list = [];
          vm.isloading = false;
          vm.term = '*';

          vm.encode = function (uri) {
            return encodeURI(uri).replace(/\W/gi, '')
          };

          // A bound field takes its answers from its value constraint, and the server refuses any other list.
          vm.isBound = function () {
            return !!vm.schema && vm.schema.hasOwnProperty('_valueConstraintRef');
          };

          vm.toRow = function (found) {
            const definedByList = StringUtilsService.isListAnswer(found['type']);
            return {
              termUri  : found['@id'],
              label    : found['label'],
              // The identifier of an answer its own list defines ends with the answer's value.
              notation : found['notation'] || (definedByList ? StringUtilsService.getShortId(found['@id']) : undefined),
              sourceUri: found['sourceUri'],
              source   : found['source'],
              acronym  : StringUtilsService.getAnswerSource(found['source'], found['type']),
              type     : found['type']
            };
          };

          // delete the entry at this index
          vm.delete = function (index) {
            let entry = vm.list.splice(index, 1);
            vm.actions.push({
                  'termUri'  : entry[0]['termUri'],
                  'sourceUri': entry[0]['sourceUri'],
                  'source'   : entry[0]['source'],
                  'type'     : entry[0]['type'],
                  'action'   : 'delete'
                }
            );
            // remove any moves as well
            for (let i = 0; i < vm.actions.length; i++) {
              if (vm.actions[i]['termUri'] == entry[0]['termUri'] && vm.actions[i]['action'] == 'move') {
                vm.actions.splice(i, 1);
                i--;
              }
            }
          };

          vm.doSave = function () {
            schemaService.setActions(vm.resource, vm.actions);
          };

          vm.reset = function () {
            vm.actions = [];
            vm.list = [];
            vm.openTerms(vm.schema, vm.actions);
          };

          vm.isOverflow = function (id, label) {
            var elm = jQuery("#" + vm.encode(id) + ' .' + label + '.ellipsis');
            if (elm[0]) {
              return (elm[0].scrollWidth > elm.innerWidth());
            }
          };

          vm.applyActions = function (list, actions) {

            // Apply only delete actions; stored move actions are tolerated without reordering.
            var dup = list.slice();

            if (actions) {
              for (let i = 0; i < actions.length; i++) {
                let action = actions[i];
                if (action.action !== 'delete') {
                  continue;
                }
                let from = dup.findIndex(item => item['termUri'] === action['termUri']);
                if (from != -1) {
                  dup.splice(from, 1);
                }
              }
            }
            return dup;
          };

          // initialize the terms dialog
          vm.openTerms = function (resource, actions) {
            vm.isloading = true;
            autocompleteService.clearResults(vm.id, vm.term);
            let foundResults = autocompleteService.initResults(vm.id, vm.term);
            let promises = autocompleteService.updateFieldAutocomplete(vm.schema, vm.term, false);
            vm.fullList = [];
            $q.all(promises).then(values => {

              for (let i = 1; i <= foundResults.length; i++) {
                vm.fullList.push(vm.toRow(foundResults[i - 1]));
              }

              // sort and apply mods
              vm.sortList(vm.fullList);
              vm.list = vm.applyActions(vm.fullList, actions);
              vm.isloading = false;
            });
          };

          vm.hideModal = function () {
            vm.modalVisible = false;
          };

          vm.sortList = function (list) {
            list.sort(function (a, b) {
              if (a.text && b.text) {
                var labelA = a.text.toLowerCase();
                var labelB = b.text.toLowerCase();
                if (labelA < labelB)
                  return -1;
                if (labelA > labelB)
                  return 1;
              }
              return 0;
            });
          };

          // merge list2  list1
          vm.mergeSort = function (arr1, arr2) {
            vm.sortList(arr1);
            vm.sortList(arr2);

            let merged = [];
            let index1 = 0;
            let index2 = 0;
            let current = 0;

            while (current < (arr1.length + arr2.length)) {

              let isArr1Depleted = index1 >= arr1.length;
              let isArr2Depleted = index2 >= arr2.length;
              let airr1text = arr1[index1] && arr1[index1].text ? arr1[index1].text.toLowerCase() : '';
              let airr2text = arr2[index2] && arr2[index2].text ? arr2[index2].text.toLowerCase() : '';


              if (!isArr1Depleted && (isArr2Depleted || (airr1text < airr2text))) {
                merged[current] = arr1[index1];
                index1++;
              } else {
                merged[current] = arr2[index2];
                index2++;
              }

              current++;
            }

            return merged;
          };

          // callback to load more autocomplete terms
          vm.loadMore = function () {

            if (!vm.isloading) {
              vm.isloading = true;

              var foundResults = autocompleteService.initResults(vm.id, vm.term);
              var promises = autocompleteService.updateFieldAutocomplete(vm.schema, vm.term, true);
              vm.fullList = [];
              if (promises.length > 0) {

                $q.all(promises).then(values => {

                  for (let i = 1; i <= foundResults.length; i++) {
                    vm.fullList.push(vm.toRow(foundResults[i - 1]));
                  }

                  // merge, sort and apply mods
                  var arr = vm.mergeSort(vm.fullList, vm.list);
                  vm.list = vm.applyActions(arr, vm.actions);
                  vm.isloading = false;
                });

              }
            }
          };

          $rootScope.$on('termsModalVisible', function (event, params) {
            var visible = params[0];
            var r = params[1];
            if (visible && r) {
              vm.modalVisible = visible;
              vm.resource = r;
              vm.id = schemaService.getId(vm.resource);
              vm.schema = schemaService.schemaOf(vm.resource);
              vm.actions = schemaService.getActions(vm.resource);
              vm.openTerms(vm.resource, vm.actions);
            } else {
              vm.modalVisible = false;
              vm.resource = null;
              vm.schema = null;
              vm.id = null;
              vm.actions = [];
              vm.list = [];
              vm.isloading = false;
            }
          });
        }

        let directive = {
          bindToController: {
            termsResource: '=',
            modalVisible : '='
          },
          controller      : cedarTermsModalController,
          controllerAs    : 'terms',
          restrict        : 'E',
          templateUrl     : 'scripts/modal/cedar-terms-modal.directive.html'
        };

        return directive;

      }
    }
);