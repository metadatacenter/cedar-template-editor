'use strict';

define(['app', 'angular'], function (app) {
  describe('schemaService multiple-choice cardinality', function () {
    var schemaService;

    beforeEach(module(app.name));
    beforeEach(module('cedar.templateEditor.service.schemaService'));

    beforeEach(inject(function (_schemaService_) {
      schemaService = _schemaService_;
    }));

    it('keeps a bound field intact across cardinality changes, saves and publication',
        inject(function (DataManipulationService, TemplateFieldService, TemplateService) {
          var receipt = {
            type: 'object',
            '@type': 'https://schema.metadatacenter.org/core/TemplateField',
            'schema:schemaVersion': '1.7.0',
            'schema:name': 'Specimen ID at receipt',
            'schema:description': 'Transcribe the identifier seen by the receiving laboratory.',
            _annotations: {note: {'@value': 'field-local'}},
            _valueConstraintRef: {
              id: 'https://repo.metadatacenter.org/value-constraints/10000000-0000-4000-8000-000000000001',
              version: '1.2.2'
            },
            _valueConstraints: {requiredValue: false, minLength: 6, maxLength: 16, regex: '^SP-[A-Z0-9]+$', defaultValue: 'SP-A12'}
          };
          [schemaService, DataManipulationService].forEach(function (editor) {
            var field = angular.copy(receipt);
            field.minItems = 0;
            field.maxItems = 3;
            editor.setMinMax(field);
            expect(field).toEqual({type: 'array', minItems: 0, maxItems: 3, items: receipt});
            var reopened = angular.copy(field);
            delete reopened.minItems;
            editor.setMinMax(reopened);
            expect(reopened).toEqual(receipt);
            expect(JSON.parse(TemplateFieldService.saveTemplateField('folder', reopened).data)).toEqual(receipt);
            expect(JSON.parse(TemplateFieldService.updateTemplateField('field', reopened).data)).toEqual(receipt);
            var template = {properties: {Specimen: field}};
            var published = TemplateService.publishCreateDraftTemplate('template', template, null, 'etag');
            expect(JSON.parse(published.data).template.properties.Specimen.items).toEqual(receipt);
          });
        }));

    var listField = function (required) {
      return {
        type: 'object',
        '@id': 'https://repo.metadatacenter.org/template-fields/list',
        '@type': 'https://schema.metadatacenter.org/core/TemplateField',
        'schema:identifier': 'stable-identifier',
        _annotations: { note: { '@value': 'preserve me' } },
        _ui: { inputType: 'list' },
        _valueConstraints: { multipleChoice: false, requiredValue: required },
        properties: { '@value': { type: ['string', 'null'] } },
        required: ['@value'],
        additionalProperties: false
      };
    };

    it('creates and removes multiple-choice cardinality without dropping extension keys', function () {
      var field = listField(false);

      schemaService.setMultipleChoice(field, true);
      expect(field.type).toBe('array');
      expect(field.minItems).toBe(0);
      expect(field.items['schema:identifier']).toBe('stable-identifier');

      schemaService.setMultipleChoice(field, false);
      expect(field.type).toBe('object');
      expect(field['schema:identifier']).toBe('stable-identifier');
      expect(field._annotations.note['@value']).toBe('preserve me');
    });

    it('does not clean nested cardinality while preparing a template for save', function () {
      var properties = {
        Outer: {
          type: 'array', minItems: 1, maxItems: 1,
          items: {properties: {Inner: {type: 'array', minItems: 0, maxItems: 0, items: {}}}}
        }
      };

      schemaService.removeUnnecessaryMaxItems(properties);

      expect(properties.Outer.minItems).toBeUndefined();
      expect(properties.Outer.maxItems).toBeUndefined();
      expect(properties.Outer.items.properties.Inner.maxItems).toBe(0);
    });
  });
});
