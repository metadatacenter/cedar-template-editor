'use strict';

define([
  'angular'
], function (angular) {
  angular.module('cedar.templateEditor.service.temporalEditorFieldService', [])
      .service('TemporalEditorFieldService', TemporalEditorFieldService);

  TemporalEditorFieldService.$inject = ["$rootScope", "schemaService", "DataManipulationService"];

  function TemporalEditorFieldService($rootScope, schemaService, dms) {

    let service = {
      serviceId: "TemporalEditorFieldService"
    };

    let defaultDatePrecision = "day";
    let defaultTimePrecision = "second";
    let defaultTimeZoneEnabled = true;
    let defaultInputTimeFormat = '12h';

    service.datePrecisionFormats = [
      {id: "day", label: "Day (YYYY-MM-DD)"},
      {id: "month", label: "Month (YYYY-MM)"},
      {id: "year", label: "Year (YYYY)"}
    ];

    service.timePrecisionFormats = [
      {id: "second", label: "Second (hh:mm:ss)"},
      {id: "decimalSecond", label: "DecimalSecond (hh:mm:ss.sss...s)"},
      {id: "minute", label: "Minute (hh:mm)"},
      {id: "hour", label: "Hour (hh)"}
    ];

    service.timeEnableTimezoneOptions = [
      {id: true, label: "Allow Timezone Information"},
      {id: false, label: "Do not allow Timezone Information"}
    ];

    service.timeEnableAmPmOptions = [
      {id: '12h', label: "Use AM/PM Input"},
      {id: '24h', label: "Use 24H Input"}
    ];


    service.setDateTimeTypeFromModel = function ($scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema._valueConstraints) {
        let typeId = schema._valueConstraints.temporalType;
        if (!typeId) {
          typeId = "xsd:dateTime";
          if (!schema.hasOwnProperty('_valueConstraintRef')) {
            schema._valueConstraints.temporalType = typeId;
          }
        }
        const getDateTimeLabel = function (id) {
          for (let i = 0; i < $scope.dateTimeTypes.length; i++) {
            const type = $scope.dateTimeTypes[i];
            if (type.id === id) {
              return type.label;
            }
          }
        };
        $scope.selectedDateTimeType = {
          id   : typeId,
          label: getDateTimeLabel(typeId)
        }
      }
    };

    service.setDatePrecisionFormatFromModel = function ($scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema._ui) {
        let bound = schema.hasOwnProperty('_valueConstraintRef');
        let vcGranularity = schema._valueConstraints && schema._valueConstraints.temporalGranularity;
        let typeId = vcGranularity || schema._ui.temporalGranularity;
        if (!typeId) {
          typeId = defaultDatePrecision;
          if (!bound && !vcGranularity) {
            schema._ui.temporalGranularity = typeId;
          }
        }
        const getDatePrecisionFormatLabel = function (id) {
          for (let i = 0; i < service.datePrecisionFormats.length; i++) {
            const type = service.datePrecisionFormats[i];
            if (type.id === id) {
              return type.label;
            }
          }
        };
        $scope.selectedDatePrecisionFormat = {
          id   : typeId,
          label: getDatePrecisionFormatLabel(typeId)
        }
      }
    };

    service.setTimePrecisionFormatFromModel = function ($scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema._ui) {
        let bound = schema.hasOwnProperty('_valueConstraintRef');
        let vcGranularity = schema._valueConstraints && schema._valueConstraints.temporalGranularity;
        let typeId = vcGranularity || schema._ui.temporalGranularity;
        if (!typeId) {
          typeId = defaultTimePrecision;
          if (!bound && !vcGranularity) {
            schema._ui.temporalGranularity = typeId;
          }
        }
        const getTimePrecisionFormatLabel = function (id) {
          for (let i = 0; i < service.timePrecisionFormats.length; i++) {
            const type = service.timePrecisionFormats[i];
            if (type.id === id) {
              return type.label;
            }
          }
        };
        $scope.selectedTimePrecisionFormat = {
          id   : typeId,
          label: getTimePrecisionFormatLabel(typeId)
        }
      }
    };

    service.setTimeEnableTimezoneFromModel = function ($scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema._ui) {
        let bound = schema.hasOwnProperty('_valueConstraintRef');
        let vcTz = schema._valueConstraints && schema._valueConstraints.timezoneEnabled;
        let typeId = typeof vcTz !== "undefined" ? vcTz : schema._ui.timezoneEnabled;
        if (typeof typeId === "undefined") {
          typeId = defaultTimeZoneEnabled;
          if (!bound && typeof vcTz === "undefined") {
            schema._ui.timezoneEnabled = typeId;
          }
        }
        const getTimeEnableTimezoneLabel = function (id) {
          for (let i = 0; i < service.timeEnableTimezoneOptions.length; i++) {
            const type = service.timeEnableTimezoneOptions[i];
            if (type.id === id) {
              return type.label;
            }
          }
        };
        $scope.selectedTimeEnableTimezone = {
          id   : typeId,
          label: getTimeEnableTimezoneLabel(typeId)
        }
      }
    };

    service.setTimeEnableAmPmFromModel = function ($scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema._ui) {
        let typeId = schema._ui.inputTimeFormat;
        if (typeof typeId === "undefined") {
          typeId = defaultInputTimeFormat;
          schema._ui.inputTimeFormat = typeId;
        }
        const getTimeEnableAmPmLabel = function (id) {
          for (let i = 0; i < service.timeEnableAmPmOptions.length; i++) {
            const type = service.timeEnableAmPmOptions[i];
            if (type.id === id) {
              return type.label;
            }
          }
        };
        $scope.selectedTimeEnableAmPm = {
          id   : typeId,
          label: getTimeEnableAmPmLabel(typeId)
        }
      }
    };

    service.setDateTimeTypeFromUI = function (item, $scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema.hasOwnProperty('_valueConstraintRef')) return;
      schema._valueConstraints.temporalType = item.id;
      service.cleanupExtraSchemaKeys(item, $scope);
      if (item.id == 'xsd:date') {
        schema._ui.temporalGranularity = 'day';
      } else {
        schema._ui.temporalGranularity = 'second';
      }
    };

    service.setDatePrecisionFormatFromUI = function (item, $scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema.hasOwnProperty('_valueConstraintRef')) return;
      service.cleanupExtraSchemaKeys(item, $scope);
      schema._ui.temporalGranularity = item.id;
    };

    service.setTimePrecisionFormatFromUI = function (item, $scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema.hasOwnProperty('_valueConstraintRef')) return;
      service.cleanupExtraSchemaKeys(item, $scope);
      schema._ui.temporalGranularity = item.id;
    };

    service.cleanupExtraSchemaKeys = function (item, $scope) {
      let schema = dms.schemaOf($scope.field);
      if (!service.hasTimeComponent($scope.field)) {
        delete schema._ui.inputTimeFormat;
        delete schema._ui.timezoneEnabled;
      }
      delete schema._ui.temporalGranularity;
    };

    service.setTimeEnableTimezoneFromUI = function (item, $scope) {
      let schema = dms.schemaOf($scope.field);
      if (schema.hasOwnProperty('_valueConstraintRef')) return;
      schema._ui.timezoneEnabled = item.id;
    };

    service.setTimeEnableAmPmFromUI = function (item, $scope) {
      dms.schemaOf($scope.field)._ui.inputTimeFormat = item.id;
    };

    service.getTemporalType = function (node) {
      return node && schemaService.schemaOf(node)._valueConstraints.temporalType;
    };

    service.hasTimeGranularity = function (node) {
      return schemaService.isTemporalType(node) && (service.getTemporalType(node) === 'xsd:dateTime' || service.getTemporalType(node) === 'xsd:time');
    };

    service.hasDateGranularity = function (node) {
      return schemaService.isTemporalType(node) && service.getTemporalType(node) === 'xsd:date';
    };

    service.hasTimeComponent = function (node) {
      return schemaService.isTemporalType(node) && (service.getTemporalType(node) === 'xsd:dateTime' || service.getTemporalType(node) === 'xsd:time');
    };

    service.hasDateComponent = function (node) {
      return schemaService.isTemporalType(node) && (service.getTemporalType(node) === 'xsd:dateTime' || service.getTemporalType(node) === 'xsd:date');
    };


    return service;
  }

});
